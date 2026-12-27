# Container image for the snowbelt API. Production runs on Vercel without it (D14);
# this image is for running the API locally the way a host would, and as a fallback
# for any container host. Only the API goes in here. The scrapers and weather jobs
# run in GitHub Actions.

FROM python:3.14-slim

# uv, copied from its official image (pinned to the version used locally)
COPY --from=ghcr.io/astral-sh/uv:0.11.26 /uv /bin/uv

WORKDIR /app

# Precompile .pyc files for a faster start; copy (not link) packages into the venv
ENV UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy

# Dependencies first, so Docker reuses this layer when only the code changes
COPY pyproject.toml uv.lock ./
RUN uv sync --locked --no-dev --no-install-project

COPY app ./app

ENV PATH="/app/.venv/bin:$PATH"

# Run as a non-root user
RUN useradd --create-home appuser
USER appuser

# Container hosts usually set PORT; 8000 when running locally
EXPOSE 8000
CMD ["sh", "-c", "fastapi run app/main.py --host 0.0.0.0 --port ${PORT:-8000}"]
