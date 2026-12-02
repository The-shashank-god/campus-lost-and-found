# Foundry — Campus Lost and Found Portal

A responsive, database-driven campus lost and found application built with HTML, CSS, JavaScript, Node.js, Express, and MongoDB.

## Features

- Responsive home page with recent listings, text search, category/location/type filters, and date/name sorting.
- Account registration, login, logout, session persistence, and role-protected endpoints.
- Lost and found listing create, read, update, and delete operations; optional photo URL.
- Claim submissions and administrator claim decisions.
- Personal dashboard for listings and claims; administrator view for basic statistics, claims, and listing status.
- 12 realistic sample listings and an importable Postman collection with more than eight test cases.

## Requirements

- Node.js 18 or newer
- MongoDB local instance or hosted MongoDB connection string

## Run locally

1. Copy `.env.example` to `.env` and set `MONGODB_URI` and a long random `SESSION_SECRET`. Change the example admin password.
2. Install packages: `npm install`
3. Insert sample data: `npm run seed`
4. Start: `npm run dev` (or `npm start`)
5. Open `http://localhost:3000`.

The seed command creates `student@campus.edu` / `Student123!` and inserts 12 listings only when the database contains no items. The server creates the configured admin on startup if that email is absent. Configure `ADMIN_EMAIL` and `ADMIN_PASSWORD` before starting. Change demo credentials before using a public deployment.

## API overview

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| GET | `/api/items` | Public | Search, filter, sort and paginate listings |
| GET | `/api/items/:id` | Public | Retrieve one listing |
| POST | `/api/items` | Signed in | Create a listing |
| PATCH / DELETE | `/api/items/:id` | Owner or admin | Update/delete listing |
| POST | `/api/items/:id/claims` | Signed in | Submit a claim |
| GET | `/api/dashboard`, `/api/claims/mine` | Signed in | View personal activity |
| GET | `/api/admin/stats`, `/api/admin/items`, `/api/admin/claims` | Admin | Admin overview |
| PATCH | `/api/admin/claims/:id` | Admin | Approve/reject claim |
| PATCH | `/api/admin/items/:id/status` | Admin | Change listing status |

Session authentication uses an HTTP-only, same-site cookie stored in MongoDB. Passwords are hashed with bcrypt. Helmet adds security headers, input length and enum validation are applied, and owner/admin checks protect writes. For production set `SESSION_COOKIE_SECURE=true` behind HTTPS and use a high entropy session secret.

## Postman

Import `postman/Campus-Lost-and-Found.postman_collection.json`. Set `baseUrl` to the deployed or local URL. Run the list/search cases, register (the cookie jar retains the session), create, retrieve, update, claim, and then the unauthorized cases in a separate cookie-free request context. The included collection contains request examples and status assertions; save Postman runner results/screenshots as submission evidence after running against your own deployment.

## Deployment

Deploy the Node service to an instructor-approved host and use MongoDB Atlas or another approved persistent MongoDB service. Set `MONGODB_URI`, `SESSION_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `SESSION_COOKIE_SECURE=true`, and `PORT` in the host's environment settings. The Express app serves the frontend and API from one service. Verify `/api/health`, register an account, run the Postman collection, and record the resulting public application URL. No hosted URL or GitHub repository is created by this source package; those require your own accounts and deployment credentials.

## Additional feature

Date sorting is implemented with newest, oldest, and name A–Z options. Search results can also be narrowed by campus location.

## Report and academic integrity

See `report/PROJECT-REPORT-DRAFT.md` for a complete report draft. Transfer it to the official Sai University report template and add your own name, screenshots, actual deployment/repository URLs, test run evidence, and any required AI assistance disclosure. Review and understand the code before your individual demonstration and viva.
