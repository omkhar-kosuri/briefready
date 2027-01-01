# Disclosures

## AI tools used to make this project

| Tool | Used for |
|---|---|
| Claude, GPT, DeepSeek | Planning |
| Claude | The Round 1 slides and concept picture |
| Claude Code (Claude Opus 5.6) | Generated the code, tests, evaluation requests and first drafts of these documents |

## AI used inside the app

An AI model reads the request in these situations:

- It finds points when the user presses **Analyse with BriefGuard**.
- It checks the brief for mistakes when the user presses **Check with AI** or **Recheck** in the BriefGuard panel.
- It suggests checks when the user presses **Suggest checks with AI**.

- It answers in the assistant's chat when the user sends a message. It then gets the chat, the request and the points.

AI never runs without a button press. Our server keeps AI's answers, which can quote the client's text, in its memory for
up to a day, so that an identical request needs no second call. Emails and phone numbers we recognise are hidden in them.
They are gone after a restart. The log holds only counts and the kind of a problem, never the text.

While the user types, the page sends the text to our own server, where rules look for vague words. The text is not stored
there, and no AI reads it at that moment.

The red underlines while typing, the rule checks in BriefGuard, the clear message and the quick answers in the chat use no AI. AI is on at the live site since 2027-01-01. We use Cloudflare
Workers AI with `@cf/openai/gpt-oss-120b`.

**Second service.** The settings can hold a second service. It reads the text only when the first one answers that its
limit is reached (429). The app names both services before the user presses the button, and afterwards the one that read
the text. On 2027-01-01 no second service is set up. When the team adds one, it must be named here.

The app supports these four services.

- **Cloudflare Workers AI**, with the open model `gpt-oss-120b` by OpenAI. Cloudflare says it does not
  keep the text or train AI with it, apart from security and legal exceptions.
- **Groq**, with the open model `openai/gpt-oss-120b` by OpenAI. By default Groq does not keep the
  text, except to fix faults or investigate abuse.
- **Google Gemini**. On the free plan, Google uses the text to improve its products and people may
  read it. We ask it not to store the conversation, but that does not change this. The app warns users.
- **Claude** by Anthropic. Claude Opus 5.6 requires Anthropic to keep data for 30 days.

For the BriefGuard check the service also receives the points and the client replies behind them.

The service receives the request with recognised emails and phone numbers hidden. Names and
addresses are not hidden.

## Hosting

Render, free plan. It runs the server and receives the text people paste while using the site. Render
sends its traffic through Cloudflare. GitHub holds the code. The page loads nothing from other sites
and sets no cookies. It keeps the brief in the browser's `localStorage`. The connected demo is different: it
keeps its projects in the server's memory for up to a day after the last use, and its codes in the browser.

## Libraries

Versions and licences were compared with the installed packages on 2027-01-01.

| Library | Version | Licence | Used for |
|---|---|---|---|
| FastAPI | 0.170.9 | MIT | API |
| Pydantic | 2.14.4 | MIT | Checking data |
| anthropic | 2.25.0 | Apache-2.0 | Calling Claude |
| groq | 1.7.0 | Apache-2.0 | Calling Groq |
| google-genai | 3.12.0 | Apache-2.0 | Calling Google Gemini |
| Uvicorn | 0.58.0 | BSD-3-Clause | Running the server |
| Figtree (@fontsource-variable/figtree) | 6.0.1 | OFL-1.1 | The font, served from our own site |
| React, React DOM | 19.3.1 | MIT | Interface |
| Vite | 8.4.6 | MIT | Building the interface |
| @vitejs/plugin-react | 6.4.0 | MIT | React support in Vite |
| TypeScript | 7.1.2 | Apache-2.0 | Type checking |
| pytest | 9.2.0 | MIT | Python tests |
| httpx2 | 2.18.4 | BSD-3-Clause AND MIT | Calling Cloudflare, and needed by FastAPI's test client |
| python-dotenv | 1.2.5 | BSD-3-Clause | Reading `.env` in development |
| Vitest | 4.1.12 | MIT | Interface tests |
| jsdom | 29.1.1 | MIT | A pretend browser for Vitest |
| Testing Library (react, jest-dom) | 16.3.3, 6.10.0 | MIT | Interface tests |
| Playwright | 1.66.1 | Apache-2.0 | Real browser tests |
| @axe-core/playwright | 4.13.0 | MPL-2.0 | Automatic accessibility checks |

## Templates and design

No code template was used.

The first page follows a picture that a team member supplied. The two drawings (freelancer and client) were
cut out of that picture, and Claude Code changed their purple to our green. **The team must still add here
who or which tool made the picture, and under which licence.**
 The questions and options in `backend/catalog/`, the logo and the icons were drafted by
Claude Code from the team's plan and still need the team's review.
The layout takes ideas from our own design PDF, which
credits "WayGo" by Phenomenon Labs for Phenomenon Studio (Dribbble) as a visual reference.
