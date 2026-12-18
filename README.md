# Kudos System

Internal peer appreciation & public dashboard feed web application with administrator content moderation.

## Tech Stack
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS
- **Backend:** Node.js, Express, TypeScript, Zod, Prisma
- **Database:** SQLite (local development) / PostgreSQL-compatible schema (production)
- **Testing:** Vitest, Supertest, React Testing Library

## Prerequisites
- Node.js 20+ (verified on Node.js v26.13.1) and npm 10+
- *(Windows PowerShell note: if script execution policy blocks `npm`, use `npm.cmd` instead.)*

## Local Setup & Execution

1. **Configure environment variables**
   Copy `server/.env.example` to `server/.env` (already initialized for local development):
   ```bash
   cp server/.env.example server/.env
   ```
   Key variables in `server/.env`:
   - `NODE_ENV=development`
   - `PORT=4000`
   - `DATABASE_URL="file:./dev.db"`
   - `SESSION_SECRET="dev-only-secret-change-in-production-32chars"`
   - `AUTH_MODE=dev` (strictly forbidden when `NODE_ENV=production`)
   - `CLIENT_ORIGIN="http://localhost:5173"`

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Generate Prisma client & run database migrations**
   ```bash
   npm run db:generate
   npm run db:migrate
   ```

4. **Seed sample colleagues and kudos**
   ```bash
   npm run db:seed
   ```
   Seeds 6 users (`4` active `USER` accounts, `1` active `ADMIN` account — Morgan Patel, and `1` inactive `USER` account) plus sample visible and moderated kudos.

5. **Start the application locally**
   ```bash
   npm run dev
   ```
   - **Frontend (Vite):** http://localhost:5173
   - **Backend API (Express):** http://localhost:4000 (proxied under `/api` by Vite)

## Verification Commands
- **Run all tests (server + client):**
  ```bash
  npm test
  ```
- **Typecheck both workspaces:**
  ```bash
  npm run typecheck
  ```
- **Build for production:**
  ```bash
  npm run build
  ```

## Security & Sensitive Files
Do **not** commit or publicly upload:
- `server/.env` (or any `.env` / `.env.local` files containing `SESSION_SECRET` or database credentials)
- `server/prisma/dev.db` (or any `*.db`, `*.db-journal`, `*.sqlite` files)
- `node_modules/`, `dist/`, `coverage/`

All of these are excluded in `.gitignore`. In production (`NODE_ENV=production`), `AUTH_MODE="dev"` is rejected on server startup, dev auth endpoints return `404`/`403`, and dev login UI is stripped from the production frontend bundle.
