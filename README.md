# ITSM

Enterprise IT service management application. Incident Management, Major Incident Management, and Change Management share one React UI, one NestJS API, and one PostgreSQL database. Problem records are a short list used to link changes and corrective actions.

## Stack

- Frontend: React 19, TypeScript, Vite, Material UI, React Router, TanStack Query, TanStack Table, React Hook Form, Zod, Axios
- Backend: NestJS 12, REST, Swagger, class-validator
- Database: PostgreSQL 16, Prisma 7
- Tests: Jest, React Testing Library, Playwright

## Local development

Requirements: Node.js 24 and PostgreSQL 16.

```bash
cp .env.example .env
createdb itsm
createdb itsm_test
psql -d postgres -c "CREATE ROLE itsm LOGIN PASSWORD 'itsm_dev_only' CREATEDB"
npm install
npm run db:generate
npm run db:migrate:deploy
npm run db:seed
npm run dev:backend
npm run dev:frontend
```

Open http://localhost:5173. API docs are at http://localhost:3000/api/docs. The Vite dev server proxies `/api` to the API.

Development accounts use the password `ChangeMe!Dev1`. These accounts are for local development only. The API refuses to start in production when `JWT_SECRET` still contains `dev-only`, and the seed script refuses to run when `NODE_ENV=production`.

| Email | Role |
| --- | --- |
| admin@itsm.local | ITSM Administrator |
| morgan.hale@itsm.local | Incident Manager |
| noah.kim@itsm.local | Support Agent, Service Desk |
| samir.patel@itsm.local | Support Agent, Network |
| priya.shah@itsm.local | Support Agent, Application Support |
| luis.ortega@itsm.local | Support Agent, Service Desk |
| elena.rossi@itsm.local | Support Agent, Network and Infrastructure |
| jordan.blake@itsm.local | Requester |
| casey.nguyen@itsm.local | Requester |
| avery.brooks@itsm.local | Requester |
| jamie.cole@itsm.local | Read only |
| morgan.chen@itsm.local | Change Manager |
| riley.nguyen@itsm.local | Change Requester |
| jordan.patel@itsm.local | Change Owner |
| sam.okoye@itsm.local | Technical Approver |
| casey.brooks@itsm.local | Business Approver |
| quinn.adler@itsm.local | CAB Member |
| alex.rivera@itsm.local | Implementation Lead |
| taylor.singh@itsm.local | Change Auditor |
| harper.diaz@itsm.local | Major Incident Manager |
| rowan.ellis@itsm.local | Incident Commander |
| skyler.cho@itsm.local | PIR Reviewer |
| parker.nash@itsm.local | Communications Coordinator |

The seed resets every local user's password to `ChangeMe!Dev1`. It refuses to run when `NODE_ENV=production` or when the database name is not `itsm` or `itsm_test`.

Nest is built with `tsc`. `@nestjs/cli` is not installed because its peer range wants TypeScript 6, and this repo pins TypeScript 5.9.3. Prisma 7 reads `database/prisma.config.ts`. The generated client is written to `backend/src/generated/prisma` and is not committed. Jest 30 on Node 24.2 cannot `require` Nest's ESM files directly, so backend tests transform `@nestjs` packages to CommonJS with `backend/test/esm-to-cjs.cjs`.

## Tests

```bash
npm run test:backend
npm run test:frontend
npm run test:e2e
```

Backend integration tests use the `itsm_test` database, migrate it, and reseed it. They do not write to the `itsm` development database. Playwright reuses the dev servers when they are already running. Install the browser once with `npm run install:browsers -w @itsm/e2e`, then run `npm run test:e2e`. The change lifecycle spec is `e2e/tests/change-lifecycle.spec.ts`. If Playwright's Chromium download is blocked, and Google Chrome is installed, run `PW_CHANNEL=chrome npm test -w @itsm/e2e -- tests/change-lifecycle.spec.ts`.

## Docker Compose

```bash
docker compose up --build
```

The UI is published on http://localhost:8080. Compose starts PostgreSQL, applies migrations, and seeds the development database because `SEED_ON_START=true` and `NODE_ENV=development`. Replace `JWT_SECRET` before any shared or production deployment, set `NODE_ENV=production`, and leave seeding off.

This workspace does not include the Docker CLI, so the compose file is provided for local use and was not executed here.

## Cloudflare

```bash
npx wrangler secret put DATABASE_URL
npx wrangler secret put JWT_SECRET
npm run deploy:cloudflare
```

The UI is published at `https://sp-itsm.<account-subdomain>.workers.dev`. Wrangler prints that exact URL when the deploy finishes. The browser calls `/api` on the same host. `DATABASE_URL` is a PostgreSQL server outside Cloudflare. `JWT_SECRET` must be at least 16 characters and must not contain `dev-only`.

## Production build

```bash
npm run build
npm run db:migrate:deploy
NODE_ENV=production npm run start -w @itsm/backend
npm run preview -w @itsm/frontend
```

Set a unique `JWT_SECRET` of at least 16 characters. Do not commit `.env`.

## Scope of this release

Incident list, create, edit, detail, assignment, priority matrix, status transitions, work notes, additional comments, attachments, audit history, dashboard metrics, and role checks are implemented against the API. Ticket numbers are generated in the database.

Change Management covers the list, dashboard, reports, calendar, create/edit, detail, submit, assessment, approvals, CAB meetings, schedule, implementation tasks, test cases, notes, attachments, PIR, and approval policies. Incident details can open a new change already linked to that incident. Problem records list the changes linked to them. Closing a change does not close the incident.

Problem records can be listed and opened by id, including their related changes. There is no problem workflow. Major Incident Management navigation opens a coming-soon page.

Architecture notes are in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). The change module is described in [docs/CHANGE-MANAGEMENT.md](docs/CHANGE-MANAGEMENT.md).
