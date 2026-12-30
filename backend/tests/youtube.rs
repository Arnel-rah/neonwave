mod common;

use std::{fs, os::unix::fs::PermissionsExt, path::PathBuf};

use axum::{
    body::Body,
    http::{Request, StatusCode},
};
use common::{body_json, test_app, test_app_with_ytdlp};
use sqlx::PgPool;
use tower::ServiceExt;
use uuid::Uuid;

fn fake_ytdlp(output: &str) -> PathBuf {
    let path = std::env::temp_dir().join(format!("auralus-ytdlp-{}.sh", Uuid::new_v4()));
    let script = format!(
        "#!/bin/sh\nprintf '%s' '{}'\n",
        output.replace('\'', "'\\''")
    );
    fs::write(&path, script).unwrap();
    let mut permissions = fs::metadata(&path).unwrap().permissions();
    permissions.set_mode(0o755);
    fs::set_permissions(&path, permissions).unwrap();
    path
}

async fn call(app: &axum::Router, uri: &str) -> axum::http::Response<Body> {
    app.clone()
        .oneshot(Request::builder().uri(uri).body(Body::empty()).unwrap())
        .await
        .unwrap()
}

#[sqlx::test]
async fn youtube_routes_report_disabled_when_flag_is_off(pool: PgPool) {
    let app = test_app(pool);

    let status = call(&app, "/api/v1/discover/youtube/status").await;
    assert_eq!(status.status(), StatusCode::OK);
    assert_eq!(body_json(status).await["enabled"], false);

    let search = call(&app, "/api/v1/discover/youtube/search?q=test").await;
    assert_eq!(search.status(), StatusCode::SERVICE_UNAVAILABLE);
    assert_eq!(
        body_json(search).await["error"]["code"],
        "integration_not_configured"
    );

    let audio = call(&app, "/api/v1/discover/youtube/audio/dQw4w9WgXcQ").await;
    assert_eq!(audio.status(), StatusCode::SERVICE_UNAVAILABLE);
    assert_eq!(
        body_json(audio).await["error"]["code"],
        "integration_not_configured"
    );
}

#[sqlx::test]
async fn youtube_search_uses_ytdlp_and_caches_results(pool: PgPool) {
    let output = r#"{"entries":[{"id":"dQw4w9WgXcQ","title":"Never Gonna Give You Up","channel":"Rick Astley","duration":213,"thumbnails":[{"url":"https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg"}]}]}"#;
    let script = fake_ytdlp(output);
    let app = test_app_with_ytdlp(pool, script.to_str().unwrap());

    let status = call(&app, "/api/v1/discover/youtube/status").await;
    assert_eq!(body_json(status).await["enabled"], true);

    let response = call(&app, "/api/v1/discover/youtube/search?q=rick&limit=5").await;
    assert_eq!(response.status(), StatusCode::OK);
    let body = body_json(response).await;
    assert_eq!(body["results"][0]["id"], "dQw4w9WgXcQ");
    assert_eq!(body["results"][0]["title"], "Never Gonna Give You Up");
    assert_eq!(body["results"][0]["artist"], "Rick Astley");
    assert_eq!(body["results"][0]["duration_s"], 213);

    fs::remove_file(&script).unwrap();
    let cached = call(&app, "/api/v1/discover/youtube/search?q=rick&limit=5").await;
    assert_eq!(cached.status(), StatusCode::OK);
    assert_eq!(body_json(cached).await["results"][0]["id"], "dQw4w9WgXcQ");
}

#[sqlx::test]
async fn youtube_validates_queries_and_video_ids(pool: PgPool) {
    let script = fake_ytdlp("{}");
    let app = test_app_with_ytdlp(pool, script.to_str().unwrap());

    let empty = call(&app, "/api/v1/discover/youtube/search?q=%20").await;
    assert_eq!(empty.status(), StatusCode::UNPROCESSABLE_ENTITY);

    let bad_limit = call(&app, "/api/v1/discover/youtube/search?q=test&limit=99").await;
    assert_eq!(bad_limit.status(), StatusCode::UNPROCESSABLE_ENTITY);

    let bad_id = call(&app, "/api/v1/discover/youtube/audio/bad").await;
    assert_eq!(bad_id.status(), StatusCode::UNPROCESSABLE_ENTITY);

    let invalid_output = call(&app, "/api/v1/discover/youtube/audio/dQw4w9WgXcQ").await;
    assert_eq!(invalid_output.status(), StatusCode::BAD_GATEWAY);
    assert_eq!(
        body_json(invalid_output).await["error"]["code"],
        "external_service_error"
    );

    fs::remove_file(&script).unwrap();
}
