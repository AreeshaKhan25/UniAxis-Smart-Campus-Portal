<div align="center">

# 🎓 UniAxis — Smart Campus Portal

### Course Registration, Fee Verification & Examination Portal

**Full-stack academic portal built for COMSATS University Islamabad — Abbottabad Campus** · *CITE 2026*

<br/>

[![Live Demo](https://img.shields.io/badge/🚀_Live_Demo-Open_App-6F3BBD?style=for-the-badge&logoColor=white)](https://uniaxis-smart-campus-portal.vercel.app)
[![Verify Challan](https://img.shields.io/badge/🔎_Public_Verifier-Try_It-5BA642?style=for-the-badge&logoColor=white)](https://uniaxis-smart-campus-portal.vercel.app/verify-challan)
[![API Health](https://img.shields.io/badge/💚_API_Health-/api/health-4A8C33?style=for-the-badge&logoColor=white)](https://uniaxis-smart-campus-portal.vercel.app/api/health)

<br/>

[![CI](https://github.com/AreeshaKhan25/UniAxis-Smart-Campus-Portal/actions/workflows/ci.yml/badge.svg)](https://github.com/AreeshaKhan25/UniAxis-Smart-Campus-Portal/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)

<br/>

![Node.js](https://img.shields.io/badge/Node.js_20-339933?style=flat-square&logo=node.js&logoColor=white)
![Express](https://img.shields.io/badge/Express_5-000000?style=flat-square&logo=express&logoColor=white)
![React](https://img.shields.io/badge/React_18-61DAFB?style=flat-square&logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite_6-646CFF?style=flat-square&logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3FCF8E?style=flat-square&logo=supabase&logoColor=white)
![Vercel](https://img.shields.io/badge/Frontend_on_Vercel-000000?style=flat-square&logo=vercel&logoColor=white)
![Render](https://img.shields.io/badge/API_on_Render-46E3B7?style=flat-square&logo=render&logoColor=black)
![JWT](https://img.shields.io/badge/JWT_Auth-000000?style=flat-square&logo=jsonwebtokens&logoColor=white)

<br/>

<img src="screenshots/00-landing-page.png" alt="UniAxis landing page" width="90%" />

</div>

---

## 📖 Table of Contents

| | | |
|---|---|---|
| [🌐 Live Demo](#-live-demo) | [✨ Highlights](#-highlights) | [🎨 UI & Design System](#-ui--design-system-refresh) |
| [🏗️ Architecture](#️-architecture) | [🖼️ Screenshots](#️-screenshot-gallery) | [⚡ Quick Start](#-quick-start) |
| [🔑 Demo Accounts](#-demo-accounts) | [🏁 Zero Overbooking](#-zero-overbooking--seat-fairness) | [🧯 Load Handling](#-registration-day-load-handling-all-7-techniques) |
| [🛡️ Fee Fraud Prevention](#️-fee-fraud-prevention) | [📊 Grading & CGPA](#-grading-scale--cgpa-formula) | [🔌 API Reference](#-api-reference) |
| [🧪 Verification Suites](#-verification-suites) | [📁 Project Structure](#-project-structure) | [⚠️ Known Limitations](#️-known-limitations--future-work) |

---

## 🌐 Live Demo

> **Instant UI on Vercel + Live API on Render.** The frontend loads immediately from Vercel's edge CDN while `/api/*` requests proxy transparently to the Render Node/PostgreSQL service (note: the very first API request after idle may take **20–40 seconds** while Render's free-tier API wakes up).

| Entry Point | URL | What to try |
|---|---|---|
| 🏠 **Landing page** | **[uniaxis-smart-campus-portal.vercel.app](https://uniaxis-smart-campus-portal.vercel.app)** | Campus homepage, academic services overview, bilingual (EN / اردو) help chat |
| 🔐 **Portal login** | [`/login`](https://uniaxis-smart-campus-portal.vercel.app/login) | Sign in with any [demo account](#-demo-accounts) below (Student or Staff & Admin) |
| 🔎 **Public challan verifier** | [`/verify-challan`](https://uniaxis-smart-campus-portal.vercel.app/verify-challan) | No login required — verify a fee challan receipt with its 8-character code |
| 💚 **API health probe** | [`/api/health`](https://uniaxis-smart-campus-portal.vercel.app/api/health) | Returns `{"ok":true}` |

### Try the fraud detector right now — no login needed

| Scenario | One-click live API call | Expected response |
|---|---|---|
| ✅ **Genuine paid challan** | [`/api/fees/verify/CH-2027S-00001?code=MGWTEUWL`](https://uniaxis-smart-campus-portal.vercel.app/api/fees/verify/CH-2027S-00001?code=MGWTEUWL) | `{"result":"GENUINE_PAID", ...}` |
| ❌ **Forged verification code** | [`/api/fees/verify/CH-2027S-00001?code=BADCODE1`](https://uniaxis-smart-campus-portal.vercel.app/api/fees/verify/CH-2027S-00001?code=BADCODE1) | `{"result":"INVALID_CODE", ...}` |

*The `verification_code` is **never** returned by the API — the endpoint only confirms or denies a code you already hold.*

---

## ✨ Highlights

<table>
<tr>
<td width="50%" valign="top">

### 🏁 Atomic Seat Allocation
**Zero overbooking under 50 simultaneous requests.** Seats are claimed with a single conditional `UPDATE … WHERE enrolled_count < total_seats`, backed by a row-level `CHECK` constraint and a partial unique index. No read-then-write race window exists.

</td>
<td width="50%" valign="top">

### 🛡️ Cryptographic Fee Verification
Every paid challan is stamped with an **8-character CSPRNG code** (`crypto.randomInt`). A rate-limited public endpoint distinguishes `GENUINE_PAID` from `INVALID_CODE`, `UNPAID`, `REJECTED` and `NOT_FOUND` — without ever leaking the code.

</td>
</tr>
<tr>
<td width="50%" valign="top">

### 📅 Clash-Free Date Sheets
The admin date sheet detects **room collisions** and **student collisions** across batches and **blocks publication** until every conflict is resolved.

</td>
<td width="50%" valign="top">

### ⏱️ Server-Timed Online Exams
MCQ assessments with a **server-authoritative countdown**, per-question autosave, a question navigator, and `auto_submitted` finalization — a client clock change cannot buy extra time.

</td>
</tr>
<tr>
<td width="50%" valign="top">

### 📊 Live Credit-Weighted CGPA
GPA and CGPA are computed **dynamically on read** across all published results, so an admin mark correction is reflected instantly. **Verified 200/200** against the organizer dataset.

</td>
<td width="50%" valign="top">

### 🔒 Defence-in-Depth Security
`helmet`, bcrypt password hashing, JWT role guards, endpoint-specific rate limiting, lean SQL projections (never password hashes or answer keys), and **Row Level Security with zero public policies** on every table.

</td>
</tr>
</table>

### Enforced business rules

| Rule | Error code | Behaviour |
|---|---|---|
| Unpaid fee blocks registration & exams | `FEE_UNPAID` | Student cannot register or enter an assessment |
| Fee defaulter flag | `FEE_DEFAULTER` | Hard block, independent of challan status |
| 18 credit-hour ceiling | `CREDIT_LIMIT` | Registration rejected if the course would exceed 18 cr |
| Semester registration window | `WINDOW_CLOSED` | Per-semester window toggled by the admin |
| Staggered slot enforcement | `SLOT_NOT_STARTED` | Opt-in admin toggle; each student has a seeded time slot |
| Course capacity reached | `COURSE_FULL` | Waitlist offered; auto-promotion on drop |
| Duplicate active registration | *unique index* | Blocked at the storage-engine level |

---

## 🏗️ Architecture

A **single-service** deployment: Express serves both the `/api/*` surface and the compiled React SPA, eliminating CORS, cross-origin cookies and a second cold start.

```mermaid
flowchart TB
    subgraph client["Browser"]
        SPA["React 18 SPA<br/>Vite, React Router v6, Tailwind 4<br/>Error Boundary, Toasts, Skeletons"]
    end

    subgraph svc["Render: single Node.js 20 web service"]
        MW["Middleware chain<br/>helmet, compression, 200kb JSON cap"]
        RL["Rate limiters<br/>login 10/min, register 20/min, verify 30/min"]
        AUTH["JWT auth + requireRole guard"]
        API["Express 5 API<br/>auth, fees, courses, registrations,<br/>exams, results, notifications, admin, teacher"]
        CACHE["5s in-memory course cache<br/>invalidated on register, drop or edit"]
        STATIC["Static SPA bundle from frontend/dist"]
    end

    subgraph data["Supabase PostgreSQL"]
        POOL["pg.Pool via Transaction Pooler port 6543, IPv4"]
        TX["Per-student row locks, atomic seat UPDATE<br/>no_overbooking CHECK, partial unique index<br/>FOR UPDATE SKIP LOCKED waitlist promotion"]
        RLS["RLS enabled, zero public policies"]
    end

    SPA -->|"fetch /api/*"| MW
    MW --> RL
    RL --> AUTH
    AUTH --> API
    API --> CACHE
    API --> POOL
    POOL --> TX
    TX --> RLS
    SPA -.->|"initial document"| STATIC
```

### Tech stack

| Layer | Technology | Why |
|---|---|---|
| **Runtime** | Node.js 20 (LTS) | Native `--watch`, stable `crypto.randomInt` |
| **API** | Express 5 | Native async error propagation |
| **Database** | Supabase PostgreSQL via `pg.Pool` | Transaction Pooler on **port 6543 (IPv4)** — survives Render's IPv6-less egress |
| **Auth** | `jsonwebtoken` + `bcryptjs` | Stateless role-based sessions |
| **Hardening** | `helmet`, `express-rate-limit`, `compression` | Headers, brute-force resistance, bandwidth |
| **UI** | React 18 · React Router v6 · Tailwind CSS 4 · `lucide-react` | Role-guarded routes, responsive to 375 px |
| **Build** | Vite 6 + `@tailwindcss/vite` | Sub-second HMR, optimized production bundle |
| **Hosting** | Render (`render.yaml` IaC) + Docker | Reproducible, health-checked, auto-deploying |

---

## 🎨 UI & Design System Refresh

| Area | What Changed |
|---|---|
| **Color Palette** | Replaced the muted beige/charcoal surfaces with **Royal Amethyst Plum (`#6F3BBD`)**, **Crisp Alabaster White (`#FFFFFF` / `#F6F5FB`)**, and **Fresh Leaf Green (`#5BA642`)** accents, paired with a **Plum-Obsidian (`#100D1A` / `#191427`)** dark mode. |
| **Portal Navigation Rail** | Crisp white sidebar rail featuring a **Leaf Green active pill** with a circular white icon badge, lavender slide-on-hover transitions, and clean role indicators. |
| **Split-Screen Login** | Separated **Student** and **Staff & Admin** tabs, moved test credentials into a compact **Demo Accounts** quick-fill menu, removed text clutter over the campus photo, and added HD golden-hour COMSATS Abbottabad photography with subtle Ken Burns motion and cursor-hover parallax. |
| **Campus Homepage & Copy** | Replaced AI/database-spec buzzwords across the homepage, login, and portal banners with concise academic copy and high-resolution campus courtyard and academic-block photography. |
| **Hover & Motion Polish** | Added card elevation hovers, tactile button lifts, soft lavender table-row hover highlights, and smooth route-entry transitions (`prefers-reduced-motion` aware). |

---

## 🖼️ Screenshot Gallery

<table>
<tr>
<td width="50%" valign="top">
<img src="screenshots/01-login.png" alt="Login portal" width="100%"/>
<p align="center"><b>Split-screen login</b><br/><sub>Student & Staff tabs, Demo Accounts quick-fill, animated HD campus view</sub></p>
</td>
<td width="50%" valign="top">
<img src="screenshots/04-student-dashboard.png" alt="Student dashboard" width="100%"/>
<p align="center"><b>Student dashboard</b><br/><sub>Royal Plum profile banner, Leaf Green active nav pill, slot & challan summary</sub></p>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src="screenshots/02-verify-challan-genuine.png" alt="Genuine challan verification" width="100%"/>
<p align="center"><b>Public verifier — <code>GENUINE_PAID</code></b><br/><sub>Instant receipt lookup, no login required</sub></p>
</td>
<td width="50%" valign="top">
<img src="screenshots/03-verify-challan-invalid.png" alt="Invalid challan verification" width="100%"/>
<p align="center"><b>Public verifier — <code>INVALID_CODE</code></b><br/><sub>Forged or mismatched receipt code flagged immediately</sub></p>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src="screenshots/06-student-course-registration.png" alt="Course registration" width="100%"/>
<p align="center"><b>Course registration</b><br/><sub>Live seat bars, eligibility cards, and <code>CSC363</code> filled to 3/3</sub></p>
</td>
<td width="50%" valign="top">
<img src="screenshots/05-student-fee-challan.png" alt="Fee challan" width="100%"/>
<p align="center"><b>Fee challan</b><br/><sub>Tuition voucher details & 8-character cryptographic verification code</sub></p>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src="screenshots/07-student-online-exam-timer.png" alt="Online exam" width="100%"/>
<p align="center"><b>Timed online assessment</b><br/><sub>Server-backed countdown, question navigator, and live autosave</sub></p>
</td>
<td width="50%" valign="top">
<img src="screenshots/08-student-results-cgpa.png" alt="Results and CGPA" width="100%"/>
<p align="center"><b>Results & CGPA</b><br/><sub>Semester GPA, cumulative CGPA, and official grading scale</sub></p>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src="screenshots/09-admin-dashboard.png" alt="Admin dashboard" width="100%"/>
<p align="center"><b>Admin dashboard</b><br/><sub>Enrollment metrics, capacity watch, and searchable student directory</sub></p>
</td>
<td width="50%" valign="top">
<img src="screenshots/10-admin-datesheet-clashes.png" alt="Date sheet clash detection" width="100%"/>
<p align="center"><b>Date sheet clash detection</b><br/><sub>Room & student conflicts highlighted and blocked before publishing</sub></p>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src="screenshots/11-admin-challan-management.png" alt="Challan management" width="100%"/>
<p align="center"><b>Challan management</b><br/><sub>Status filters, search, pagination, CSV export, and dispute rejection</sub></p>
</td>
<td width="50%" valign="top">
<img src="screenshots/12-mobile-responsive-student.png" alt="Mobile responsive layout" width="100%"/>
<p align="center"><b>Mobile responsive — 375 × 812</b><br/><sub>Adaptive mobile drawer & stacked cards verified at phone viewport</sub></p>
</td>
</tr>
</table>

---

## ⚡ Quick Start

### Prerequisites
- **Node.js ≥ 20**
- A **Supabase PostgreSQL** project (free tier is enough)

### 1 · Clone

```bash
git clone https://github.com/AreeshaKhan25/UniAxis-Smart-Campus-Portal.git
cd UniAxis-Smart-Campus-Portal
```

### 2 · Configure environment

Copy [`.env.example`](.env.example) to `backend/.env` and fill in your values:

```env
# Supabase → Project Settings → Database → Connection string → Transaction pooler (port 6543)
DATABASE_URL=postgresql://postgres.<project-ref>:<password>@<region>.pooler.supabase.com:6543/postgres
JWT_SECRET=<long-random-string>
PORT=5000
```

> ⚠️ Use the **Transaction Pooler on port 6543**, not the direct connection — most PaaS hosts (Render included) have no IPv6 egress.

### 3 · Install dependencies

```bash
npm run install:all     # installs backend + frontend
```

### 4 · Create and seed the database *(idempotent — safe to re-run)*

```bash
npm run seed
```

<details>
<summary><b>No local CLI access to the database?</b></summary>

Paste [`backend/supabase_seed.sql`](backend/supabase_seed.sql) — or the three split files in [`backend/sql/`](backend/sql/) — into the **Supabase SQL Editor** and click **Run**.

</details>

### 5 · Run

```bash
npm run dev             # backend :5000  +  Vite frontend :5173
```

<details>
<summary><b>Other commands</b></summary>

```bash
npm run dev --prefix backend     # backend only
npm run dev --prefix frontend    # frontend only

npm run build                    # install all + build the SPA
npm start                        # production: single service on :5000

docker build -t uniaxis .        # containerized build
```

</details>

---

## 🔑 Demo Accounts

Log in with **either the roll number or the email address**. Every account is seeded with a purposeful scenario.

### Staff

| Name | Roll Number | Password | Role |
|---|---|---|---|
| Dr. Admin Officer | `ADMIN-001` | `Admin@123` | 🛠️ **admin** — full administration |
| Faculty Teacher | `TCH-001` | `Teacher@123` | 👨‍🏫 **teacher** — attendance & timed MCQ exams |

### Students — each one demonstrates a different guard rail

| Name | Roll Number | Password | Seeded scenario |
|---|---|---|---|
| Ayesha Malik | `FA24-BCS-001` | `Student@123` | Sem 6, **paid** — enrolled in `CSC361` + `CSC362`, can sit the live `CSC361` quiz |
| Hamza Qureshi | `FA24-BCS-002` | `Student@123` | Sem 6, **paid** — races Ayesha for the last `CSC363` seat |
| Sana Iqbal | `FA24-BCS-003` | `Student@123` | Sem 6, **unpaid** → registration & exam entry blocked (`FEE_UNPAID`) |
| Usman Tariq | `FA24-BSE-001` | `Student@123` | Sem 6, paid, already in `CSC363` → duplicate-registration check |
| Zara Khan | `FA24-BAI-001` | `Student@123` | Sem 6, paid, already in `CSC363` |
| Bilal Ahmed | `FA24-BAI-002` | `Student@123` | Sem 6, paid, **17 credit hours** → adding `CSC363` (3 cr) fails the 18-cr ceiling |
| Maryam Aslam | `FA25-BCS-001` | `Student@123` | Sem 4, paid — **semester 4 window closed** (`WINDOW_CLOSED`) |
| Noor Fatima | `FA25-BCS-002` | `Student@123` | Sem 4, **unpaid + fee defaulter** |
| Daniyal Raza | `FA23-BCS-001` | `Student@123` | Sem 8, paid, CGPA **3.68** |
| Iqra Shah | `FA26-BCS-001` | `Student@123` | Sem 2, paid, semester 1 history |

---

## 🏁 Zero Overbooking & Seat Fairness

### Running the load test

```bash
# Default: 50 simultaneous requests against CSC366 (5 seats, 1 already taken → 4 remaining)
npm run loadtest

# Against CSC485 (4 seats, 0 taken, semester 8)
COURSE=CSC485 npm run loadtest

# Against the live deployment
API_URL=https://tekknights-cite-uniportal-2.onrender.com npm run loadtest
```

### Measured results

| Course | Seats | Pre-seeded | Concurrent requests | `201` succeeded | `409 COURSE_FULL` | Final enrolled | Verdict |
|---|---|---|---|---|---|---|---|
| `CSC366` | 5 | 1 | **50** | **4** | 46 | `5 / 5` | ✅ **PASS** |
| `CSC485` | 4 | 0 | **25** | **4** | 21 | `4 / 4` | ✅ **PASS** |

**Zero overbooking. Zero lost seats. Zero duplicate registrations.**

### The five mechanisms that guarantee it

**1 · Per-student row lock** — serializes a single student's concurrent clicks inside one transaction, so double-clicks and the credit-hour check cannot race:

```sql
SELECT ... FROM users WHERE id = $1 FOR UPDATE;
```

**2 · Atomic conditional seat claim** — no read-then-write window. Postgres takes a row lock during the `UPDATE` and re-evaluates the predicate atomically; once the course is full, concurrent writers affect **0 rows** and are offered the waitlist:

```sql
UPDATE courses
   SET enrolled_count = enrolled_count + 1
 WHERE id = $1 AND enrolled_count < total_seats
RETURNING enrolled_count, total_seats;
```

**3 · Partial unique index** — duplicate active registrations are impossible at the storage-engine level:

```sql
CREATE UNIQUE INDEX uniq_active_reg ON registrations(student_id, course_id)
  WHERE status IN ('registered','waitlisted');
```

**4 · Database `CHECK` constraint** — the invariant holds even against a buggy future code path:

```sql
CHECK (enrolled_count >= 0 AND enrolled_count <= total_seats)  -- no_overbooking
```

**5 · Automatic waitlist promotion** — dropping a seat locks the course row, decrements the count, promotes the **oldest eligible** waitlisted student (paid, non-defaulter, within 18 cr) using `FOR UPDATE SKIP LOCKED`, and writes an in-app notification.

---

## 🧯 Registration-Day Load Handling (all 7 techniques)

| # | Technique | Implementation |
|---|---|---|
| **1** | **Staggered registration slots** | Every student has a seeded slot in `registration_slots`, shown on the dashboard. With the admin `enforce_slots` toggle on, early requests get `403 SLOT_NOT_STARTED`. |
| **2** | **Server-side pagination & filtering** | `/api/admin/courses`, `/students` and `/challans` enforce bounded `page` and `limit ≤ 50`, with indexed `ILIKE` search and status filters. |
| **3** | **Targeted database indexes** | B-tree and functional indexes on `users(roll_number)`, `lower(email)`, `lower(roll_number)`, `challans(challan_number)`, `challans(student_id)`, `courses(code)`, `courses(semester)`, `registrations(course_id, status, created_at)`, `registrations(student_id)`, `results(student_id)`, `exam_attempts(exam_id)`, `notifications(student_id)`. |
| **4** | **5-second course cache** | `GET /api/courses` caches per-semester seat counts for 5 s and merges per-student status afterwards — invalidated immediately on any register, drop or admin edit. |
| **5** | **Endpoint rate limiting** | Login **10/min** per `IP + identifier`; registration **20/min** per `user.id` (so 50 students behind one campus NAT are not throttled together); public verify **30/min** per IP against code brute-forcing. |
| **6** | **Lean projections + compression** | SQL selects only required columns — never password hashes or `correctIndex` answer keys — and responses pass through `compression`. |
| **7** | **Resilient UI states** | Loading skeletons everywhere, in-flight buttons disabled with spinners, structured errors with Retry, and a global React Error Boundary. |

---

## 🛡️ Fee Fraud Prevention

### How a payment becomes tamper-evident

1. **Unique challan numbers** — `challan_number` carries a `UNIQUE` constraint.
2. **Atomic, idempotent payment** — a conditional `UPDATE` means a double-click or refresh returns `alreadyPaid: true` instead of creating a second payment:
   ```sql
   UPDATE challans
      SET status = 'paid', paid_at = now(), verification_code = $3
    WHERE id = $1 AND student_id = $2 AND status = 'generated';
   ```
3. **CSPRNG verification code** — 8 alphanumeric characters from `crypto.randomInt`, not `Math.random`.
4. **Public, rate-limited verification** — `GET /api/fees/verify/:challanNumber?code=` returns one of five verdicts and **never echoes the stored code**:

| Verdict | Meaning |
|---|---|
| `GENUINE_PAID` | Challan exists, is paid, and the supplied code matches |
| `INVALID_CODE` | Challan is paid but the supplied code is wrong → **forgery detected** |
| `UNPAID` | Challan exists but has not been paid |
| `REJECTED` | Payment was rejected by the admin |
| `NOT_FOUND` | No such challan number |

---

## 📊 Grading Scale & CGPA Formula

Semester GPA and cumulative CGPA are **credit-weighted**:

$$\text{Semester GPA} = \frac{\sum (\text{Grade Points} \times \text{Credit Hours})}{\sum \text{Credit Hours}} \qquad\qquad \text{CGPA} = \frac{\sum_{\text{all published}} (\text{Grade Points} \times \text{Credit Hours})}{\sum_{\text{all published}} \text{Credit Hours}}$$

| Percentage | Grade | Points | | Percentage | Grade | Points |
|---|---|---|---|---|---|---|
| ≥ 85 % | `A` | **4.00** | | ≥ 60 % | `C+` | **2.33** |
| ≥ 80 % | `A-` | **3.67** | | ≥ 55 % | `C` | **2.00** |
| ≥ 75 % | `B+` | **3.33** | | ≥ 50 % | `D` | **1.00** |
| ≥ 70 % | `B` | **3.00** | | < 50 % | `F` | **0.00** |
| ≥ 65 % | `B-` | **2.67** | | | | |

Both figures are computed **dynamically on read** across all published results (seeded history + published exam results), so an admin mark correction updates GPA and CGPA immediately. **Verified 200/200** against the organizer's `expected_cgpa.json`.

---

## 🔌 API Reference

All protected routes expect `Authorization: Bearer <jwt>`. Role enforcement is handled by the `requireRole` middleware.

<details open>
<summary><b>🔓 Public</b></summary>

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Liveness probe — add `?db=1` for a database check |
| `POST` | `/api/auth/login` | Roll number **or** email + password → JWT · *10/min* |
| `GET` | `/api/fees/verify/:challanNumber?code=` | Public challan verification · *30/min* |

</details>

<details>
<summary><b>🎓 Student</b></summary>

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/auth/me` | Current session profile |
| `GET` | `/api/courses` | Offered courses with live seat counts *(5 s cache)* |
| `GET` | `/api/registrations/eligibility` | Fee, window, slot and credit-hour status |
| `POST` | `/api/registrations` | Claim a seat atomically · *20/min per user* |
| `DELETE` | `/api/registrations/:id` | Drop a seat → triggers waitlist promotion |
| `GET` | `/api/registrations/my` | Current registrations and waitlist positions |
| `GET` | `/api/fees/my-challan` | Fee challan and verification code |
| `POST` | `/api/fees/pay/:challanId` | Idempotent simulated payment |
| `GET` | `/api/exams/datesheet/my` | Personal published date sheet |
| `GET` | `/api/exams/available` | Online assessments open to the student |
| `POST` | `/api/exams/:id/start` | Start an attempt — server stamps the deadline |
| `PATCH` | `/api/exams/:id/answers` | Autosave answers |
| `POST` | `/api/exams/:id/submit` | Submit (or finalize as `auto_submitted`) |
| `GET` | `/api/results/my` · `/api/results/cgpa` | Published results, semester GPA, CGPA |
| `GET` | `/api/notifications/my` · `PATCH /api/notifications/:id/read` | In-app notifications |

</details>

<details>
<summary><b>👨‍🏫 Teacher</b></summary>

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/teacher/courses` | Assigned courses |
| `GET` | `/api/teacher/courses/:courseId/attendance` | Attendance register |
| `POST` | `/api/teacher/courses/:courseId/attendance` | Mark attendance |
| `GET` | `/api/teacher/courses/:courseId/attendance.csv` | CSV export |

</details>

<details>
<summary><b>🛠️ Admin</b></summary>

| Area | Endpoints |
|---|---|
| **Overview** | `GET /api/admin/stats` |
| **Students** | `GET` · `POST` `/students`, `PATCH` · `DELETE` `/students/:id` *(paginated, searchable)* |
| **Teachers** | `GET` · `POST` `/teachers`, `PATCH` · `DELETE` `/teachers/:id`, `POST` · `DELETE` `/teachers/:id/courses[/:courseId]` |
| **Courses** | `GET` · `POST` `/courses`, `PATCH /courses/:id`, `GET /courses/:id/registrations[.csv]`, `GET /course-options` |
| **Challans** | `GET /challans[.csv]`, `PATCH /challans/:id/reject` |
| **Registration control** | `GET /windows`, `PATCH /window`, `PATCH /settings/enforce-slots` |
| **Exams & date sheet** | `GET` · `POST` `/exams`, `PATCH /exams/:id`, `PATCH /datesheet/publish` *(blocked while clashes exist)* |
| **Results** | `GET /results`, `GET /results/courses`, `GET /results/stats`, `GET /results/export.csv`, `PATCH /results/:id`, `PATCH /results/publish` |

</details>

---

## 🧪 Verification Suites

Every claim in this README is backed by a runnable script.

```bash
npm run verify:challans   # 22/22  organizer challan verification test cases
npm run verify:cgpa       # 200/200 student CGPA checks against expected_cgpa.json
npm run smoke             # edge-case & security smoke suite
npm run loadtest          # 50-way concurrent seat race — asserts zero overbooking
```

| Suite | Scope | Result |
|---|---|---|
| `verify:challans` | All five verification verdicts across the organizer's test matrix | ✅ **22 / 22** |
| `verify:cgpa` | Credit-weighted CGPA for every seeded student | ✅ **200 / 200** |
| `smoke` | Auth guards, role escalation, answer-key leakage, edge cases | ✅ **Pass** |
| `loadtest` | Concurrency, overbooking, duplicate prevention | ✅ **Pass** |

---

## 🤝 Contributing & Security

| Document | Purpose |
|---|---|
| [`CONTRIBUTING.md`](CONTRIBUTING.md) | Setup, pre-PR checks, invariants that must not be broken, commit format |
| [`SECURITY.md`](SECURITY.md) | Private vulnerability reporting, scope, and the controls in place |
| [`LICENSE`](LICENSE) | MIT |

Continuous integration builds the SPA and syntax-checks the backend on **Node 20 and 22** for every push and pull request. The four database-backed suites run locally — see [Verification Suites](#-verification-suites).

---

## 📁 Project Structure

```
UniAxis-Smart-Campus-Portal/
├── backend/
│   ├── data/                    # Organizer dataset (users, courses, challans, results…)
│   ├── scripts/
│   │   ├── seed.js              # Idempotent schema + data seeding
│   │   ├── loadtest.js          # 50-way concurrent registration race
│   │   ├── verify-challans.js   # 22 challan verification cases
│   │   ├── verify-cgpa.js       # 200 CGPA checks
│   │   └── smoke.js             # Security & edge-case suite
│   ├── sql/                     # Split SQL for the Supabase SQL Editor
│   ├── src/
│   │   ├── lib/                 # cache · clash · codes · csv · eligibility
│   │   │                        # examLogic · grading · teacherCourses
│   │   ├── middleware/          # auth · requireRole · rateLimit · errorHandler
│   │   ├── routes/              # auth · fees · courses · registrations · exams
│   │   │                        # results · notifications · admin · teacher
│   │   ├── db.js                # pg.Pool over the Transaction Pooler
│   │   ├── index.js             # Express app + SPA static serving
│   │   └── schema.sql           # Tables, constraints, indexes, RLS
│   └── supabase_seed.sql        # One-shot paste-and-run seed
├── frontend/
│   ├── public/                  # Campus imagery, UniAxis logo
│   └── src/
│       ├── api/client.js        # Fetch wrapper with JWT + error normalization
│       ├── components/          # PortalLayout · RequireAuth · ErrorBoundary · ChatWidget
│       ├── context/             # Auth · Theme · Toast
│       └── pages/
│           ├── student/         # Dashboard · Registration · Fees · Exams · Results · DateSheet
│           ├── teacher/         # Attendance
│           ├── admin/           # Users · Courses · Exams · Results · Challans · Registration control
│           ├── Login.jsx · AnimatedIntro.jsx · VerifyChallan.jsx
├── screenshots/                 # 13 documented UI captures
├── Dockerfile · render.yaml     # Container & infrastructure-as-code
└── package.json                 # Workspace orchestration scripts
```

---

## ⚠️ Known Limitations & Future Work

| Limitation | Why it exists | Planned fix |
|---|---|---|
| **Single-instance memory stores** | The 5 s course cache and rate-limit counters live in Node process memory | Move both to **Redis** so the service scales horizontally |
| **Staggered slots behind a toggle** | The organizer dataset dates `registration_slots` to January 2027 | Enforcement sits behind the admin `enforce_slots` switch (default off) so judges can demo both normal registration and `SLOT_NOT_STARTED` live |
| **Lazy exam auto-submission** | No background worker on the free hosting tier | Expired `in_progress` attempts finalize to `auto_submitted` when touched (client timer, refresh, late submit, or result publication); a **cron worker** would make this eager |
| **Simulated payments** | No payment-gateway credentials for a competition build | The challan state machine is gateway-ready — swap the simulated step for a provider webhook |

---

## 👤 Author

<div align="center">

**Areesha Khan**

[![GitHub](https://img.shields.io/badge/GitHub-AreeshaKhan25-181717?style=for-the-badge&logo=github&logoColor=white)](https://github.com/AreeshaKhan25)
[![Portfolio](https://img.shields.io/badge/Portfolio-areeshakhan25.github.io-6D28D9?style=for-the-badge&logo=githubpages&logoColor=white)](https://areeshakhan25.github.io)

Built for the **CITE 2026** competition · COMSATS University Islamabad, Abbottabad Campus

Released under the [MIT License](LICENSE).

<br/>

⭐ **If this project is useful to you, consider starring the repository.**

</div>
