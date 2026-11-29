# Deploying to Google Cloud

Services: **Cloud Run** (app container), **Artifact Registry** (images), **Cloud SQL for PostgreSQL**, **Secret Manager**, **Cloud Build** (CI/CD), **Cloud Logging & Monitoring**.

The commands below use `asia-south1` (Mumbai). Replace `PROJECT_ID`.

## 1. One-time setup

```bash
gcloud config set project PROJECT_ID
gcloud services enable run.googleapis.com artifactregistry.googleapis.com sqladmin.googleapis.com \
  secretmanager.googleapis.com cloudbuild.googleapis.com

# Artifact Registry
gcloud artifacts repositories create cafe-companion --repository-format=docker --location=asia-south1

# Runtime service account (least privilege)
gcloud iam service-accounts create cafe-companion-run
SA=cafe-companion-run@PROJECT_ID.iam.gserviceaccount.com
gcloud projects add-iam-policy-binding PROJECT_ID --member=serviceAccount:$SA --role=roles/cloudsql.client
gcloud projects add-iam-policy-binding PROJECT_ID --member=serviceAccount:$SA --role=roles/secretmanager.secretAccessor
```

## 2. Cloud SQL

```bash
gcloud sql instances create cafe-companion-db --database-version=POSTGRES_16 \
  --region=asia-south1 --tier=db-g1-small --storage-auto-increase
gcloud sql databases create cafe_companion --instance=cafe-companion-db
gcloud sql users create cafe --instance=cafe-companion-db --password="$(openssl rand -base64 24)"
```

Connection string for Cloud Run (Unix socket):

```
postgresql://cafe:<PASSWORD>@localhost/cafe_companion?host=/cloudsql/PROJECT_ID:asia-south1:cafe-companion-db
```

## 3. Secrets (never in code or images)

```bash
printf '%s' "$(openssl rand -base64 48)" | gcloud secrets create jwt-secret --data-file=-
printf '%s' "<YOUR_GEMINI_KEY>"          | gcloud secrets create gemini-api-key --data-file=-
printf '%s' "<DATABASE_URL_FROM_STEP_2>" | gcloud secrets create database-url --data-file=-
```

No Gemini key yet? Create `gemini-api-key` with an empty value — the app runs its demo AI engine.

## 4. CI/CD with Cloud Build

Grant the Cloud Build service account `roles/run.admin`, `roles/iam.serviceAccountUser` and `roles/artifactregistry.writer`, then connect the repository and create a trigger on `main` using `cloudbuild.yaml`. Each build:

1. builds the app image and a migrator image,
2. pushes both to Artifact Registry,
3. runs `prisma migrate deploy` as a Cloud Run job attached to Cloud SQL,
4. deploys the Cloud Run service with secrets mounted from Secret Manager.

Manual run: `gcloud builds submit --config cloudbuild.yaml --substitutions=SHORT_SHA=$(git rev-parse --short HEAD)`

## 5. Cloud Run settings explained

| Flag | Why |
| --- | --- |
| `--timeout=3600`, `--session-affinity` | Long-lived WebSockets stick to an instance |
| `--min-instances=1` | No cold start for the first guest; keeps sockets warm |
| `--max-instances=1` | Required while the in-memory store is active (stage 6 lifts this) |
| `--set-secrets` | Injects `JWT_SECRET`, `GEMINI_API_KEY`, `DATABASE_URL` from Secret Manager |

## 6. Logging & monitoring

The server writes one JSON line per API request (`severity`, `httpRequest`), which Cloud Logging parses automatically. Suggested alerts in Cloud Monitoring:

- Cloud Run 5xx ratio > 2% for 5 min
- p95 request latency > 1.5 s
- Uptime check on `/api/health`
- Log-based metric on `"[gemini] request failed"` to watch AI fallback rate

## 7. Custom domain & QR codes

Map a domain with `gcloud beta run domain-mappings create`. Print table QR codes that point to `https://<domain>/t/<cafe-slug>/<table-label>` (for example `/t/ember-and-bean/W2`).

## Local production-like run

```bash
cp .env.example .env        # set JWT_SECRET
docker compose up --build   # Postgres + migrations + app on http://localhost:8080
```
