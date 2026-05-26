# PharmaCommand Syria

AI-powered pharmaceutical market intelligence & strategy platform for the Syrian market.

---

## Quick Start (VS Code / Local Dev)

### 1. Install dependencies
```bash
npm install
```

### 2. Add your Anthropic API key
```bash
cp .env.example .env
```
Open `.env` and replace the placeholder with your real key:
```
ANTHROPIC_API_KEY=sk-ant-xxxxxxxxxxxxxxxxxxxxxxxx
```
Get a key at https://console.anthropic.com/

### 3. Run the dev server
```bash
npm run dev
```
Open http://localhost:5173 in your browser.

> The Vite dev server proxies all `/api/chat` calls to Anthropic server-side.
> Your API key is **never** sent to the browser.

---

## Deploy to Vercel

### Option A — Vercel CLI
```bash
npm install -g vercel
vercel
```

### Option B — GitHub + Vercel Dashboard
1. Push this repo to GitHub.
2. Import the repo at https://vercel.com/new
3. In **Settings → Environment Variables**, add:
   - `ANTHROPIC_API_KEY` = your key
4. Deploy.

The `api/chat.js` serverless function handles all AI requests in production.

---

## Project Structure

```
pharmacommand/
├── api/
│   └── chat.js          ← Vercel serverless function (prod API proxy)
├── src/
│   ├── App.jsx          ← Main app (all 9 modules)
│   └── main.jsx         ← React entry point
├── index.html
├── vite.config.js       ← Dev proxy to Anthropic (injects key server-side)
├── vercel.json          ← Vercel routing config
├── .env.example         ← Copy to .env and fill in your key
└── package.json
```

---

## How the API proxy works

| Environment | How it works |
|-------------|-------------|
| **Dev** (`npm run dev`) | Vite proxy forwards `/api/chat` to Anthropic, injecting the key from `.env` |
| **Production (Vercel)** | `api/chat.js` serverless function forwards the request with the key from Vercel env vars |

The browser never sees the API key in either case.

---

## GitHub Actions (auto-deploy)

Add these secrets in your GitHub repo → Settings → Secrets & Variables → Actions:

- `VERCEL_TOKEN` — from https://vercel.com/account/tokens
- `ORG_ID` — your Vercel org ID
- `PROJECT_ID` — your Vercel project ID
