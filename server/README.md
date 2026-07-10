# CA Education Platform — Backend (Milestone 1: Foundation + Auth)

Node.js + Express + PostgreSQL. This covers the first milestone from the
developer brief: working login, and a live-demonstrable device-limit
(single active session) feature.

## 1. Prerequisites

- Node.js 18+ (`node -v` to check)
- PostgreSQL running locally, or a connection string to a hosted instance
  (Railway, Render, Supabase, AWS RDS, etc. all work)

## 2. Setup

```bash
cd server
npm install
cp .env.example .env
```

Open `.env` and set:
- `DATABASE_URL` — your Postgres connection string
- `JWT_SECRET` — generate one with:
  ```bash
  node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
  ```

Create the database (if it doesn't exist yet), then run the migration:

```bash
createdb ca_education_platform   # skip if the DB already exists
npm run migrate
```

Start the server:

```bash
npm run dev
```

You should see `Server running on http://localhost:4000`.

## 3. Demonstrating the device-limit login (what the brief asks you to verify)

This is the "log in on device B, device A gets logged out" requirement.
Here's how to prove it works with two terminal windows, simulating two
devices:

**Register a user:**
```bash
curl -X POST http://localhost:4000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"fullName":"Test Student","email":"student@test.com","password":"password123"}'
```

**"Device A" logs in:**
```bash
curl -X POST http://localhost:4000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"student@test.com","password":"password123"}'
```
Copy the `token` from the response — call it `TOKEN_A`.

**Confirm device A works:**
```bash
curl http://localhost:4000/api/auth/me -H "Authorization: Bearer TOKEN_A"
```
Should return the user's profile.

**"Device B" logs in with the same account:**
```bash
curl -X POST http://localhost:4000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"student@test.com","password":"password123"}'
```
Copy this new token — call it `TOKEN_B`.

**Now try device A's OLD token again:**
```bash
curl http://localhost:4000/api/auth/me -H "Authorization: Bearer TOKEN_A"
```
This should now return:
```json
{"error":"This session is no longer active — you logged in on another device"}
```

**And device B's token still works:**
```bash
curl http://localhost:4000/api/auth/me -H "Authorization: Bearer TOKEN_B"
```

That's the whole feature, live. This is exactly what to show whoever
commissioned this build for the "device-limit login must be explicitly
tested and demonstrated" requirement in the brief.

## 4. How it actually works (for your own understanding)

JWTs can't be revoked once issued just by nature of how they work — the
server can't "unsign" a token that's already out in the world. So instead
of relying on the token alone, every protected request also checks a
`active_session_id` column on the `users` row in Postgres:

1. On login, the server generates a random session id, puts it inside the
   JWT (`jti` field), AND saves it as the user's `active_session_id`.
2. Every subsequent login OVERWRITES `active_session_id` with a new value.
3. Every protected request (`requireAuth` middleware) checks: does this
   token's `jti` match what's currently in `active_session_id`? If not,
   reject — that token belongs to a session that's no longer "the" active
   one.

This is a standard pattern, not a hack — see `src/middleware/authMiddleware.js`
for the implementation with comments.

## 5. What's next (Milestone 2)

- Courses table + endpoints (create/list/upload video reference)
- Razorpay order creation + webhook handling
- Signed/expiring video URLs (S3 presigned URLs, short TTL)

## 6. Project structure

```
server/
  src/
    index.js              # Express app entry point
    config/db.js           # PostgreSQL connection pool
    db/schema.sql           # Database schema (run via npm run migrate)
    db/migrate.js           # Migration runner
    middleware/authMiddleware.js  # JWT + device-limit check
    controllers/authController.js # register/login/logout/me logic
    routes/authRoutes.js    # Route definitions
    utils/token.js          # JWT issue/verify helpers
```
