# Job Tracker

A full-stack web app to track job applications, statuses, and notes throughout the hiring process, with a to-do list for assessments and interviews so it's clear which applications are waiting on you and which are waiting on the employer.

**Live demo**: https://job-tracker-fahim.vercel.app (press "Try the demo", no account needed)

![Dashboard](./screenshot.png)

---

## Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 19, React Router, Vite |
| Backend | Node.js, Express 5 |
| Database | PostgreSQL (Neon) |
| Auth | JWT + bcrypt |
| Hosting | Vercel (frontend), Render (backend) |

---

## Technical decisions

**JWT over sessions** — the frontend and backend are deployed separately (Vercel + Render). JWTs are stateless so the API doesn't need to share session state across servers. Tokens are stored in localStorage and sent as `Authorization: Bearer` headers on every request.

**Parameterised queries throughout** — all SQL uses `$1, $2` placeholders rather than string interpolation. This prevents SQL injection at the database driver level rather than relying on input sanitisation.

**IDOR prevention** — every query that reads or writes a job includes `AND user_id = $n`. Without this, a logged-in user could access any record by guessing its ID. The check happens in SQL so there's no risk of accidentally skipping it in application logic.

**Uniform auth error messages** — both "email not found" and "wrong password" return the same `Invalid credentials` response. Different messages would let an attacker enumerate which emails are registered.

**Rate-limited auth** — failed logins are capped per email (10 per 15 minutes) as well as per IP, so password guessing is throttled even when the caller's address is hidden behind a proxy.

**Status derived from history** — a job's status is never set directly. Each change is stored as an event, and the current status, furthest stage reached, and applied date are recalculated from those events. The stats and pipeline chart read the same history.

**Read-only demo**: "Try the demo" signs a visitor in to one shared account with invented applications. The token it gives out is marked as a demo token, and the middleware that checks every token refuses anything except reads. Visitors can't affect each other, and nobody can write to the database without an account. The dates are counted from today, so the data is rebuilt on the first visit each day.

**Vite proxy in dev, Vercel rewrites in prod** — in development, Vite forwards `/api/*` to the Express server. In production, a `vercel.json` rewrite does the same to the Render URL. Components always call `/api/...` with no environment-specific logic.

---

## What I'd add next

- **OAuth** (Google sign-in) as an alternative to email/password
- **Pagination** once the job list grows large enough to matter

---

## Local development

### Prerequisites
- Node.js 18+
- A [Neon](https://neon.tech) PostgreSQL database. It can be empty: the server creates its tables on first start (see `server/index.js`).

### Setup

```bash
git clone https://github.com/MFMiah04/job-tracker.git
cd job-tracker
```

**Backend**
```bash
cd server && npm install
```

Create `server/.env`:
```
DATABASE_URL=your_neon_connection_string
JWT_SECRET=your_secret
CLIENT_URL=http://localhost:5173
```

Optional settings:

- `ADMIN_EMAIL` — the account with this email gets an Admin tab listing every account, with the option to remove one or reset its password, and a notice when sign-ups are nearly or completely full.
- `MAX_USERS` — sign-ups stop at this many accounts (default 25).
- `ALLOW_REGISTRATION=false` — closes sign-ups entirely.

```bash
npm start
```

Run the tests with `npm test`. They use an in-memory Postgres, so they never touch the database in `.env`.

**Frontend**
```bash
cd client && npm install && npm run dev
```

Visit `http://localhost:5173`. `npm test` checks the Stats page's calculations.
