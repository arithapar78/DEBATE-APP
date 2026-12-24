# Architecture

Like a well-packed debate tub: everything travels with you, and only two things need a phone line (the AI judge and the wiki).

```
Browser (React + TypeScript SPA on GitHub Pages)
 ├─ IndexedDB (Dexie)    cards, cases/blocks, versions, flows, practice + audio, tournaments, judges
 ├─ localStorage         settings, API key, AI usage meter
 ├─ api.anthropic.com    direct, with your own key
 └─ api.opencaselist.com direct (cookie) or through your own relay
```

## Decisions (and where they differ from the original brief)
| Decision | Why | Given up |
|---|---|---|
| Vite static SPA, not Next.js | GitHub Pages serves only static files | Server routes, SSR |
| IndexedDB, not Postgres/Supabase | Owner chose local-only for personal use | Accounts, sync, teams, row-level security |
| Keyword index (MiniSearch) + Claude query expansion and reranking, not pgvector | No server or embedding provider | True vector recall on very large libraries |
| Bring-your-own key in the browser | No backend to hide a key | Key is readable by anyone using that browser profile |
| Plain CSS tokens, not Tailwind/shadcn | Small, single stylesheet | Component library |
| Dexie live queries, no TanStack Query/Zustand | Data is local | — |
| No Yjs | Single user | Live co-editing |

## Layout
- `src/lib/` pure logic: `ai`, `judging`, `opencaselist` (adapter), `search`, `cards`, `files`, `flow`, `breaks`, `bracket`, `timer`
- `src/pages/` one file per screen; `src/components/` editor, clocks, recorder, verdict
- `extension/` Manifest V3 card cutter; `relay/` optional wiki relay
- `tests/unit`, `tests/e2e`

## AI layer (`src/lib/ai.ts`)
One function: streaming, structured outputs, SDK retries, error mapping, usage and cost meter, daily cap, and a standing rule that `<document>` content is untrusted data. Feedback quotes that do not appear verbatim in your transcript are removed.

## Adding sync later
All writes go through `src/db.ts`, so a Supabase adapter can mirror those tables. Subscription limits would sit beside the daily cap in `ai.ts`.
