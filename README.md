# Career Analyzer

A React, Express, PostgreSQL and FastAPI app for comparing career paths. Sign in,
enter skills or extract them from a PDF, review the list, then run an analysis.
Each recommendation shows matched skills, gaps and a learning roadmap.

[Live demo](https://career-analyzer-frontend-xtx6.onrender.com) ·
[Backend](https://career-analyzer-backend.onrender.com)
(links from the original project; hosted versions may differ from this source).

## How the ranking works

Express loads roles, skill weights and roadmaps from PostgreSQL. The exact score is
the sum of the matching skill weights divided by the total weight for the role.
With an available embedding service, FastAPI compares the profile and role descriptions
using cosine similarity and ranks the top five using 60% exact + 40% semantic.
A matching interest substring in the role title adds five points, capped at 100.
Education is included in the semantic profile, not in the exact score.

If inference is unavailable, the app labels the result **Weighted skills only**
and omits the semantic score. A score is a ranking signal, not a hiring probability.

## Run locally

Use Node.js 22.12+ or 24, Python 3.11+ and PostgreSQL with the `psql` client.
Run the examples from the repository root in a Linux terminal. Keep secrets out of Git.

```bash
git clone https://github.com/singhkavyanshu-hash/career-analyzer.git
cd career-analyzer
(cd backend && npm ci && cp -n .env.example .env)
(cd frontend && npm ci && cp -n .env.example .env)
```

Set the local database credentials and a unique `JWT_SECRET` in `backend/.env`.
Generate a random value locally, e.g. `openssl rand -hex 32`. A configured
`DATABASE_URL` overrides the individual `DB_*` settings. Verify the target
database before seeding. Do not use production credentials for local tests.

### Database

For a **new, empty database only**, create the tables as a database owner.
The example assumes a local PostgreSQL role named `career_app` already exists.

```bash
createdb -h 127.0.0.1 -U career_app career_analyzer
psql -h 127.0.0.1 -U career_app -d career_analyzer -v ON_ERROR_STOP=1 -f database/schema.sql
```

For an **existing installation**, skip those two commands. Back up first.
For either installation, seed from the backend (the database role must own
the careers table or have the necessary privileges):

```bash
(cd backend && npm run seed)
```

The seed runs in a transaction. It adds the missing `careers.roadmap` column,
fills empty roadmaps and inserts missing roles, skills and links without
overwriting existing weights, descriptions, nonempty roadmaps or user history.
The bundled catalog has 8 roles, 36 distinct skills and 57 role–skill links.
For new links, the original three web roles use their previous weights where
defined, and all remaining links use weight 1. Adding roles or skills can
change future rankings; saved analyses are snapshots.

### Start the services

Use three terminals, each starting from the repository root.

**1. FastAPI** — required for PDF parsing. For local semantic matching,
install the optional FastEmbed dependencies and set `EMBEDDING_BACKEND=local`
when starting the service. The first inference can download the model. Both
career matching and résumé extraction then use local CPU inference without
a token. Run the local smoke test below before starting the service to warm
the model cache.

```bash
cd ml-service
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements-local.txt
EMBEDDING_BACKEND=local python -c 'import main; print(main.get_embeddings(["React", "Frontend Developer"]).shape)'
EMBEDDING_BACKEND=local python -m uvicorn main:app --host 127.0.0.1 --port 8000
```

For the default lightweight setup, install `requirements.txt` instead and
start Uvicorn without `EMBEDDING_BACKEND=local`. The default `hf` mode uses
hosted inference if `HF_TOKEN` is exported; otherwise it uses keyword extraction
and exact skill scoring. The example environment file is not loaded automatically.
The Docker image installs only the default dependencies.

**2. Express** — `cd backend && npm run dev` (default port 5001).

**3. React** — `cd frontend && npm run dev` (usually http://localhost:5173).
Set `VITE_API_URL` to the backend base URL including `/api` before building.

### Verify

Register a test account, enter `HTML, CSS, JavaScript, React`, set interest
to `Frontend` and provide education. On a fresh seed in skills-only mode the
Frontend Developer result is 88%: 20 of 24 weighted points, rounded to 83%,
plus 5 for interest. Open the roadmap, then check History. Sign out and
register a second account; its history should be empty.

```bash
curl -fsS http://localhost:5001/api/health
curl -fsS http://localhost:5001/api/db-test
curl -fsS http://127.0.0.1:8000/
(cd frontend && npm run lint && npm run build)
(cd ml-service && .venv/bin/python -m unittest -v)
```

The Python unit tests use mocked embeddings, not a live provider. To check live
inference, use a synthetic profile and confirm `scoringMode: "hybrid"`
and a numeric `semanticScore` in the analysis response. A healthy API alone
does not prove inference is working.

## API and privacy

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/api/auth/register`, `/api/auth/login` | Get a JWT |
| POST | `/api/career/analyze` | Rank and store a profile snapshot |
| GET | `/api/career/history` | Read the signed-in user's previous analyses |
| POST | `/api/career/upload-resume` | Extract skills from multipart field `resume` |

Career routes require `Authorization: Bearer <token>`. Upload one text-based,
unencrypted PDF under 5 MiB and at most 20 pages. Scans require manual entry.
An upload returns detected skills, not the entire document. The analysis
stores submitted profile data and recommendations, not the PDF. With hosted inference enabled,
résumé excerpts and profile details may be sent to Hugging Face. Local inference
does not send these texts to the provider. Use synthetic data for public demos
and review detected skills.

Before a public release, restrict CORS, configure verified database TLS,
protect the ML service from direct public access, and add authentication
rate limits. This is a portfolio project, not a production security audit.
