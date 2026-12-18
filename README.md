# Online Bookstore — Deployment & Monitoring in Kubernetes (AI316B)

Complete full-stack implementation for **Software System Engineering and DevOps (AI316B)** practical examination: **Deployment and Monitoring of an Online Bookstore in Kubernetes**.

---

## 1. Project Overview

The **Campus Online Bookstore** allows students to browse engineering textbooks, search and filter by category or ISBN, view book details, manage catalogue items, place persisted demo orders (via Quick Order or a multi-item Shopping Cart), and inspect live backend health and Prometheus telemetry.

The project is built from the starter codebase and preserves its original structure while implementing complete frontend, backend, database, Docker, Kubernetes, Prometheus, and Grafana configurations.

---

## 2. Technologies Used

| Layer | Technology |
|---|---|
| **Frontend** | React 18, Vite 5, Nginx 1.27 Alpine (multi-stage build + reverse proxy) |
| **Backend** | Node.js 20, Express 4, `pg`, `prom-client`, `cors`, `dotenv` |
| **Database** | PostgreSQL 16 Alpine (PVC in Kubernetes, named volume in Docker Compose) |
| **Testing** | Node.js Built-in Test Runner (`node --test`), `pg-mem` |
| **Containers** | Docker (multi-stage Dockerfiles), Docker Compose |
| **Orchestration** | Kubernetes (Namespace, ConfigMap, Secret, PVC, Deployment, ClusterIP/NodePort Services, Ingress, HPA) |
| **Monitoring** | Prometheus v2.55.1, Grafana 11.3.0 |

---

## 3. Project Architecture

```text
Browser / User
   │
   ├─── Ingress (bookstore.local) or NodePort (:30080) / Compose (:8080)
   ▼
[ Frontend Pod / Container: Nginx + React Static Bundle ]
   │  serves / (React SPA)
   │  proxies /api/*, /health, /metrics ───────────────────────┐
   ▼                                                           ▼
[ Backend Pods / Container: Express REST API (:3000) ] ◀─── [ Prometheus (:9090) ]
   │  - GET/POST/PUT/DELETE /api/books                         │  scrapes /metrics
   │  - GET/POST /api/orders                                   ▼
   │  - GET /health (readiness), /health/live (liveness)   [ Grafana (:3001 / :30300) ]
   │  - GET /metrics (prom-client)                            - Dashboard & 5xx Alert Rule
   ▼  Kubernetes Service DNS: postgres-service:5432
[ PostgreSQL Pod / Container (:5432) ]
   │
   ▼
[ PersistentVolumeClaim (postgres-pvc, 1Gi) / Docker Volume ]
```

### Folder Structure
- `backend/` — Express API (`src/app.js`, `src/server.js`, `src/config/env.js`, `src/db/pool.js`, `src/metrics/prometheus.js`, `src/routes/*.js`), `Dockerfile`, and integration tests (`tests/api.test.js`)
- `frontend/` — React + Vite UI (`src/App.jsx`, `src/api/bookstore.js`, `src/components/*.jsx`), `nginx.conf`, and multi-stage `Dockerfile`
- `k8s/` — Kubernetes manifests (`00-namespace.yaml` through `09-monitoring.yaml`)
- `prometheus/` — `prometheus.yml` scrape config and `alert_rules.yml`
- `grafana/` — Provisioned datasource, `Online Bookstore Monitoring` dashboard JSON, and 5xx alert rule
- `docker-compose.yml` & `.env.example` — Complete multi-container local stack

---

## 4. Prerequisites

- **Node.js** `>= 18` and **npm**
- **Docker** and **Docker Compose** (Docker Desktop running)
- **Kubernetes** (`minikube` or `kind`) and **kubectl** (for Kubernetes deployment)
- **PostgreSQL 16** (only needed if running backend directly on host without Docker)

---

## 5. Installation Instructions (Local Development)

1. **Create your environment file:**
   ```bash
   cp .env.example .env
   ```
2. **Install backend dependencies:**
   ```bash
   cd backend
   npm install
   ```
3. **Install frontend dependencies:**
   ```bash
   cd ../frontend
   npm install
   ```
4. **Run locally (with PostgreSQL running and `DATABASE_URL` configured in `.env`):**
   ```bash
   # Terminal 1 (Backend on :3000)
   cd backend
   npm run dev

   # Terminal 2 (Frontend on :5173 with Vite proxy to :3000)
   cd frontend
   npm run dev
   ```

---

## 6. Docker Execution Commands

Ensure Docker Desktop is running, then launch all 5 services (`db`, `backend`, `frontend`, `prometheus`, `grafana`):

```bash
docker compose up --build -d
```

Check running containers and health status:
```bash
docker compose ps
docker compose logs -f backend
```

Access URLs:
- **Frontend UI:** `http://localhost:8080`
- **Backend Health & Books API:** `http://localhost:3000/health`, `http://localhost:3000/api/books`
- **Prometheus Metrics Endpoint:** `http://localhost:3000/metrics`
- **Prometheus UI:** `http://localhost:9090`
- **Grafana UI:** `http://localhost:3001` (credentials: `admin` / `admin`)

Stop and clean up:
```bash
docker compose down
```

---

## 7. Kubernetes Deployment Commands

1. **Build container images and load into Minikube (or push to Docker Hub):**
   ```bash
   docker build -t bookstore-backend:1.0.0 ./backend
   docker build -t bookstore-frontend:1.0.0 ./frontend

   # For Minikube local cluster:
   minikube image load bookstore-backend:1.0.0
   minikube image load bookstore-frontend:1.0.0
   ```
   *(If pushing to Docker Hub, tag as `<username>/bookstore-backend:1.0.0` and `<username>/bookstore-frontend:1.0.0`, push them, and update the `image:` fields in `k8s/05-backend.yaml` and `k8s/06-frontend.yaml`.)*

2. **Apply all Kubernetes manifests:**
   ```bash
   kubectl apply -f k8s/
   ```

3. **Verify resources in the `bookstore` namespace:**
   ```bash
   kubectl get pods -n bookstore
   kubectl get svc -n bookstore
   kubectl get pvc -n bookstore
   kubectl get ingress -n bookstore
   kubectl get hpa -n bookstore
   ```

4. **Access the application and monitoring UIs:**
   - **NodePort (Minikube):** `minikube service frontend-service -n bookstore --url` (or `http://<node-ip>:30080`)
   - **Port-Forward:** `kubectl port-forward -n bookstore svc/frontend-service 8080:80`
   - **Prometheus & Grafana (NodePort):** `:30090` (Prometheus) and `:30300` (Grafana), or port-forward `svc/prometheus-service` and `svc/grafana-service`.
   - **Ingress (optional):** Enable `minikube addons enable ingress` and map `bookstore.local` to `minikube ip` in your hosts file.

---

## 8. Monitoring Setup (Prometheus & Grafana)

### Metrics Exposed at `/metrics`
- `http_requests_total` (labels: `method`, `route`, `status_code`)
- `http_request_duration_seconds` (histogram)
- `bookstore_orders_total` (label: `status`)
- `bookstore_books_catalog_total` (gauge)
- Node.js default process & memory metrics (`process_cpu_seconds_total`, `nodejs_heap_size_used_bytes`, etc.)

### Key PromQL Queries
- **HTTP Request Rate:** `sum(rate(http_requests_total[5m]))`
- **Requests by Status Code:** `sum by (status_code) (http_requests_total)`
- **Container CPU Usage (`bookstore` namespace):**
  `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))`
- **5xx Error Rate (%):**
  `(sum(rate(http_requests_total{status_code=~"5.."}[5m])) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)) * 100`

### Grafana Dashboard & Alert Rule
- **Dashboard:** `Online Bookstore Monitoring` is auto-provisioned in both Docker Compose (`grafana/`) and Kubernetes (`k8s/09-monitoring.yaml`) with panels for HTTP request rate, status codes, backend CPU usage, pod/target availability, and 5xx error percentage.
- **Alert Rule:** Fires when the HTTP 5xx error rate exceeds `5%` for `2` consecutive minutes while request rate is `> 0.01 req/s` (avoiding false alerts during zero traffic). Test it using the **Simulate 5xx Alert Test** button in the UI's **Observability & Metrics** tab or `POST /api/simulate-error`.

---

## 9. Testing Instructions

1. **Run automated backend API & DB tests (uses `node:test` + `pg-mem`):**
   ```bash
   cd backend
   npm test
   ```
   Tests cover `/health` (`200` connected and `503` disconnected), `/health/live`, `/api/books` search/filter/CRUD, `/api/orders` transactional stock updates & listing, `409` delete protection on ordered books, `POST /api/simulate-error`, and `/metrics` Prometheus output.

2. **Build the production frontend bundle:**
   ```bash
   cd frontend
   npm run build
   ```

3. **Validate Docker Compose & Kubernetes YAML configurations:**
   ```bash
   docker compose config -q
   kubectl apply --dry-run=client -f k8s/
   ```

---

## 10. API Endpoints Reference

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/health` | Readiness probe (verifies PostgreSQL `SELECT 1`) |
| `GET` | `/health/live` | Liveness probe |
| `GET` | `/metrics` | Prometheus metrics endpoint |
| `GET` | `/api/books` | List books (`?search=`, `?category=`, `?sort=`) |
| `GET` | `/api/books/:id` | Single book details |
| `POST` | `/api/books` | Create a book |
| `PUT` | `/api/books/:id` | Update a book |
| `DELETE` | `/api/books/:id` | Delete an unordered book |
| `GET` | `/api/orders` | List recent persisted orders |
| `POST` | `/api/orders` | Place a demo order (`{ bookIds }` or `{ items, customerName, customerEmail, notes }`) |
| `POST` | `/api/simulate-error` | Controlled HTTP 500 endpoint for 5xx alert verification |

---

## 11. Troubleshooting

- **`docker compose` fails with pipe/daemon error:** Ensure Docker Desktop is started and running Linux containers before executing `docker compose` or `docker build`.
- **Backend pod in `CrashLoopBackOff` in Kubernetes:** Check `kubectl logs -n bookstore deploy/backend`. Usually PostgreSQL is still initializing (`postgres` pod not Ready yet) or `bookstore-secret` / `bookstore-config` values do not match.
- **ImagePullBackOff on Minikube:** Ensure `imagePullPolicy: IfNotPresent` is kept in `k8s/05-backend.yaml` and `k8s/06-frontend.yaml` and run `minikube image load bookstore-backend:1.0.0` and `minikube image load bookstore-frontend:1.0.0`.
- **Frontend shows "Could not load books":** Verify the backend service (`http://backend:3000`) is running and reachable, and check Nginx proxy logs (`kubectl logs -n bookstore deploy/frontend`).
- **Prometheus target shows `DOWN`:** Confirm backend is listening on port `3000` and `/metrics` returns `200 OK`; in Kubernetes verify the `backend` Service exists in the `bookstore` namespace (`backend.bookstore.svc.cluster.local:3000`).
- **Grafana panels show "No data":** Generate traffic in the Bookstore UI (browse books, place orders) and verify the Prometheus data source URL (`http://prometheus:9090` in Compose or `http://prometheus-service:9090` in Kubernetes).
