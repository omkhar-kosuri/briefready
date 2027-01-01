# Step 1: build the React files.
FROM node:24-slim AS frontend
WORKDIR /build
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# Step 2: a small Python image that serves the API and the built files.
FROM python:3.13-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /srv
COPY backend/requirements.txt backend/
RUN pip install --no-cache-dir -r backend/requirements.txt
COPY backend/app backend/app
COPY backend/catalog backend/catalog
COPY --from=frontend /build/dist frontend/dist
# Run as a normal user, so a bug in the app cannot change the container itself.
RUN useradd --no-create-home briefready
USER briefready
EXPOSE 8000
# Hosting services choose the port through PORT. Access logs are off for privacy.
CMD ["sh", "-c", "exec uvicorn app.main:app --app-dir backend --host 0.0.0.0 --port ${PORT:-8000} --no-access-log"]
