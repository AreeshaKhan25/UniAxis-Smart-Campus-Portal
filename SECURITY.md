# Security Policy

## Supported versions

This project is a CITE 2026 competition submission. Security fixes are applied
to the `main` branch only.

| Version | Supported |
|---|---|
| `main` | ✅ |
| Tagged submission builds | ❌ |

## Reporting a vulnerability

**Please do not open a public issue for a security vulnerability.**

Use GitHub's private vulnerability reporting instead:

1. Go to the [Security tab](https://github.com/AreeshaKhan25/UniAxis-Smart-Campus-Portal/security)
2. Select **Report a vulnerability**
3. Describe the issue, the affected endpoint or file, and the steps to reproduce

You can expect an acknowledgement within a few days. Please give a reasonable
window for a fix before disclosing publicly.

## Scope

In scope:

- Authentication and session handling (`backend/src/middleware/auth.js`, `routes/auth.js`)
- Role enforcement and privilege escalation (`backend/src/middleware/requireRole.js`)
- Seat-allocation races and overbooking (`backend/src/routes/registrations.js`)
- Fee challan verification and code forgery (`backend/src/routes/fees.js`, `lib/codes.js`)
- Exam answer-key exposure or timer manipulation (`backend/src/routes/exams.js`, `lib/examLogic.js`)
- SQL injection, data leakage through over-broad projections

Out of scope:

- The simulated payment step — it is intentionally not a real gateway
- Rate limits being bypassable across restarts, a documented single-instance
  limitation (see the README)
- Findings that require an already-compromised `JWT_SECRET` or `DATABASE_URL`

## Security posture

The deployed application applies the following controls. Reports that defeat
any of them are of particular interest.

| Control | Where |
|---|---|
| Password hashing with bcrypt | `routes/auth.js` |
| Stateless JWT sessions with role claims | `middleware/auth.js` |
| Per-route role guards | `middleware/requireRole.js` |
| Rate limiting on login, registration and public verification | `middleware/rateLimit.js` |
| Security headers via `helmet` | `src/index.js` |
| 200 kb request body cap | `src/index.js` |
| Row Level Security enabled on every table, no public policies | `src/schema.sql` |
| Lean SQL projections — password hashes and `correctIndex` answer keys are never selected | `routes/*.js` |
| CSPRNG verification codes via `crypto.randomInt` | `lib/codes.js` |

## Secrets

`DATABASE_URL` and `JWT_SECRET` are supplied through the environment and are
never committed. `backend/.env` is git-ignored; `.env.example` holds
placeholders only. The server refuses to start without `JWT_SECRET`.
