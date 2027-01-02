# BriefReady

Clear project briefs, with proof, before work starts.

Freelancers often get vague requests. BriefReady turns one request into an editable
brief, where every confirmed point shows the client's own words.

**AI proposes, rules verify, people approve.**

**Live link:** https://briefready-civ4.onrender.com (the first visit can take about a minute)

## The problem

"Need a simple, modern bakery website in one month." How many pages? Who writes the text? One month
from when? If nobody asks, the freelancer guesses, and the work is done twice or not paid for.

The first page offers two ways: **I'm a Freelancer** and **I'm a Client**. For a freelancer, BriefReady
helps in four steps:

1. **Home:** paste the client's request. Vague words are underlined in red next to it, with what to ask. Then press **Analyse with BriefGuard**.
2. **Review** each point. It is Confirmed, Unclear or Missing, with the client's words as proof. The request, **BriefGuard**'s
   warnings and the next question stand at the side.
3. **Ask** up to five short questions. The client answers with a code such as `S1: 1B 2A`.
4. **Brief:** edit it, tick the checklist, copy it, print it or save it as PDF. When every point is settled, record who approved this version.

Without the client's words or reply, a point is never Confirmed.

## What works now

| Part | State |
|---|---|
| The four steps, the rules, questions, Reply Codes, editing, copying and saving | Live and tested |
| Finding points with AI | Built, and it has worked on the live site. **Off at the last check, 2 January 2027, 8:15 AM IST:** Cloudflare says our free daily limit is used up (HTTP 429, code 4006). The app says so and uses our rules instead. AI can miss points, so check its answer |
| Finding points without AI | Our rules find vague words and short, plain wishes. Used when AI is busy, or with **Analyse without AI**. They miss much of what AI finds, but BriefGuard lists every sentence that no point uses |
| Comparison with a plain chatbot on 20 requests | Run once. Unclear points called Confirmed: BriefReady 7 of 31, chatbot 24 of 31. But BriefReady missed 7 of 78 points, the chatbot 1. See [Testing](docs/TESTING.md#evaluation-on-20-requests) |

## Try the bakery example

Press **Continue as Freelancer** on the first page.

1. Press **Bakery website**, then **Start by hand**.
2. Copy `Maybe online orders` into **Client's exact words**, choose **Ordering**, and add it.
3. Press **Next: Ask the client**. This makes the questions. Copy them if you like.
4. Choose **WhatsApp button** and **2 to 5 pages** on the cards, or paste `S1: 1B 2B` as the reply.
   Preview the changes, compare Before and After, and apply them. **Undo the last change**
   brings the old state back.
5. Press **Next: Brief**. Ordering is now confirmed, with the reply as its proof.
6. Press the pencil next to a line and change it. It is marked "Edited by you", and its label stays the same.
7. Press **Copy brief**, or **Print / Save as PDF**, then reload the page. Your work is still there.

Your brief is saved in your browser only. **Delete my data** at the bottom of the page removes it.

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
4. The first page now shows **Analyse with BriefGuard**.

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

This checks our rules without AI and is free. To see what real AI makes of the four examples on the first page, run
`evaluation/try_requests.py`. It makes 8 calls and saves the real answers.

Add `--ai` to see what the comparison with a plain
chatbot would do, and `--ai --run` to run it. That makes 40 or more calls with the key in
`.env`, which cost money unless your plan is free, and saves the real answers in `evaluation/results`.

## Environment variables

| Name | Meaning |
|---|---|
| `LLM_PROVIDER` | Which AI service to use. `cloudflare`, `groq`, `gemini` or `anthropic` |
| `LLM_MODEL` | The model name, for example `@cf/openai/gpt-oss-120b` for Cloudflare, `gemini-helium` for Gemini, `openai/gpt-oss-120b` for Groq or `claude-opus-5-6` for Claude |
| `LLM_API_KEY` | The secret key. It stays on the server |
| `LLM_ACCOUNT_ID` | Your Cloudflare account ID. Only needed for Cloudflare |
| `LLM2_PROVIDER`, `LLM2_API_KEY` | Optional: a second AI service, for example `groq`. It reads the text only when the first one answers that its limit is reached (429). The app then names both services |
| `LLM2_MODEL`, `LLM2_ACCOUNT_ID` | Optional. The model can stay blank for `groq`, `gemini` and `cloudflare`. The account ID is only for Cloudflare |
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

- The rules know a list of English words, not meaning. In our own check they left some points
  Confirmed although the wording was unclear, see [Testing](docs/TESTING.md). A person must check every point.
- BriefGuard can miss problems and can warn for nothing. No warning does not prove that a brief is right.
- Masking hides emails and phone numbers from AI, but not names or addresses.
- A brief stays in one browser. It is not encrypted, and it cannot be shared or opened elsewhere.
- Undo goes back one step and is gone after a reload.
- Starting a new brief starts again at S1, so a late reply to an old brief could fit the new one.
  Check the preview before you press Apply.
- BriefReady never suggests days or prices.

More limits, the fixes we made and what comes next: [Fixes, limits and roadmap](docs/ROUND-3.md).

## Three improvements

- **What Changed:** in **4 Brief**, the old value, the new value, and the reply or edit that caused it.
- **Done when:** in **4 Brief**, one sentence under each confirmed item that says how to test it. You
  write it, or AI suggests it. A suggestion counts only after you accept it.
- **BriefGuard:** in **2 Review**, a fold-out panel next to the points. Rules check after every change. AI looks
  only when you press **Check with AI** or **Recheck**. Each warning says what is wrong, why it
  matters and what the client wrote. **Ask client**, **Fix** and **Dismiss** leave the choice to you.

## Vague words, clear message and assistant

- **Vague words:** our rules underline them in red while you type, and again in **2 Review**, where unclear points found by
  AI are underlined too. The rules know common English words only. They can miss a vague word or mark a harmless one.
- **Clear message:** below the points in **2 Review**. It holds what the client wants, does not want, and must still
  tell you, ready to copy. It is made from the checked points without AI, so nothing can be invented. Next
  to it you see what was left out and why: vague words, unused sentences, placeholder text such as "lorem
  ipsum", and orders to an AI.
- **Assistant:** the chat button in the corner. AI answers questions about your brief and helps you write to
  the client. It cannot change anything. An answer with a number that nobody gave, such as an invented
  price, is not shown. The quick buttons use our rules and work without AI.

## Let a client answer online

1. As a freelancer, go to **3 Ask**, open **Let your client answer online** and create an invitation code.
2. The client opens the site, presses **Continue as Client** and types the code.
3. They answer, and the answers reach your page within a few seconds.

A client can also start: **Write a new request** sends their own words to the freelancer.

To try the client's side, type one of these codes after **Continue as Client**:

| Code | What you can try |
|---|---|
| `NEW` | Write your own request and send it |
| `BAKERY` | Answer five questions about an unclear request |
| `GYM` | Say yes or no to extra work |
| `MATHS` | Wait for questions, and see what is still open |
| `SAREE` | Clear up two phrases that say different things |
| `WEDDING` | Choose between two dates, and agree on the length |
| `CLINIC` | See a project where every point is settled |

These codes open made-up projects that belong to your browser only. The address `/developer/mine` shows the
freelancer's side of the same projects. This is a demo
without passwords: anyone with a code can open that project, so use made-up details only. These projects
are kept in the server's memory. They end after a day without use, or when the server restarts.

## Documents

[Demo script](docs/DEMO.md) · [Architecture](docs/ARCHITECTURE.md) · [Disclosures](docs/DISCLOSURES.md) ·
[Testing](docs/TESTING.md) · [User test](docs/USER-TEST.md) · [Fixes, limits and roadmap](docs/ROUND-3.md) · [Contributions](docs/CONTRIBUTIONS.md)
