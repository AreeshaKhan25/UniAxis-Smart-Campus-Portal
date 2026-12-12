# Contributing

Thanks for taking an interest in UniAxis. This guide covers how to get the
project running and what a good change looks like.

## Getting set up

You need **Node.js 20 or newer** and a **Supabase PostgreSQL** project.

```bash
git clone https://github.com/AreeshaKhan25/UniAxis-Smart-Campus-Portal.git
cd UniAxis-Smart-Campus-Portal
cp .env.example backend/.env     # then fill in DATABASE_URL and JWT_SECRET
npm run install:all
npm run seed                     # idempotent, safe to re-run
npm run dev                      # backend :5000, frontend :5173
```

Use the **Transaction Pooler on port 6543**, not the direct connection — most
hosts have no IPv6 egress.

## Before you open a pull request

Run what CI runs, plus the suites CI cannot:

```bash
npm run build --prefix frontend   # must succeed
npm run verify:challans           # expect 22/22
npm run verify:cgpa               # expect 200/200
npm run smoke                     # expect pass
npm run loadtest                  # expect zero overbooking
```

CI runs the build and a backend syntax check on Node 20 and 22. The four
suites above need a live database, so they are your responsibility locally.

## What a good change looks like

- **One concern per pull request.** A license change and a routing fix belong
  in separate PRs.
- **Explain the why.** The commit body and PR description should say what was
  wrong, not just what you changed.
- **Do not weaken the invariants.** The no-overbooking guarantee rests on the
  atomic conditional `UPDATE`, the `no_overbooking` CHECK constraint, the
  `uniq_active_reg` partial unique index and per-student row locks. If you
  touch `routes/registrations.js`, run `npm run loadtest` and include the
  result in the PR.
- **Never widen a SQL projection carelessly.** Password hashes and exam
  `correctIndex` answer keys must not reach a response body.
- **Keep secrets out.** `backend/.env` is git-ignored. Never commit a real
  `DATABASE_URL` or `JWT_SECRET`.

## Commit messages

Conventional Commits:

```
<type>: <summary in the imperative>

<why the change was needed, wrapped at 72 columns>
```

Types in use: `feat`, `fix`, `docs`, `ci`, `chore`, `refactor`, `test`.

## Project layout

| Path | Holds |
|---|---|
| `backend/src/routes/` | One Express router per domain |
| `backend/src/lib/` | Pure logic — grading, clash detection, eligibility, codes |
| `backend/src/middleware/` | auth, requireRole, rateLimit, errorHandler |
| `backend/scripts/` | Seeding and the verification suites |
| `backend/sql/`, `backend/supabase_seed.sql` | Generated seed SQL |
| `frontend/src/pages/` | Route components, grouped by role |
| `frontend/src/context/` | Auth, theme and toast providers |

Business logic belongs in `backend/src/lib/` where it can be reasoned about
without a running server — that is why grading and clash detection live there
rather than inside route handlers.

## Reporting bugs

Open an issue using the bug report template. For anything security-related,
follow [SECURITY.md](SECURITY.md) instead — do not open a public issue.
