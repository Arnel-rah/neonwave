use axum::Json;
use serde::Serialize;
use sqlx::PgPool;

use crate::error::AppError;

#[derive(Serialize)]
pub struct HealthResponse {
    status: &'static str,
}

pub async fn health(
    axum::extract::State(pool): axum::extract::State<PgPool>,
) -> Result<Json<HealthResponse>, AppError> {
    sqlx::query("SELECT 1").execute(&pool).await?;

    Ok(Json(HealthResponse { status: "ok" }))
}
