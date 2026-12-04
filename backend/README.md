# BizLink Backend (authentication)

Express + Prisma + PostgreSQL API for sign up, sign in and verification. Works with the React app in the parent folder.

## Setup
1. Create an empty PostgreSQL database (mine is called `BizLink`)
2. `npm install`
3. `cp .env.example .env` and set `DATABASE_URL`, `JWT_SECRET`, `OTP_SECRET` (long random strings)
4. `npx prisma migrate dev` (applies all migrations in `prisma/migrations`)
5. `npm run seed` creates the 6 business types, one chatroom per type, and the admin user (`ADMIN_EMAIL` / `ADMIN_PASSWORD` from `.env`)
6. `npm run dev` runs the API on http://localhost:5000

With no SMTP settings in `.env`, verification codes are printed in the server console instead of emailed.

## Tests
`npm test` runs the API tests against an in-memory stand-in for the database (no PostgreSQL needed). They cover registration, uploads, OTP, auto-joining chatrooms, login cookies, password reset and role checks.

## Endpoints (`/api/auth`)
| Method | Path | Notes |
|---|---|---|
| GET | /business-types | public, fills the industry cards |
| POST | /register/consumer | JSON: name, email, phone, password |
| POST | /register/business | multipart: fullName, businessName, email, contactNumber, password, scale (SMALL / MEDIUM / LARGE), businessTypes (JSON array of ids), panNumber (optional, 9 digits, must be unique), files certificate / pan / citizenship (PDF, JPG, PNG, max 5 MB each) |
| POST | /verify-otp | email, code. Activates the account and auto-joins the chatrooms |
| POST | /resend-otp | email. 30 second cooldown |
| POST | /login | email, password, remember (optional). Sets an httpOnly cookie |
| POST | /logout | clears the cookie |
| POST | /forgot-password, /reset-password | OTP based |
| GET | /me | needs login |

## How it works
- **No admin signup.** Admins are created by the seed script only. The role is set by the server and never read from the request.
- **Keep me signed in:** on means a 30 day cookie, off means a session cookie with a 1 day token.
- **Codes:** 6 digits, valid 5 minutes, hashed in the database, locked after 5 wrong tries.
- **Uploads:** saved under server-generated names in `uploads/documents`, only the path is stored, and they are not served publicly. An admin route to view them is still to be written.
- **Rate limit:** 20 auth requests per 15 minutes per IP (`AUTH_RATE_LIMIT` to change).
- Protect your own routes with `authenticate` and `authorize("ADMIN")` from `src/middleware/auth.js`.

## Database notes
- Integer ids. A business can have several business types (Prisma many-to-many), and there is one chatroom per business type.
- `Business.panNumber` stores the PAN / VAT number (unique). `registrationNumber` is kept for the company registration number.
- Review fields for the admin page: `Business.verifiedBy` / `verifiedAt`, and per document `status`, `reviewedBy`, `reviewedAt`, `reviewNote`.
- Migrations: `init` (auth tables), `add_pan_and_review_fields`.
