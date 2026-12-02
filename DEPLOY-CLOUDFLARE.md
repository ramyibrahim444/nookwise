# Deploy Nookwise to Cloudflare (with the AI assistant)

This package works both as a **Cloudflare Worker** (what the dashboard now
creates by default from "Import a repository") and as a **Pages** project.
The AI is already declared in `wrangler.jsonc` (`"ai": { "binding": "AI" }`),
so as a Worker you don't add the binding by hand.

## If you see "Bindings cannot be added to a Worker that only has static assets"
Your Worker was deployed from an older package without `wrangler.jsonc`, so
Cloudflare treated it as a static website only. Upload this new version:
1. In your GitHub repository, upload the new files (at least `wrangler.jsonc`,
   the `worker/` folder and `package.json`), replacing the old ones → Commit.
2. Cloudflare → Workers & Pages → **nookwise** → Settings → **Builds**:
   - Build command: `npm run build`
   - Deploy command: `npx wrangler deploy`
   - Variable `NODE_VERSION` = `22` (under Build variables)
3. The commit triggers a new build. When it finishes, Settings → Bindings shows
   **AI (Workers AI)**. Then check the AI (section "Check that the AI is working").
From your computer instead: `npm install`, then `npm run deploy` (runs
`wrangler login` the first time).
`"name"` in `wrangler.jsonc` must match your Worker's name (default `nookwise`).

---
# Alternative: Pages project

You need: a free Cloudflare account, and either a GitHub account (Path A) or
Node.js 20.19+ on your computer (Path B). Do not use the dashboard's
drag-and-drop "Upload assets" option: it skips the `functions/` folder, so the
AI assistant would be missing.

## Path A: GitHub (easiest to update later)
1. Create a new GitHub repository and upload the contents of this
   `nookwise-site` folder (README.md, package.json, src/, functions/ … at the
   repository root). You can skip `dist/`, because Cloudflare builds it.
2. Cloudflare dashboard → **Workers & Pages** → **Create** → **Pages** →
   **Connect to Git** → choose the repository.
3. Build settings:
   - Framework preset: **None** (or Vite)
   - Build command: `npm run build`
   - Build output directory: `dist`
   - Environment variable: `NODE_VERSION` = `22`
4. **Save and Deploy**. Wait for the first build to finish.

## Path B: from your computer (Wrangler CLI)
    cd nookwise-site
    npm install
    npm run build
    npx wrangler login
    npx wrangler pages deploy dist --project-name nookwise
Run the deploy command from the `nookwise-site` folder so `functions/` is included.

## Turn on the AI (Workers AI, free daily allowance, no API key)
1. Workers & Pages → your **nookwise** project → **Settings**.
2. Choose **Production** → **Bindings** → **Add** → **Workers AI**.
3. Variable name: `AI` (exactly, in capitals) → **Save**.
4. Repeat for **Preview** if you use preview deployments.
5. **Redeploy**: Deployments → latest → **Retry deployment** (Path A), or run the
   deploy command again (Path B). Bindings only apply to new deployments.

## Check that the AI is working
1. Open `https://<your-project>.pages.dev/api/assistant`
   - Expected: `{"ok":true,"provider":"workers-ai","models":[...]}`
   - `{"ok":false,...}` with status 503 means the `AI` binding isn't there yet
     (check the variable name, then redeploy).
2. Open `https://<your-project>.pages.dev/api/assistant?test=1`
   - Expected: `"ok":true`, the model used, and a short English/Arabic greeting
     in `sample.reply`. This is a real AI call.
3. On the site: Studio → Concept → type "make it calmer" in the Design guide.
   The badge above the chat should read **AI assistant** (Arabic:
   مساعد بالذكاء الاصطناعي) and the colours may change. If it reads
   **Rule-based suggestions**, the site couldn't reach the AI; repeat step 2.

## Troubleshooting
| What you see | What to do |
|---|---|
| `/api/assistant` returns the website page or 404 | Functions weren't deployed. Use Path A or B (not drag-and-drop) and deploy from the folder that contains `functions/`. |
| `ok:false`, status 503, "no provider" hint | Add the Workers AI binding named `AI`, then redeploy. |
| `?test=1` returns `ok:false` with an error mentioning 5028, 410 or "model" | Cloudflare retired the model. Settings → Variables and Secrets → add `AI_MODEL` with a current text model from the Workers AI model catalog (for example `@cf/google/gemma-4-26b-a4b-it`), then redeploy. |
| Error mentioning limits or 429 | The free daily allowance is used up. It resets daily, or add a Groq/Gemini key as a backup (below). |
| Build fails on Node version | Set `NODE_VERSION` = `22` in the project's environment variables. |

## Optional backup providers
Settings → Variables and Secrets → Add → tick **Encrypt**:
- `GEMINI_API_KEY` (free key from Google AI Studio). Optional `GEMINI_MODEL`, default `gemini-flash-latest`.
- `GROQ_API_KEY` (free key from console.groq.com). Optional `GROQ_MODEL`, default `llama-3.1-8b-instant`.
These are used only when there is no `AI` binding. Remove the binding to switch.

## Optional: accounts and admin (Supabase)
Follow "Accounts and admin" in README.md, then add `VITE_SUPABASE_URL` and
`VITE_SUPABASE_ANON_KEY` under Settings → Variables and Secrets (as plain
variables, needed at build time) and redeploy. For Path B, put them in a `.env`
file next to package.json before `npm run build`.
