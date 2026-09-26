# AI Service Assistant frontend

Next.js, TypeScript, Tailwind CSS, and shadcn/ui frontend for the AI Service Assistant. Phase 1 confirms the local app starts; page layouts and API integration follow in Phase 2.

## Prerequisites

- Node.js 24 and npm
- Git

## Start locally (Command Prompt)

```cmd
cd /d "C:\Users\purv.patel\Desktop\ai_frontend"
npm ci
copy .env.example .env.local
npm run dev
```

Skip `copy` if `.env.local` already exists. Open `http://localhost:3000` and stop with `Ctrl+C`.

`NEXT_PUBLIC_*` values are visible in the browser. Never put database passwords, ticket API keys, or LLM provider secrets there.

## Repository rules

- Open pull requests into `main`; require at least one review and passing checks before merge.
- Enable GitHub secret scanning and push protection in repository settings if available to the account.
- Review new dependencies, browser exposed configuration, authentication changes, and API calls.
- Keep `.env.local`, build output, and `node_modules` outside Git. Commit only placeholder values in `.env.example`.
- In GitHub repository Settings > Branches or Rules > Rulesets, protect `main` with pull requests and required reviews. Add required status checks when CI is introduced in Phase 2.
