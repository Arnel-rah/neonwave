FROM rust:1-slim AS builder
WORKDIR /app
COPY Cargo.toml Cargo.lock ./
COPY src ./src
COPY migrations ./migrations
RUN cargo build --release

FROM debian:bookworm-slim
ARG WITH_YTDLP=false
ARG YTDLP_VERSION=2026.08.19
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates \
    && if [ "$WITH_YTDLP" = "true" ]; then \
        apt-get install -y --no-install-recommends ffmpeg python3-pip nodejs; \
        pip3 install --no-cache-dir --break-system-packages "yt-dlp==${YTDLP_VERSION}"; \
    fi \
    && rm -rf /var/lib/apt/lists/*
COPY --from=builder /app/target/release/auralus-api /usr/local/bin/auralus-api
ENV HOST=0.0.0.0
ENV XDG_CACHE_HOME=/tmp/.cache
USER nobody
CMD ["auralus-api"]