# hono-login

A small email/password authentication API built with [Hono](https://hono.dev) on [Bun](https://bun.sh), backed by PostgreSQL. It provides user registration, login with short-lived JWT access tokens, and a protected `/auth/me` endpoint.

## Tech stack

| Concern          | Tool                                                          |
| ---------------- | ------------------------------------------------------------- |
| Runtime          | Bun                                                           |
| Web framework    | Hono (`secureHeaders`, `bodyLimit` middleware)                |
| Database         | PostgreSQL via Bun's built-in `SQL` client                    |
| Validation       | Zod + `@hono/zod-validator`                                   |
| Password hashing | `Bun.password` (argon2id, 64 MiB memory, 3 iterations)        |
| Tokens           | `jose` — HS256 JWT access tokens, 15-minute lifetime          |

## Prerequisites

- [Bun](https://bun.sh) 1.x
- PostgreSQL 13+ (the schema uses `gen_random_uuid()`)

## Setup

1. **Install dependencies**

   ```sh
   bun install
   ```

2. **Configure environment variables**

   ```sh
   cp .env.example .env
   ```

   Bun loads `.env` automatically. All variables are validated at startup in `src/config/env.ts`; the app will not start if any are invalid.

   | Variable       | Required | Description                                              |
   | -------------- | -------- | -------------------------------------------------------- |
   | `DATABASE_URL` | yes      | PostgreSQL connection URL, e.g. `postgres://user:pass@localhost:5432/hono_login` |
   | `JWT_SECRET`   | yes      | HMAC signing secret, **at least 32 characters**          |
   | `JWT_ISSUER`   | yes      | Value for the token `iss` claim, e.g. `hono-login`       |
   | `JWT_AUDIENCE` | yes      | Value for the token `aud` claim, e.g. `hono-login-api`   |
   | `PORT`         | no       | HTTP port (default `3000`)                               |

   Generate a strong secret with:

   ```sh
   openssl rand -base64 48
   ```

3. **Create the database schema**

   There is no migration runner yet; apply the SQL files directly:

   ```sh
   createdb hono_login
   psql "$DATABASE_URL" -f migrations/001_users.sql
   ```

4. **Run the dev server** (with hot reload)

   ```sh
   bun run dev
   ```

   The API is available at http://localhost:3000.

## API

All request and response bodies are JSON. Requests under `/auth/*` are limited to 16 KB.

### `GET /health`

Liveness check.

```json
{ "status": "ok" }
```

### `POST /auth/register`

Create a user. Email is trimmed and lowercased; password must be 15–128 characters. Unknown fields are rejected.

```sh
curl -X POST http://localhost:3000/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"email":"alice@example.com","password":"correct-horse-battery"}'
```

`201 Created`

```json
{ "user": { "id": "3f1c…", "email": "alice@example.com" } }
```

Returns `409 EMAIL_EXISTS` if the email is already registered.

### `POST /auth/login`

Exchange credentials for an access token.

```sh
curl -X POST http://localhost:3000/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"alice@example.com","password":"correct-horse-battery"}'
```

`200 OK`

```json
{ "accessToken": "eyJhbGciOi…", "tokenType": "Bearer", "expiresIn": 900 }
```

Returns `401 INVALID_CREDENTIALS` for an unknown email or wrong password. Both cases run a full argon2 verification (against a dummy hash when the user does not exist) so response timing does not reveal which emails are registered.

### `GET /auth/me`

Return the current user. Requires `Authorization: Bearer <accessToken>`.

```sh
curl http://localhost:3000/auth/me -H "Authorization: Bearer $TOKEN"
```

`200 OK`

```json
{ "user": { "id": "3f1c…", "email": "alice@example.com" } }
```

Returns `401 UNAUTHORIZED` when the header is missing or the user no longer exists, and `401 INVALID_TOKEN` when the token fails verification (bad signature, expired, wrong issuer/audience, or not an access token).

### Errors

Application errors use a consistent shape:

```json
{ "error": { "code": "INVALID_CREDENTIALS", "message": "Invalid Credentials" } }
```

| Status | Code                  | When                                  |
| ------ | --------------------- | ------------------------------------- |
| 400    | —                     | Request body fails schema validation  |
| 401    | `UNAUTHORIZED`        | Missing/malformed bearer token        |
| 401    | `INVALID_TOKEN`       | Token failed verification             |
| 401    | `INVALID_CREDENTIALS` | Wrong email or password               |
| 404    | `NOT_FOUND`           | Unknown route                         |
| 409    | `EMAIL_EXISTS`        | Email already registered              |
| 500    | `INTERNAL_ERROR`      | Unhandled server error                |

401 responses include a `WWW-Authenticate: Bearer` header, and token/user responses are sent with `Cache-Control: no-store`.

## Project structure

```
.
├── migrations/
│   └── 001_users.sql            # users table (UUID id, unique lowercase email, password hash)
├── src/
│   ├── index.ts                 # Bun server entry point (port + fetch handler)
│   ├── app.ts                   # Hono app: global middleware, routes, 404 and error handlers
│   ├── types.ts                 # Hono context typings (AppEnv)
│   ├── config/
│   │   └── env.ts               # Zod-validated environment variables
│   ├── db/
│   │   └── client.ts            # Bun SQL (PostgreSQL) client
│   ├── lib/
│   │   ├── error.ts             # AppError: typed HTTP errors with a code
│   │   └── token.ts             # Issue and verify JWT access tokens
│   ├── middleware/
│   │   └── auth.ts              # requireAuth: Bearer token check, sets userId on context
│   └── modules/
│       ├── auth/
│       │   ├── auth.routes.ts   # /auth/register, /auth/login, /auth/me
│       │   ├── auth.schema.ts   # Zod request schemas
│       │   └── auth.service.ts  # Registration and login logic, password hashing
│       └── users/
│           └── user.repository.ts  # SQL queries for the users table
├── .env.example
├── package.json
└── tsconfig.json
```

Requests flow **routes → service → repository**: routes handle HTTP concerns and validation, services hold business logic and throw `AppError`s, and repositories are the only layer that touches SQL.

## Scripts

| Command       | Description                              |
| ------------- | ---------------------------------------- |
| `bun run dev` | Start the server with hot reload         |

## Protecting new routes

Use the `requireAuth` middleware; the authenticated user's id is available via `c.get("userId")`:

```ts
import { requireAuth } from "../../middleware/auth";

routes.get("/private", requireAuth, (c) => c.json({ userId: c.get("userId") }));
```
