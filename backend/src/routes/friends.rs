use axum::{Json, extract::State};
use serde::Serialize;

use crate::{
    auth::AuthUser,
    db::{self, ProfileCard},
    error::AppError,
    state::AppState,
};

#[derive(Serialize)]
pub struct FriendsResponse {
    friends: Vec<ProfileCard>,
    suggestions: Vec<ProfileCard>,
}

pub async fn list(
    State(state): State<AppState>,
    user: AuthUser,
) -> Result<Json<FriendsResponse>, AppError> {
    let friends = db::followed_profiles(&state.pool, user.id).await?;
    let suggestions = if friends.is_empty() {
        db::suggested_profiles(&state.pool, user.id).await?
    } else {
        Vec::new()
    };

    Ok(Json(FriendsResponse {
        friends,
        suggestions,
    }))
}
