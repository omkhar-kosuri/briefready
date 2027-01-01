# BriefReady

Clear project briefs, with proof, before work starts.

Freelancers often get vague requests. BriefReady turns one request into an editable
brief, where every confirmed point shows the client's own words.

**AI proposes, rules verify, people approve.**

**Live link:** https://briefready-civ4.onrender.com (the first visit can take about a minute)

## The problem

"Need a simple, modern bakery website in one month." How many pages? Who writes the text? One month
from when? If nobody asks, the freelancer guesses, and the work is done twice or not paid for.

BriefReady helps in four steps:

1. **Paste** the client's request.
2. **Review** each point. It is Confirmed, Unclear or Missing, with the client's words as proof.
3. **Ask** up to five short questions. The client answers with a code such as `S1: 1B 2A`.
4. **Brief:** edit it, copy it, and see whether it is ready to quote.

Without the client's words or reply, a point is never Confirmed.

## What works now

| Part | State |
|---|---|
| The four steps, the rules, questions, Reply Codes, editing, copying and saving | Live and tested |
| Finding points with AI | Works, also on the live site, with Cloudflare's free plan. It can miss points, so check its answer. All visitors share the free daily limit |
| Comparison with a plain chatbot on 20 requests | Run once. Unclear points called Confirmed: BriefReady 7 of 31, chatbot 24 of 31. But BriefReady missed 7 of 78 points, the chatbot 1. See [Testing](docs/TESTING.md#evaluation-on-20-requests) |

## Try the demo login

The home page leads to a demo with two connected logins. Every visitor gets a demo of their own.

1. Press **Try the demo login**, then **Sign in as the developer**. Each client is listed separately.
2. Open **Sunrise Bakery**. Their dashboard shows only their details, project and consequences.
3. Open `/login` in a second tab and press **Sign in as Sunrise Bakery**. Choose **Order form**, which
   shows what it adds to the work, and press **Send my answers**.
4. The answer reaches the developer's tab within a few seconds. Both tabs list the consequence.
5. As the developer, go to **3 Ask**, press **Make new questions** and agree. The client is then asked
   for a clear yes.

On another device, sign in with the code from the client's dashboard. There are no passwords, and anyone
with a code can open that login, so use made-up details only. The demo is kept in the server's memory.
It ends after a day without use or when the server restarts, for example when the free plan sleeps.

## Try the bakery example

Open `/brief`, or press **Use it without a login** on the home page.

1. Press **Bakery website**, then **Start by hand**.
2. Copy `Maybe online orders` into **Client's exact words**, choose **Ordering**, and add it.
3. Go to **3 Ask** and make the next questions. Copy the message if you like.
4. Paste `S1: 1B 2B` as the reply, preview the changes and apply them. **Undo the last change**
   brings the old state back.
5. Go to **4 Brief**. Ordering is now confirmed, with the reply as its proof.
6. Press **Edit** on a line and change it. It is marked "Edited by you", and its label stays the same.
7. Press **Copy brief** or **Copy checklist**, then reload the page. Your work is still there.

Without a login, your brief is saved in your browser only. **Delete my data** at the bottom of the page removes it.

## Turn on AI

BriefReady works without AI. To add it:

1. Create an API key. You can choose:
   - **Cloudflare Workers AI**, with the open model `@cf/openai/gpt-oss-120b`. It has a free plan:
     10,000 units ("neurons") a day on 2027-01-01, which is about 150 short requests (we measured about 60 each). Also fill in
     `LLM_ACCOUNT_ID`.
   - **Groq**, with an open model. It has a free plan: 10 requests a minute and 100 a day for
     `openai/gpt-oss-120b` on 2027-01-01, shared by all visitors. Stay on the free plan and it costs nothing.
   - **Google Gemini**, with `gemini-helium`. It has a free plan, but Google uses the text to improve
     its products and people may read it. The app shows this warning. You must be 18 or older, and
     Google does not allow the free plan for apps offered to users in the European Economic Area,
     Switzerland or the United Kingdom.
   - **Claude** by Anthropic. API use is paid, so set a spending limit in the Claude Console first.
2. Copy `.env.example` to `.env` and fill in the values. Git ignores `.env`.
3. Start the server with `--env-file .env` added to the command below.
4. The first page now shows **Find points with AI**.

On Render, add the same names under **Environment**. Never put the key in the code, in
GitHub or in a chat.

If AI fails, the app says so and opens manual mode with the text still there.

## Set up (Windows PowerShell)

You need Python and Node 20.19 or newer. We tested Python 3.13 and 3.14. Run everything from the project folder.

```powershell
git clone https://github.com/omkhar-kosuri/briefready.git
cd briefready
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
chatbot would do, and `--ai --run` to run it. That makes 40 or more calls with the key in
`.env`, which cost money unless your plan is free, and saves the real answers in `evaluation/results`.

## Environment variables

| Name | Meaning |
|---|---|
| `LLM_PROVIDER` | Which AI service to use. `cloudflare`, `groq`, `gemini` or `anthropic` |
| `LLM_MODEL` | The model name, for example `@cf/openai/gpt-oss-120b` for Cloudflare, `gemini-helium` for Gemini, `openai/gpt-oss-120b` for Groq or `claude-opus-5-6` for Claude |
| `LLM_API_KEY` | The secret key. It stays on the server |
| `LLM_ACCOUNT_ID` | Your Cloudflare account ID. Only needed for Cloudflare |
| `PORT` | Port used inside Docker (8000 if not set) |

All are optional. AI is on only when the first three are filled in, and the account ID for Cloudflare.

## Docker

```powershell
docker build -t briefready .
docker run --rm -p 8000:8000 briefready
```

## Deploy on Render

`render.yaml` holds the settings. In the Render dashboard choose **New**, then **Blueprint**,
and pick this repository. Render builds the Dockerfile and updates the site after each push.

The free plan sleeps after 15 minutes without visitors, so the next visit starts slowly.

To check a new version, open `/api/health` on the live site and run the browser tests against it, as
shown above. If a version is broken, press **Rollback** next to an earlier one in
Render's dashboard. This also turns off automatic updates, so turn them on again after the fix.

## Limits

- The rules know a list of English words, not meaning. In our own check they left 8 of 78 points
  Confirmed although the wording was unclear. A person must check every point.
- Masking hides emails and phone numbers from AI, but not names or addresses.
- A brief stays in one browser. It is not encrypted, and it cannot be shared or opened elsewhere.
- Undo goes back one step and is gone after a reload.
- Starting a new brief starts again at S1, so a late reply to an old brief could fit the new one.
  Check the preview before you press Apply.
- BriefReady never suggests days or prices.

More limits, the fixes we made and what comes next: [Round 3](docs/ROUND-3.md).

## Round 3

Live since 2027-01-01:

- **What Changed view:** in **4 Brief**, the old value, the new value, and the reply or edit that caused it.
- **Done-when Checks:** in **4 Brief**, one sentence for each confirmed item that says how to test it. You
  write it, or AI suggests it. A suggestion counts only after you accept it.
- **Mistake Checker:** in **2 Review**, AI looks a second time for missed points, wrong meaning, disagreements
  and guesses. It only warns. **Fix** takes you to the right place, and **Ignore** hides the warning.

## Documents

[Demo script](docs/DEMO.md) · [Architecture](docs/ARCHITECTURE.md) · [Disclosures](docs/DISCLOSURES.md) ·
[Testing](docs/TESTING.md) · [User test](docs/USER-TEST.md) · [Round 3](docs/ROUND-3.md) · [Contributions](docs/CONTRIBUTIONS.md)
