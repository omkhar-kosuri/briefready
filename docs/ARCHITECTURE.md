# Architecture

This describes what exists now. It grows with each phase.

```mermaid
flowchart LR
  Browser[React page in the browser] -- /api --> API[FastAPI]
  Browser -- page files --> API
  API --> Dist[Built React files]
```

| File | Job |
|---|---|
| `backend/app/config.py` | Reads settings from environment variables |
| `backend/app/main.py` | API routes, security headers, serves the built page |
| `frontend/src/App.tsx` | The page |
| `frontend/src/components/` | Small pieces of the page |
| `frontend/src/lib/api.ts` | Calls to the server |
| `frontend/src/styles/tokens.css` | Every colour and size, named once |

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
