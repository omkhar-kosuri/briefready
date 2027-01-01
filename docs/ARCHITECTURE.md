# Architecture

This describes what exists now. It grows with each phase.

```mermaid
flowchart LR
  Browser[React page in the browser] -- /api --> API[FastAPI]
  Browser -- page files --> API
  API --> Dist[Built React files]
  API --> Rules[Rules and checklists]
```

| File | Job |
|---|---|
| `backend/app/config.py` | Reads settings from environment variables |
| `backend/app/main.py` | API routes, security headers, serves the built page |
| `backend/app/models.py` | The shapes of all data |
| `backend/app/checklist.py`, `backend/catalog/` | Checklists and questions per project type |
| `backend/app/verify.py` | Checks that the proof of every point is real |
| `backend/app/questions.py` | Chooses the next question |
| `backend/app/replies.py` | Reads Reply Codes |
| `backend/app/brief.py` | Builds the brief from confirmed points |
| `frontend/src/App.tsx` | Holds the project and shows the current step |
| `frontend/src/components/` | Small pieces of the page |
| `frontend/src/lib/api.ts` | Calls to the server |
| `frontend/src/styles/tokens.css` | Every colour and size, named once |

## How data moves

The browser holds the whole project. Each call sends it to the server, which checks it and
returns a new copy. The server keeps nothing. Every route runs `check_points` first, so a
point without real proof cannot be Confirmed, even if the browser sends it that way.

A reply is worked out on a copy. The browser shows the change and only replaces its project
when the user presses Apply.

## Decisions

| Decision | Reason |
|---|---|
| FastAPI serves the React files | One address to deploy, and no cross-site (CORS) setup |
| No database or accounts | Client text stays in the user's browser |
| `create_app(settings, dist)` | Tests can pass fake settings and folders |
| Strict Content-Security-Policy | The browser refuses scripts from anywhere but our site |
| Access logs off | Less is recorded about the people using the site |
| Plain CSS with tokens | Nothing extra to learn, and colours stay consistent |
| Vitest 4, not 5 | Vitest 5 needs Node 22, and the team's computer has Node 20 |
| The server sends back the whole project | One simple pattern for every button, and easy undo later |
| Quote positions counted by Python | JavaScript counts emoji differently, so `text.ts` converts |
| Only some checklist items are required | The rest appear under "Also worth asking", so a small project is not flooded |
| New points start as Unclear | Confirmed must be a deliberate choice |

## Plan for phase 3: the Claude adapter

Based on Anthropic's documentation, checked on 2027-01-01. To be checked again when we build it.

- `llm/base.py` describes one function, `extract(masked_text)`. `llm/claude.py` implements it
  with the official `anthropic` Python library. Nothing else in the app knows about Claude.
- The library's structured outputs make the answer follow our Pydantic schema. We still
  validate it, because an answer can be cut off, refused or fail the schema.
- **Low temperature is not possible.** Current Claude models reject that setting. We will use
  a low `effort` level and rely on our rules, not on the model, for repeatable labels.
- 30-second timeout. The library normally retries by itself, so we turn that off and allow
  one retry of our own. Otherwise the user could wait much longer than we say.
- The request goes inside delimiters as data, and the model gets no tools.
- `LLM_MODEL` chooses the model. Claude Opus 5.6 ($4 in, $20 out per million tokens) needs
  30-day data retention at Anthropic, which we must tell users. Claude Haiku 5.5 is much
  cheaper ($0.10 in, $0.50 out). The evaluation in phase 7 can compare them.
