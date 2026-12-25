# BauGuardAI

AI review of construction tenders, quotes and contracts for Austrian builders. The interface is in German and uses the name RiskBau.

React and Vite in the browser, Express on the server, Gemini for analysis, Firebase for sign-in and daily limits.

```bash
npm ci
npm run dev        # http://localhost:3000, a local demo with AI closed
```

Copy `.env.example` to `.env` to configure sign-in and AI.

| Command | What it does |
| --- | --- |
| `npm run lint` | Type check |
| `npm test` | All unit and server tests |
| `npm run test:e2e` | Browser tests of the demo |
| `npm run test:account` | Sign-in, limits and account deletion on the production build, with Firebase emulators (needs Java 21 or newer) |
| `GEMINI_API_KEY=... npm run check:ai` | Sends a sample tender to the real Gemini |
| `npm run build && NODE_ENV=production npm start` | Production build and server |

To launch it, run one command in Google Cloud Shell: see [docs/GO-LIVE.md](docs/GO-LIVE.md).
