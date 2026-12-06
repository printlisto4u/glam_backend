# Glam Sugga Enterprises: Backend API

Express + MongoDB (Mongoose) REST API. Built module by module; this is **Step 1: foundation + auth**.

## Setup
```bash
cp .env.example .env     # fill MONGO_URI, JWT secrets, CLOUDINARY_*
npm install
npm run seed             # creates first admin (SEED_ADMIN_*), settings, leave types
npm run seed:demo        # + sample categories and a demo employee
npm run dev              # http://localhost:5000/api/health
```

## Conventions
- Response envelope: `{ success, data, message, errors }`
- Money: integer paise. Dates for attendance: `YYYY-MM-DD` in Asia/Kolkata. Server time only.
- Permissions live in `src/constants/permissions.js` (admin = `*`; manager role ready for later).
- Route files use `protect` (JWT) then `authorize(role)` or `can(permission)`.

## Auth endpoints (`/api/auth`)
| Method | Path | Notes |
|---|---|---|
| POST | `/login` | `{ identifier (email or phone), password }`; locks 15 min after 5 failures |
| POST | `/refresh` | httpOnly cookie `gs_refresh`; rotates token, detects reuse |
| POST | `/logout` | revokes the current refresh token |
| GET | `/me` | requires Bearer access token (15 min) |
| POST | `/change-password` | signs out other devices |
| POST | `/forgot-password` | always returns a generic message; email link valid 30 min |
| POST | `/reset-password` | `{ token, newPassword }` |

## Structure
```
src/
  config/        env (zod-validated), db, cloudinary
  constants/     permissions matrix
  middleware/    auth (protect/authorize/can), validate, errorHandler, rateLimiters, csrf (origin check)
  models/        all 24 Mongoose models (index.js exports them)
  modules/auth/  controller, routes, validation
  routes/        index.js mounts modules under /api
  scripts/       seed.js
  utils/         ApiError, asyncHandler, response, token, mailer, audit
```
