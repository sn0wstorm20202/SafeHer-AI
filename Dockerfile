# Production image for the FastAPI backend only.
# The Next.js frontend is deployed independently on Vercel.
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PORT=8000

WORKDIR /app

# LightGBM uses OpenMP at runtime.
RUN apt-get update \
    && apt-get install --yes --no-install-recommends libgomp1 \
    && rm -rf /var/lib/apt/lists/*

COPY backend/requirements.txt ./requirements.txt
RUN python -m pip install --upgrade pip \
    && python -m pip install -r requirements.txt

# Copy only the API, trained model, and runtime data required by the backend.
COPY backend/src ./backend/src
COPY backend/data ./backend/data
COPY backend/artifacts ./backend/artifacts

RUN useradd --create-home --uid 10001 appuser \
    && chown -R appuser:appuser /app
USER appuser

EXPOSE 8000

# Azure Container Apps sends traffic to the configured target port.  PORT also
# makes this image compatible with platforms that provide their own port.
CMD ["sh", "-c", "exec uvicorn backend.src.api.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
