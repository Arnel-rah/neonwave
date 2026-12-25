use axum::{
    Json,
    extract::{Query, State, rejection::JsonRejection},
    http::{HeaderMap, StatusCode, header},
    response::{IntoResponse, Response},
};
use chrono::Utc;
use serde::Deserialize;
use serde_json::{Value, json};

use crate::{
    db,
    domain::{interop, listenbrainz as parser},
    error::AppError,
    state::AppState,
};

#[derive(Deserialize)]
pub struct ValidateTokenQuery {
    token: Option<String>,
}

pub async fn submit_listens(
    State(state): State<AppState>,
    headers: HeaderMap,
    body: Result<Json<parser::SubmitListensBody>, JsonRejection>,
) -> Result<Response, AppError> {
    let Some(raw_token) = authorization_token(&headers) else {
        return Ok(lb_error(
            StatusCode::UNAUTHORIZED,
            "Missing authorization token.",
        ));
    };
    let token_hash = interop::hash_token(raw_token);
    let Some(user) = db::listenbrainz_token_user(&state.pool, &token_hash).await? else {
        return Ok(lb_error(
            StatusCode::UNAUTHORIZED,
            "Invalid authorization token.",
        ));
    };

    let Json(body) = match body {
        Ok(body) => body,
        Err(rejection) => {
            tracing::debug!(error = %rejection, "Invalid ListenBrainz JSON body");
            return Ok(lb_error(StatusCode::BAD_REQUEST, "Invalid JSON document."));
        }
    };

    let listen_type = match parser::parse_listen_type(&body.listen_type, body.payload.len()) {
        Ok(listen_type) => listen_type,
        Err(message) => return Ok(lb_error(StatusCode::BAD_REQUEST, message)),
    };

    if listen_type == parser::ListenType::PlayingNow {
        let Some(listen) = body.payload.first() else {
            return Ok(lb_error(
                StatusCode::BAD_REQUEST,
                "playing_now submissions must contain exactly one listen",
            ));
        };
        match parser::parse_playing_now(listen) {
            Ok(Some(prepared)) => {
                let track_id = db::upsert_track(&state.pool, &prepared.track).await?;
                db::set_now_playing(
                    &state.pool,
                    user.user_id,
                    track_id,
                    Utc::now(),
                    prepared.track.duration_s,
                    user.imports_private,
                    "listenbrainz",
                )
                .await?;
            }
            Ok(None) => {}
            Err(message) => return Ok(lb_error(StatusCode::BAD_REQUEST, message)),
        }
        db::touch_listenbrainz_token(&state.pool, user.token_id).await?;
        return Ok(lb_json(StatusCode::OK, json!({ "status": "ok" })));
    }

    let now = Utc::now();
    let mut scrobbles = Vec::new();
    for listen in &body.payload {
        match parser::parse_scrobble(listen, now) {
            Ok(Some(scrobble)) => scrobbles.push(scrobble),
            Ok(None) => {}
            Err(message) => return Ok(lb_error(StatusCode::BAD_REQUEST, message)),
        }
    }

    for scrobble in scrobbles {
        db::insert_scrobble(
            &state.pool,
            db::NewScrobble {
                user_id: user.user_id,
                track: &scrobble.track,
                played_at: scrobble.played_at,
                listened_s: scrobble.listened_s,
                source: "listenbrainz",
                external_id: Some(&scrobble.external_id),
                is_private: user.imports_private,
            },
        )
        .await?;
    }
    db::touch_listenbrainz_token(&state.pool, user.token_id).await?;

    Ok(lb_json(StatusCode::OK, json!({ "status": "ok" })))
}

pub async fn validate_token(
    State(state): State<AppState>,
    headers: HeaderMap,
    Query(query): Query<ValidateTokenQuery>,
) -> Result<Response, AppError> {
    let header_token = authorization_token(&headers);
    let query_token = query
        .token
        .as_deref()
        .map(str::trim)
        .filter(|t| !t.is_empty());
    let Some(raw_token) = header_token.or(query_token) else {
        return Ok(lb_error(StatusCode::BAD_REQUEST, "No token sent."));
    };

    let token_hash = interop::hash_token(raw_token);
    if let Some(user) = db::listenbrainz_token_user(&state.pool, &token_hash).await? {
        Ok(lb_json(
            StatusCode::OK,
            json!({
                "code": 200,
                "message": "Token valid.",
                "valid": true,
                "user_name": user.username,
            }),
        ))
    } else {
        Ok(lb_json(
            StatusCode::OK,
            json!({
                "code": 200,
                "message": "Token invalid.",
                "valid": false,
            }),
        ))
    }
}

fn authorization_token(headers: &HeaderMap) -> Option<&str> {
    let value = headers.get(header::AUTHORIZATION)?.to_str().ok()?;
    let (scheme, token) = value.split_once(' ')?;
    if !scheme.eq_ignore_ascii_case("token") {
        return None;
    }
    let token = token.trim();
    (!token.is_empty()).then_some(token)
}

fn lb_json(status: StatusCode, body: Value) -> Response {
    (status, Json(body)).into_response()
}

fn lb_error(status: StatusCode, message: &str) -> Response {
    lb_json(
        status,
        json!({
            "code": status.as_u16(),
            "error": message,
        }),
    )
}
