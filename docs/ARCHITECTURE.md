# Architecture

This describes what exists now.

```mermaid
flowchart LR
  Browser[React page in the browser] -- /api --> API[FastAPI]
  Browser -- page files --> API
  API --> Dist[Built React files]
  API --> Rules[Rules and checklists]
  API -- masked text --> AI[Cloudflare, Groq, Gemini or Claude]
```

| File | Job |
|---|---|
| `backend/app/config.py` | Reads settings from environment variables |
| `backend/app/main.py` | API routes, security headers, serves the built page |
| `backend/app/models.py` | The shapes of all data |
| `backend/app/checklist.py`, `backend/catalog/` | Checklists and questions per project type |
| `backend/app/verify.py` | Runs all rules. The only place where a rule changes a label |
| `backend/app/clauses.py` | Finds the clause around a quote |
| `backend/app/meaning.py` | Rules for doubt, vague words and "no" |
| `backend/app/dates.py` | Decides whether words hold a clear date |
| `backend/app/conflicts.py` | Merges repeats and finds disagreements |
| `backend/app/questions.py` | Chooses the next questions, up to five |
| `backend/app/reply_codes.py` | Splits a reply into answers. Changes nothing |
| `backend/app/replies.py` | Works out what the answers change, and checks stored replies |
| `backend/app/brief.py` | Builds the brief from confirmed points and adds the user's edits |
| `backend/app/analyse.py` | Turns AI's answer into checked points |
| `backend/app/done_checks.py` | Decides which items need a Done-when Check and which checks still fit |
| `backend/app/suggest_checks.py` | Lets AI suggest checks, and refuses the ones that add facts |
| `backend/app/tidy.py` | Repairs slips in what AI returns: short quotes, "not only", text with photos |
| `backend/app/guard.py` | BriefGuard's rule checks. They only explain and never change a point |
| `backend/app/mistakes.py` | BriefGuard's AI check: turns AI's second look into warnings |
| `backend/app/vague_words.py` | Finds the vague words that the page underlines in red, without AI |
| `backend/app/approval.py` | Names each version of the brief and says whether an approval still fits it |
| `backend/app/clear_message.py` | Makes the clear message from the checked points, without AI |
| `backend/app/assistant.py` | The chat assistant: what AI may see and what may be shown |
| `backend/app/masking.py` | Hides emails and phone numbers from AI |
| `backend/app/llm/` | The AI provider: shape, retry, instructions, and one adapter each for Cloudflare, Groq, Gemini and Claude |
| `backend/app/demo.py`, `demo_api.py`, `demo_samples.py` | The connected demo: sign-in codes, clients, answers, made-up projects |
| `backend/app/consequences.py` | Lists what extra work means, for both logins |
| `frontend/src/Site.tsx`, `frontend/src/pages/` | Chooses the page for an address: first page, the app, and the client area |
| `backend/app/rate_limit.py` | Limits how often AI is used |
| `frontend/src/App.tsx` | Holds the project and shows the current step |
| `frontend/src/components/` | Small pieces of the page |
| `frontend/src/lib/api.ts` | Calls to the server |
| `frontend/src/lib/storage.ts` | Saves, opens and deletes the work in the browser |
| `frontend/src/lib/history.ts` | Compares the brief before and after each action, for "What Changed" |
| `frontend/src/lib/focus.ts` | Keeps the keyboard focus in a useful place |
| `evaluation/` | 20 requests, and the script that compares us with a plain chatbot |
| `frontend/src/styles/tokens.css` | Every colour and size, named once |

## How data moves

The browser holds the whole project. Each call sends it to the server, which checks it and
returns a new copy. The server keeps nothing, except in the connected demo below. Every route runs `check_points` first, so a
point without real proof cannot be Confirmed, even if the browser sends it that way.

A reply is worked out on a copy. The browser shows the change and only replaces its project
when the user presses Apply.

## The connected demo

"Let your client answer online" in **3 Ask** copies the brief here and shows the code. `/join` is the client's
entrance. `/login` shows both sides at once and is not linked.

One developer has several clients. A 12-character sign-in code opens one login, and the server decides
from the code what may be read. A client gets `ClientView`, which has no notes, warnings or other clients.

- Each visitor gets a separate demo, in memory: at most 100 demos with 10 clients each, for a day after
  the last use. When it is full, the demo that was unused for longest goes first.
- A client's answer is written as a Reply Code and goes through the same rules as a pasted reply. It
  counts at once, because it comes from the client. Their own words stay Unclear until the developer reads them.
- Every save names the version it is based on. An older one is refused, so the developer cannot
  overwrite an answer by accident. Undo is switched off once an answer arrives.
- An answer names the questions the client has read. If the words changed, for example the scope of
  extra work, it is refused and the client reads them again.
- Both pages ask for news every 4 seconds while they are visible.
- Each browser tab has its own login (`sessionStorage`), so both sides can be open next to each other.

There are no passwords, so this is a demo and not ready for real clients.

## Decisions

| Decision | Reason |
|---|---|
| FastAPI serves the React files | One address to deploy, and no cross-site (CORS) setup |
| No database or real accounts | Without the demo login, client text stays in the user's browser |
| `create_app(settings, dist)` | Tests can pass fake settings and folders |
| Strict Content-Security-Policy | The browser refuses scripts from anywhere but our site |
| The browser asks before using a kept page | After an update, an old page would look for files that no longer exist |
| Access logs off | Less is recorded about the people using the site |
| Plain CSS with tokens | Nothing extra to learn, and colours stay consistent |
| Vitest 4, not 5 | Vitest 5 needs Node 22, and the team's computer has Node 20 |
| The server sends back the whole project | One simple pattern for every button, and easy undo later |
| Quote positions counted by Python | JavaScript counts emoji differently, so `text.ts` converts |
| Only some checklist items are required | The rest appear under "Also worth asking", so a small project is not flooded |
| New points start as Unclear | Confirmed must be a deliberate choice |

## The verification rules

They run on every call, for points from AI and from people. They can lower a label to Unclear
and never raise one to Confirmed. Each change adds a short reason.

| Rule | Example | Result |
|---|---|---|
| The quote must exist | Invented words | Quote removed, Unclear |
| Doubt in the same clause | "Maybe online orders", "a blog if possible" | Unclear |
| Vague quality | "simple, modern" | Unclear |
| Vague word in a clear item | "a modern poster" | Stays Confirmed, with a note about "modern" |
| Clear "no" or removal | "No online payment", "a blog is not needed", "remove the blog" | Marked as not wanted. The label is not raised |
| Proposal | "I propose moving the date" | Unclear |
| Progress, not a total | "six pages remain" | Unclear |
| Uncertain "no" | "no blog for now", "the page should not be long" | Unclear |
| Mentioned, but not decided | "We want a photo gallery" | Photos is Unclear, with these words, and never called Missing (`mentions.py`) |
| Not really "no" | "not only", "no later than" | Ignored |
| Date without a start, in the past, or readable two ways | "in one month", "05/03/2027" | Unclear |
| Two answers that disagree | "5 pages" and "8 pages" | Both Unclear, each quoting the other |
| A "no" to online payment and a way to pay online | "No online payments" and "pay through Razorpay" | Both Unclear. "No UPI" and "card payments" do not disagree |
| Required item without client words | No number of pages was added | Missing. It says "Not added yet", because the request may still mention it |

When the wording is uncertain, the rules choose Unclear. A needless question costs less than a
wrong promise.

**Limits.** The rules know a list of English words, not meaning. Other languages, spelling
mistakes, sarcasm and unusual wording can pass unnoticed. A person must still check every point.
If a rule is wrong, the user cannot overrule it yet. They can ask the client.

## Questions and replies

| The client sends | What happens |
|---|---|
| `S1: 1B` | The point becomes Confirmed, with the code as proof |
| `S1: 1C`, an option that adds work | Stays Unclear. The next set asks for a clear yes |
| `S1: 1N` | Stays open, and is asked again after the other questions |
| `S1: 1X by phone`, or `S1: 1B but only on weekdays` | Stays Unclear until the user reads it and marks it Confirmed |
| A normal sentence | The user chooses the point it is about, then reviews it |
| An old set, unknown question or option, two different answers | Refused with a reason. Nothing changes |

- Every answer is checked before any is used, so a reply with a mistake changes nothing.
- A set can be answered in parts. Making new questions closes the old set.
- The rules for doubt, "no" and dates also read the client's own words in a reply.
- The server reads the stored reply again on every call, so a code cannot be moved to another
  point or value.
- Undo goes back one step. Making a question set cannot be undone, because its number would be
  used twice and an old reply could then change the wrong question.
- On the page, the user can also choose an answer on a card. This only writes the Reply Code, and the same
  rules read it after Preview.
- "Ask client" in BriefGuard makes a set that starts with that point. A Confirmed point is opened again first.
- Points outside the checklist get a simple question about the client's own words.

## The brief, edits and saving

- An edit is stored next to our own line, not in the point. It changes the wording and never a
  label, so "Ready to quote" depends only on the client's words and on "Not needed" choices.
- Edited lines are marked on the page and in the copied text.
- When the line behind an edit changes, for example after a reply, the edit is put aside and
  shown under "Edits that no longer fit". It is not copied.
- An idea that is not in the request can only be saved as a note.
- "Not needed" works for Missing items only. The brief lists it as decided by us, not by the
  client. It is dropped when the client answers that question after all.
- The project is saved in `localStorage` after every change, with a version number. When it is
  opened, the server checks it like any other project, so changed storage cannot confirm a point.
- Work that cannot be read is kept until the user starts a new brief or deletes it.
- If the browser does not allow saving, the page says so. If another tab changes the work, the
  page says that too. Undo is not saved.

`localStorage` is not encrypted. Anyone who uses the same browser profile can read the brief.

## BriefGuard

Two kinds of checks share one panel. Neither can change a point.

**Rules** run in `guard.py` at the end of every `check_points` call, so they are always up to date and cost
nothing. They put what the verification rules found in words: what is wrong, why it matters, and the quote. They
also list every sentence that no point uses. A long letter folds them up, and after 60 the rest share one card.
One conflict gives one card with all its phrases. The server works the
warnings out again each time, so the browser cannot send false ones. A dismissed warning stays away until
its words change.

**AI** looks only after the user presses **Check with AI** or **Recheck**, next to the user's work. When the brief
changed in the meantime, the warnings are added to the newer brief. When AI fails, the rules still work.

- Python numbers the sentences and marks those that no point quotes. AI must say for every sentence
  which words no point covers. In a free list it often forgot gaps.
- The route changes no point, and a test compares the brief before and after.
- Every warning shows the client's exact words. Python refuses a warning without them, with a number
  that is nowhere in the request or the points, about words that a point already covers, or about
  words after an order to an AI.
- Warnings about "wrong meaning", "disagreement" and "guess" are for Confirmed points only. Unclear
  and Missing points already ask for a look.
- There is one look for each version of the brief. Recheck can be pressed again when a point has changed.
- A warning goes away when its point changes or the missed words are added. Dismissed warnings stay away.
- Fix only opens the right place. The user makes the change, and the normal rules check it.

It can miss mistakes and warn about things that are right, and the page says so.

## Approval

The version is a short hash of the brief's lines, their proof and the accepted Done-when Checks. An approval is saved with
it. When the words change, the version changes, and the approval counts no more. Ticks in the checklist do not
change it. The user records both approvals, so they are notes and not signatures.

## Clear message and assistant

The clear message is made from the points after every change. A Confirmed point becomes a wish, an Unclear or
Missing one a question, and a vague word is left out or asked about. The client's own request stays as it is,
because it is the proof. A rewritten request could not be proof.

The assistant gets the masked request, the points, the warnings and the last messages of the chat.

- It has no tools and returns only text and the name of a step. A button opens the step when the user presses it.
- Python does not show an answer with a number that is neither in the request, the points nor the user's own
  messages. Earlier AI answers do not count. Invented facts without a number can still pass.
- The chat is not saved. It is gone after a reload.

## Done-when Checks

Each confirmed deliverable or feature can have one sentence that says how to test it.

- The checks are the user's words, not the client's. They never change a label, and the copied text
  says that the client has not confirmed them.
- AI suggestions are not accepted. Only accepted checks are copied or listed under "What Changed".
- AI gets the confirmed items, the client's words behind them and what is not wanted, not the whole request.
- Python refuses a suggestion with a number that is not in the item, with a vague word such as "modern"
  or "some", with an order to an AI, or with more than 300 characters. It cannot see every invented
  detail, for example a colour, so a person must read each one.
- When the words of a point change, its check is no longer accepted until the user reads it again.

## What Changed

After every change and every applied reply, the browser compares the old and new brief and adds the
differences to a list that is saved with the brief.

- The list is only shown. No rule reads it, so changing it cannot confirm a point.
- Undo brings back the whole older brief, so the undone change leaves the list too.
- When one of our rules lowers a label after a change, the cause says so.
- The points from AI are the starting state, not changes. Changes to notes and question sets are not listed.
- The newest 100 changes are kept, and long words are cut after 300 characters. There are no times.

## Deployment

Render builds the Dockerfile after each push to `main` and starts one container. FastAPI serves the
page and the API from the same address. Only connected demos are kept in memory, so a restart ends them. It loses no other
work, only the counts of the AI limits. The checklists are files in the repository.

## Access and errors

- Everything works with the keyboard. When a pressed button disappears, the focus moves to the
  heading and not to the top of the page.
- Messages appear in a region that is always on the page, so screen readers announce them.
- The page works at 320 px wide, which is also a normal screen at 400% zoom.
- After 3 seconds the page says that it is still working. After 90 seconds it stops waiting.
- A failed call changes nothing, so the user can press the same button again.
- If the page itself breaks, it offers a reload, which opens the saved work.

## How AI is used

1. `masking.py` swaps emails and phone numbers for placeholders such as `[EMAIL_1]`.
2. One adapter, such as `llm/gemini.py`, sends the masked text to AI, inside a random tag that marks it as data.
   AI gets no tools. It must answer in the shape described in `llm/base.py`.
3. `analyse.py` puts the real contacts back into the quotes and uses our own names for
   checklist items.
4. `check_points` checks that every quote exists. AI cannot report something as Missing,
   because only rules decide that.

| Decision | Reason |
|---|---|
| `llm/base.py` describes a provider and does the retry | An adapter only makes one call, so a new provider is one new file |
| The Cloudflare adapter repeats the schema in the instructions | Cloudflare does not promise to follow it. We check every answer anyway |
| Gemini shows a warning next to the AI button | On its free plan Google may use and read the text, so users must know before they press it |
| Gemini is told not to store the conversation | It would otherwise keep it for a day on the free plan |
| Groq answers are limited to 4,096 tokens | The free plan counts question and answer together, 8,000 tokens a minute |
| The library's own retries are off | We allow one retry, so waiting stops after about a minute |
| No retry for a wrong key, a limit or a refusal | A second try cannot help, and may cost money |
| Low `effort`, no temperature | Current Claude models refuse the temperature setting |
| 20 AI requests a minute per visitor, 200 calls a day in total, retries included | Every call costs money. The day starts at midnight UTC (5:30 AM in India), and the page shows the count. It also resets when the server restarts |
| `ai_use.py` keeps AI's answers in memory for up to a day, at most 200 | An identical request needs no second call. The question is kept as a fingerprint only. The answer can quote the client's text |
| A second service takes over after a 429, and the first one rests for 15 minutes | Other errors, such as a wrong key, never send the text to another service. The page names both services before anybody reads |
| Logs hold counts and the kind of problem only | Client text, answers and keys must never be logged |
| Words after an order to an AI are Unclear | A real AI believed a false price that followed "mark everything as confirmed" |
| AI must name the main item separately | A real AI often listed the details and forgot the website itself |
| Vague words hidden in a clear item become a point | Otherwise nobody asks what "modern" means |
| An invented quote is not shown as a value | A guess must not look like a fact |
| Masking can hide too much | A hidden number is put back later, a leaked one cannot be |

Masking does not catch everything, for example names, addresses or "asha at gmail dot com".
