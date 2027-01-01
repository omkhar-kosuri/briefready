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
| 3 | AI extraction | Built and tested with fixed answers. Not yet tried with a real key |
| 4 | Verification rules | Done |
| 5 | Questions, Reply Codes, Consequence Preview, undo | Done |
| 6 | Editable brief, copying, local saving | Done |
| 7 | Mobile, accessibility, errors, evaluation | Done, except the AI comparison, which needs a key |
| 8 | Final deployment and documents | Not started |

## Try the bakery example

1. Press **Bakery website**, then **Start by hand**.
2. Copy `Maybe online orders` into **Client's exact words**, choose **Ordering**, and add it.
3. Go to **3 Ask** and make the next questions. Copy the message if you like.
4. Paste `S1: 1B 2B` as the reply, preview the changes and apply them. **Undo the last change**
   brings the old state back.
5. Go to **4 Brief**. Ordering is now confirmed, with the reply as its proof.
6. Press **Edit** on a line and change it. It is marked "Edited by you", and its label stays the same.
7. Press **Copy brief** or **Copy checklist**, then reload the page. Your work is still there.

Your brief is saved in your browser only. **Delete my data** at the bottom of the page removes it.

## Turn on AI

BriefReady works without AI. To add it:

1. Create an API key in the Claude Console and set a spending limit there. API use is paid.
2. Copy `.env.example` to `.env` and fill in the three values. Git ignores `.env`.
3. Start the server with `--env-file .env` added to the command below.
4. The first page now shows **Find points with AI**.

On Render, add the same three names under **Environment**. Never put the key in the code, in
GitHub or in a chat.

If AI fails, the app says so and opens manual mode with the text still there.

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

## Evaluate it

`evaluation/requests.json` holds 20 vague requests with the answers we expect. The expected answers
are a draft until the team has reviewed them.

```powershell
.venv\Scripts\python evaluation/run_eval.py
```

This checks our rules without AI and is free. Add `--ai` to see what the comparison with a plain
chatbot would do, and `--ai --run` to run it. That makes 40 or more paid calls with the key in
`.env` and saves the real answers in `evaluation/results`.

## Environment variables

| Name | Meaning |
|---|---|
| `LLM_PROVIDER` | Which AI service to use. Only `anthropic` works now |
| `LLM_MODEL` | The model name, for example `claude-haiku-5-5` or `claude-opus-5-6` |
| `LLM_API_KEY` | The secret key. It stays on the server |
| `PORT` | Port used inside Docker (8000 if not set) |

All are optional. AI is on only when the first three are filled in.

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
