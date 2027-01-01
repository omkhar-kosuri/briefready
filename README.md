# BriefReady

Clear project briefs, with proof, before work starts.

Freelancers often get vague requests. BriefReady turns one request into an editable
brief, where every confirmed point shows the client's own words.

**AI proposes, rules verify, people approve.**

**Live link:** https://briefready-civ4.onrender.com (the first visit can take about a minute)

## Progress

| Phase | What it adds | State |
|---|---|---|
| 1 | Running skeleton: FastAPI serves React, tests, Dockerfile | Done |
| 2 | Full flow without AI, first deployment | Done |
| 3 | AI extraction | Not started |
| 4 | Verification rules | Not started |
| 5 | Questions, Reply Codes, Consequence Preview | Not started |
| 6 | Editable brief, copying, local saving | Not started |
| 7 | Mobile, accessibility, errors, evaluation | Not started |
| 8 | Final deployment and documents | Not started |

## Try the bakery example

1. Press **Bakery website**, then **Start by hand**.
2. Copy `Maybe online orders` into **Client's exact words**, choose **Ordering**, and add it.
3. Go to **3 Ask** and make the next question. Copy the message if you like.
4. Paste `S1: 1B` as the reply, preview the change and apply it.
5. Go to **4 Brief**. Ordering is now confirmed, with the reply as its proof.

Until phase 6, your work is lost when the page is closed or reloaded.

## Set up (Windows PowerShell)

You need Python 3.11 or newer and Node 20.19 or newer. Run everything from this folder.

```powershell
py -m venv .venv
.venv\Scripts\python -m pip install -r backend/requirements-dev.txt
npm --prefix frontend ci
```

On Mac or Linux, use `python3` for `py` and `.venv/bin/python` for `.venv\Scripts\python`.

## Run it

```powershell
npm --prefix frontend run build
.venv\Scripts\python -m uvicorn app.main:app --app-dir backend --reload --no-access-log
```

Open http://127.0.0.1:8000.

While changing the interface, keep that running and start `npm --prefix frontend run dev`
in a second terminal. It updates the page as you save, at the address it prints.

## Test it

```powershell
.venv\Scripts\python -m pytest backend
npm --prefix frontend test
npm --prefix frontend run build
npm --prefix frontend run e2e
```

The last command tests the built app in a real browser, so build first. The first time,
install that browser from the `frontend` folder: `npx playwright install chromium`.

To run the browser tests against the public site instead of your computer:

```powershell
$env:PUBLIC_URL = "https://briefready-civ4.onrender.com"; npm --prefix frontend run e2e; Remove-Item Env:PUBLIC_URL
```

## Environment variables

| Name | Meaning |
|---|---|
| `LLM_PROVIDER` | Which AI service to use |
| `LLM_MODEL` | The model name |
| `LLM_API_KEY` | The secret key. It stays on the server |
| `PORT` | Port used inside Docker (8000 if not set) |

Copy `.env.example` to `.env`, fill it in, and add `--env-file .env` to the uvicorn
command. All are optional for now, because AI arrives in phase 3.

## Docker

```powershell
docker build -t briefready .
docker run --rm -p 8000:8000 briefready
```

## Deploy on Render

`render.yaml` holds the settings. In the Render dashboard choose **New**, then **Blueprint**,
and pick this repository. Render builds the Dockerfile and updates the site after each push.

The free plan sleeps after 15 minutes without visitors, so the next visit starts slowly.

## Documents

[Architecture](docs/ARCHITECTURE.md) · [Disclosures](docs/DISCLOSURES.md) ·
[Testing](docs/TESTING.md) · [Contributions](docs/CONTRIBUTIONS.md)
