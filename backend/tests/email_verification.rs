use axum::{Json, Router, http::StatusCode, routing::post};
use serde_json::{Value, json};
use sqlx::PgPool;
use tokio::sync::mpsc;
use tower::ServiceExt;

mod common;

use common::{body_json, request, test_app_with_email_verification};

async fn mock_resend(status: StatusCode) -> (String, mpsc::UnboundedReceiver<Value>) {
    let (tx, rx) = mpsc::unbounded_channel();
    let app = Router::new().route(
        "/emails",
        post(move |Json(body): Json<Value>| {
            let tx = tx.clone();
            async move {
                tx.send(body).expect("receiver alive");
                (status, Json(json!({ "id": "email_test" })))
            }
        }),
    );
    let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    tokio::spawn(async move {
        axum::serve(listener, app).await.unwrap();
    });
    (format!("http://{addr}/emails"), rx)
}

fn token_from_email(email: &Value) -> String {
    let text = email["text"].as_str().expect("email text");
    text.split("token=")
        .nth(1)
        .expect("token in email")
        .split_whitespace()
        .next()
        .unwrap()
        .to_owned()
}

async fn register(
    app: &Router,
    username: &str,
    email: &str,
) -> axum::http::Response<axum::body::Body> {
    let body = json!({
        "username": username,
        "email": email,
        "password": "correct horse battery",
    });
    app.clone()
        .oneshot(request(
            "POST",
            "/api/v1/auth/register",
            None,
            Some(&body.to_string()),
        ))
        .await
        .unwrap()
}

async fn login(app: &Router, email: &str) -> axum::http::Response<axum::body::Body> {
    let body = json!({
        "email": email,
        "password": "correct horse battery",
    });
    app.clone()
        .oneshot(request(
            "POST",
            "/api/v1/auth/login",
            None,
            Some(&body.to_string()),
        ))
        .await
        .unwrap()
}

#[sqlx::test]
async fn registration_requires_email_verification_before_login(pool: PgPool) {
    let (url, mut emails) = mock_resend(StatusCode::OK).await;
    let app = test_app_with_email_verification(
        pool.clone(),
        &url,
        "re_test_key",
        "Auralus <no-reply@example.com>",
    );

    let response = register(&app, "nel", "nel@example.com").await;
    assert_eq!(response.status(), StatusCode::CREATED);
    assert!(
        !response
            .headers()
            .get_all("set-cookie")
            .iter()
            .any(|value| value.to_str().unwrap().starts_with("auralus_session="))
    );
    let body = body_json(response).await;
    assert_eq!(body["username"], "nel");
    assert_eq!(body["verification_required"], true);
    assert!(body["session"].is_null());

    let email = emails.try_recv().expect("verification email sent");
    assert_eq!(email["from"], "Auralus <no-reply@example.com>");
    assert_eq!(email["to"], json!(["nel@example.com"]));
    assert_eq!(email["subject"], "Verify your Auralus email");
    let token = token_from_email(&email);
    assert!(
        email["text"]
            .as_str()
            .unwrap()
            .contains(&format!("http://localhost:1420/verify-email?token={token}"))
    );

    let verified_at: Option<chrono::DateTime<chrono::Utc>> =
        sqlx::query_scalar("SELECT email_verified_at FROM users WHERE username = 'nel'")
            .fetch_one(&pool)
            .await
            .unwrap();
    assert!(verified_at.is_none());

    let blocked = login(&app, "nel@example.com").await;
    assert_eq!(blocked.status(), StatusCode::FORBIDDEN);
    let blocked_body = body_json(blocked).await;
    assert_eq!(blocked_body["error"]["code"], "email_not_verified");
    assert_eq!(
        blocked_body["error"]["message"],
        "please verify your email address before signing in"
    );

    let wrong_password = app
        .clone()
        .oneshot(request(
            "POST",
            "/api/v1/auth/login",
            None,
            Some(r#"{"email":"nel@example.com","password":"wrong password"}"#),
        ))
        .await
        .unwrap();
    assert_eq!(wrong_password.status(), StatusCode::UNAUTHORIZED);
    assert_eq!(
        body_json(wrong_password).await["error"]["code"],
        "invalid_credentials"
    );

    let invalid = app
        .clone()
        .oneshot(request(
            "POST",
            "/api/v1/auth/verify-email",
            None,
            Some(r#"{"token":"not-a-real-token"}"#),
        ))
        .await
        .unwrap();
    assert_eq!(invalid.status(), StatusCode::UNPROCESSABLE_ENTITY);
    assert_eq!(
        body_json(invalid).await["error"]["message"],
        "invalid or expired verification token"
    );

    let verify_body = json!({ "token": token });
    let verified = app
        .clone()
        .oneshot(request(
            "POST",
            "/api/v1/auth/verify-email",
            None,
            Some(&verify_body.to_string()),
        ))
        .await
        .unwrap();
    assert_eq!(verified.status(), StatusCode::OK);
    assert_eq!(body_json(verified).await["username"], "nel");

    let replay = app
        .clone()
        .oneshot(request(
            "POST",
            "/api/v1/auth/verify-email",
            None,
            Some(&verify_body.to_string()),
        ))
        .await
        .unwrap();
    assert_eq!(replay.status(), StatusCode::UNPROCESSABLE_ENTITY);

    let sessions: i64 = sqlx::query_scalar("SELECT count(*) FROM sessions")
        .fetch_one(&pool)
        .await
        .unwrap();
    assert_eq!(sessions, 0);
    let tokens: i64 = sqlx::query_scalar("SELECT count(*) FROM email_verification_tokens")
        .fetch_one(&pool)
        .await
        .unwrap();
    assert_eq!(tokens, 0);

    let logged_in = login(&app, "nel@example.com").await;
    assert_eq!(logged_in.status(), StatusCode::OK);
    let login_body = body_json(logged_in).await;
    assert!(login_body["session"].as_str().is_some());
    assert!(login_body["verification_required"].is_null());
}

#[sqlx::test]
async fn resend_replaces_the_token_with_a_cooldown(pool: PgPool) {
    let (url, mut emails) = mock_resend(StatusCode::OK).await;
    let app =
        test_app_with_email_verification(pool.clone(), &url, "re_test_key", "no-reply@example.com");

    let response = register(&app, "nel", "nel@example.com").await;
    assert_eq!(response.status(), StatusCode::CREATED);
    let first_token = token_from_email(&emails.try_recv().unwrap());

    let resend_body = r#"{"email":" NEL@Example.com "}"#;
    let immediate = app
        .clone()
        .oneshot(request(
            "POST",
            "/api/v1/auth/resend-verification",
            None,
            Some(resend_body),
        ))
        .await
        .unwrap();
    assert_eq!(immediate.status(), StatusCode::ACCEPTED);
    assert_eq!(body_json(immediate).await["status"], "sent");
    assert!(
        emails.try_recv().is_err(),
        "cooldown suppresses immediate resend"
    );

    sqlx::query("UPDATE email_verification_tokens SET created_at = now() - interval '2 minutes'")
        .execute(&pool)
        .await
        .unwrap();

    let resent = app
        .clone()
        .oneshot(request(
            "POST",
            "/api/v1/auth/resend-verification",
            None,
            Some(resend_body),
        ))
        .await
        .unwrap();
    assert_eq!(resent.status(), StatusCode::ACCEPTED);
    let second_token = token_from_email(&emails.try_recv().expect("resent email"));
    assert_ne!(first_token, second_token);

    let old_verify = json!({ "token": first_token });
    let old_response = app
        .clone()
        .oneshot(request(
            "POST",
            "/api/v1/auth/verify-email",
            None,
            Some(&old_verify.to_string()),
        ))
        .await
        .unwrap();
    assert_eq!(old_response.status(), StatusCode::UNPROCESSABLE_ENTITY);
}

#[sqlx::test]
async fn resend_is_generic_for_unknown_and_verified_accounts(pool: PgPool) {
    let (url, mut emails) = mock_resend(StatusCode::OK).await;
    sqlx::query(
        "INSERT INTO users (username, email, password_hash, email_verified_at) \
         VALUES ('nel', 'nel@example.com', 'hash', now())",
    )
    .execute(&pool)
    .await
    .unwrap();
    let app =
        test_app_with_email_verification(pool.clone(), &url, "re_test_key", "no-reply@example.com");

    for email in ["missing@example.com", "nel@example.com"] {
        let body = json!({ "email": email });
        let response = app
            .clone()
            .oneshot(request(
                "POST",
                "/api/v1/auth/resend-verification",
                None,
                Some(&body.to_string()),
            ))
            .await
            .unwrap();
        assert_eq!(response.status(), StatusCode::ACCEPTED);
        assert_eq!(body_json(response).await["status"], "sent");
    }
    assert!(emails.try_recv().is_err());

    let invalid = app
        .clone()
        .oneshot(request(
            "POST",
            "/api/v1/auth/resend-verification",
            None,
            Some(r#"{"email":"bad"}"#),
        ))
        .await
        .unwrap();
    assert_eq!(invalid.status(), StatusCode::UNPROCESSABLE_ENTITY);
}

#[sqlx::test]
async fn failed_email_send_cleans_up_the_new_account(pool: PgPool) {
    let (url, mut emails) = mock_resend(StatusCode::INTERNAL_SERVER_ERROR).await;
    let app =
        test_app_with_email_verification(pool.clone(), &url, "re_test_key", "no-reply@example.com");

    let response = register(&app, "nel", "nel@example.com").await;
    assert_eq!(response.status(), StatusCode::BAD_GATEWAY);
    let body = body_json(response).await;
    assert_eq!(body["error"]["code"], "external_service_error");
    assert_eq!(
        body["error"]["message"],
        "could not send verification email"
    );
    assert_eq!(emails.try_recv().unwrap()["to"], json!(["nel@example.com"]));

    let users: i64 = sqlx::query_scalar("SELECT count(*) FROM users")
        .fetch_one(&pool)
        .await
        .unwrap();
    assert_eq!(users, 0);
    let tokens: i64 = sqlx::query_scalar("SELECT count(*) FROM email_verification_tokens")
        .fetch_one(&pool)
        .await
        .unwrap();
    assert_eq!(tokens, 0);
}
