# BizLink

A B2B networking Progressive Web App for businesses in Nepal.
Second Year Project, BIT (Hons), Itahari International College / London Metropolitan University.
Student: Gaurav. Supervisor: Ms Binu Rai.

## Roles
- **Business Owner**: signs up with OTP and verification documents, picks one or more business types and is added to the matching industry chatrooms automatically.
- **Consumer**: browses the feed (no chatroom access).
- **Admin**: created by the seed script only; verifies documents and moderates.

## Stack
React + Vite (this folder), Node + Express (`backend/`), PostgreSQL + Prisma 5.22, Socket.io, JWT + bcrypt + OTP, Multer, Khalti sandbox, Gemini API, NEPSE API.

## Status
| Module | State |
|---|---|
| Authentication (consumer + business signup, OTP, login, forgot password, roles) | Done |
| Admin document review | Database fields ready, page not built |
| Industry chatrooms (Socket.io) | Rooms + auto-join done, messaging not built |
| Feed, news + NEPSE, Khalti, admin dashboard, notifications, Gemini chatbot | Not started |

## Run it locally (Windows)
Backend (first terminal):

    cd backend
    npm install
    copy .env.example .env      (then fill in DATABASE_URL, JWT_SECRET, OTP_SECRET)
    npx prisma migrate dev
    npm run seed
    npm run dev                 (API on http://localhost:5000)

Frontend (second terminal, in this folder):

    npm install
    npm run dev                 (app on http://localhost:5173)

Without SMTP settings, OTP codes print in the backend terminal as `[DEV MAIL]`.

## Frontend routes
| Route | Page |
|---|---|
| /login | Sign in |
| /register | Consumer sign up |
| /signup | Business sign up (3 steps: account, business type, verification) |
| /verify | 6-digit code |
| /forgot-password | Reset password with a code |
| /feed, /business/feed, /admin | Home pages per role (placeholders) |

## Tests
`cd backend` then `npm test` runs the API tests against an in-memory fake database.

See `backend/README.md` for the API endpoints.
