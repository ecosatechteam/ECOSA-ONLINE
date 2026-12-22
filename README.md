# ECOSA

## Admin authentication

The dashboard is available only to `ecosaadmin@gmail.com`. Configure these backend environment variables before deployment:

- `ADMIN_INITIAL_PASSWORD`: creates the first admin password when no admin record exists.
- `JWT_SECRET`: secret used to sign dashboard sessions.
- `PUBLIC_APP_URL`: public frontend URL used in password-reset links.
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, and optional `SMTP_SECURE` / `MAIL_FROM`: SMTP settings for sending reset links to `ecosaadmin@gmail.com`.

The first admin password must be at least 12 characters in production, and admin registration is disabled there. Password reset links expire after 15 minutes and can be used once. Public website pages, member registration, and payment initiation remain accessible without an admin login.
# ECOSA Online

ECOSA Online is a React + TypeScript single-page application built with Vite for the Equatorial College Old Students Association. It supports alumni registration, member discovery, membership payments, community posts, job listings, leadership details, chapters, resources, and project donation workflows.

## Architecture

This repository contains two major parts:

- `frontend/`: Vite-powered React SPA that renders the application UI and handles member interactions.
- `backend/`: Express API server that exposes member, payments, auth, posts, and other routes on `http://localhost:4000/api`.

### Frontend

- Entry point: `frontend/src/main.tsx`
- Routes and pages: `frontend/src/App.tsx` and `frontend/src/pages/*`
- Shared service layer: `frontend/src/services/mockService.ts`
- Static assets: `frontend/public/`
- Build output: `frontend/dist/`
- Deployment config: `vercel.json`

### Backend

- Entry point: `backend/server/index.js`
- API routes: `backend/server/routes/*`
- Middleware: `backend/server/middleware/*`
- Mongoose models: `backend/server/models/*`
- Local demo fallback: browser `localStorage` in development only

## How the app works

### User experience

1. The home page lets visitors explore ECOSA services and navigate to registration, payments, community, members, projects, leadership, chapters, and resources.
2. Users can register as alumni, choose a country calling code and gender, search members, and view member details.
3. The payments page creates Flutterwave hosted checkout sessions for Uganda mobile money or cards. Membership is confirmed only after server-side transaction verification.
4. Community posts, chapters, leaders, resources, and project data are served through the shared `mockService.ts` layer and persisted by the API when MongoDB is connected.
5. Admins can review, update, and delete member records from the dashboard, record payments received outside the website, inspect confirmed payment details, and manage the homepage hero slideshow. Deleting a member removes their profile but retains payment history; removed built-in roster entries stay hidden. Built-in and uploaded hero photos are shown together and rotate automatically; built-in photos can be hidden and restored, and uploaded photos can be removed. Full member records, payment history, manual payment recording, and hero-photo changes require admin authentication. Uploaded hero photos and slideshow settings are stored in MongoDB; in-memory fallback is available only in development.

### Member profiles, photos, and payments

- Alumni registration supports an optional JPEG, PNG, WebP, or AVIF profile photo (up to 2 MB), plus member contact, education, career, business, and chapter details.
- Public member profiles show consistent member information and display a profile photo only after an administrator approves it. Profiles show a clear placeholder when a photo has not been provided; photos awaiting approval remain private.
- In **Review members → View details**, administrators can preview approved or pending photos, approve or decline submissions, edit photos with crop/zoom, position, rotate, flip, brightness, contrast, and saturation controls, and unpublish or republish a photo. Saved edits return to pending approval before public display.
- The member directory supports searching by name; new registrations receive the next sequential EC membership number, and member lists are sorted by that number. Member detail views include registration information and payment history for administrators.
- Payments offer online Flutterwave checkout for mobile money or cards, and manual Centenary Bank transfer instructions. Membership Fee is the default purpose; the annual membership fee is UGX 20,000. Manual bank payments are verified by ECOSA from the emailed receipt before the dashboard is updated.
- The dashboard supports recording and reviewing manual payments alongside online payment confirmations. Recording a Membership Fee updates the member's payment status. Payment purposes include Membership Fee, Insurance, Sacco, Project Donation, and Event Ticket.

### Backend integration

- The frontend service wrapper calls `VITE_API_BASE`; local development defaults to `http://localhost:4000/api`.
- Production builds use the website's same-origin `/api` by default, so no separate API URL is required when the host serves the backend there. Set `VITE_API_BASE` only when the API is hosted at another URL.
- Public alumni updates use the posts API when available and fall back to `frontend/public/alumni-updates.json` if it is unavailable. Add post objects to this JSON file and redeploy the frontend to publish static updates. Static updates are read-only; publishing from the dashboard requires a persistent server API.
- The frontend may use browser `localStorage` for demo data during development only. Production data and payment confirmation require the API and MongoDB.
- Members, payments, chapters, leaders, projects, resources, and hero photos are persisted in MongoDB in production. The API seeds the initial admin-managed content once; development can still use in-memory fallback data when MongoDB is unavailable.

An alumni update entry can use fields such as `id`, `type` (`announcement`, `event`, or `job`), `author`, `title`, `content`, `createdAt`, and optional `media`, `company`, `applyUrl`, or `registerUrl`.

### SPA behavior

- The app uses `react-router-dom` for client-side navigation.
- `vercel.json` and `frontend/public/_redirects` are configured to send unknown routes back to `index.html` so page refreshes continue to work.

## Running locally

### 1. Start the backend API server

```bash
cd backend
npm ci
npm run dev
```

Both frontend and backend require Node.js 20.19.0 or later. The backend listens on `http://localhost:4000` by default and provides API endpoints under `/api`. Run `npm test` in `backend/` for the backend checks.

### MongoDB Atlas

The backend reads its MongoDB connection string from `backend/.env` through `MONGODB_URI`. To connect it to MongoDB Atlas:

1. Create `backend/.env` from the template below.
2. Replace `<db_password>` with your Atlas database user's password.
3. Make sure the Atlas cluster allows your IP address in Network Access.

```text
MONGODB_URI=mongodb+srv://<db_username>:<db_password>@<cluster-host>/<db-name>?retryWrites=true&w=majority
PORT=4000
JWT_SECRET=replace-with-at-least-32-random-characters
ADMIN_INITIAL_PASSWORD=replace-with-a-12-character-or-longer-password
ALLOWED_ORIGINS=http://localhost:5173,http://localhost:5174
PUBLIC_APP_URL=http://localhost:5173
FLUTTERWAVE_SECRET_KEY=replace-with-flutterwave-secret-key
FLUTTERWAVE_WEBHOOK_SECRET=replace-with-flutterwave-webhook-secret-hash
FLUTTERWAVE_REDIRECT_URL=http://localhost:5173/payments
```

In development, the backend may start in temporary in-memory mode if MongoDB is unavailable. Production startup requires MongoDB and fails instead of losing persistent data.

### 2. Start the frontend dev server

```bash
cd frontend
npm ci
npm run dev
```

Open the URL printed by Vite, usually `http://localhost:5173`.

### 3. Use the full stack

When both frontend and backend are running, the app calls the backend for API operations. Browser storage fallback is only for local development.

## Deployment

### Vercel

This project is configured for static deployment with Vercel using `vercel.json`.

- Frontend source: `frontend/package.json`
- Build command: `npm run build`
- Output directory: `frontend/dist`
- SPA fallback: handled by Vercel routes
- Default API URL: same-origin `/api`. Set `VITE_API_BASE` in Vercel only when the API is hosted on another origin, then redeploy.

### Netlify

The repository includes `netlify.toml` for Netlify static hosting.

- Base directory: `frontend`
- Build command: `npm run build`
- Publish directory: `dist`
- Redirects: `public/_redirects`

### Production services: Vercel, Render, and MongoDB Atlas

1. Create a MongoDB Atlas database and database user. Configure Network Access to allow the Render service to connect, then copy the connection string into Render as `MONGODB_URI`.
2. In Render, create a Blueprint from this repository's `render.yaml`. The service runs from `backend/`, installs from the committed lockfile, exposes `/api/health`, and mounts a persistent disk for uploaded files and generated receipts.
3. Configure the Render environment values:
   - `JWT_SECRET`: at least 32 random characters.
   - `ADMIN_INITIAL_PASSWORD`: at least 12 characters; used only when there is no existing admin account.
   - `ALLOWED_ORIGINS`: the exact Vercel site origin, such as `https://ecosa-online.vercel.app` (no path or trailing slash).
   - `PUBLIC_APP_URL`: the HTTPS Vercel site URL.
   - Flutterwave credentials and `FLUTTERWAVE_REDIRECT_URL` before enabling online checkout. Bank transfer instructions remain available without Flutterwave.
   - SMTP settings if password reset email is required. Set `MAIL_FROM` to a sender accepted by the SMTP provider.
4. For a custom backend, set `VITE_API_BASE` in Vercel to `https://<your-render-service>.onrender.com/api` and redeploy the frontend. The frontend build embeds this value.
5. In Flutterwave, set the webhook URL to `https://<your-render-service>.onrender.com/api/payments/webhook` and enable `charge.completed` notifications. Use the exact webhook secret hash configured with Flutterwave; the backend checks the webhook header and verifies transaction reference, amount, currency, and final status with Flutterwave before confirming membership.
6. Confirm `https://<your-render-service>.onrender.com/api/health` reports `{"ok":true,"database":"connected"}` before inviting users.

Production startup requires MongoDB, a strong JWT secret, an HTTPS frontend URL, and an allowed frontend origin. The backend fails startup or returns an unavailable health check rather than silently switching to in-memory storage. Do not put backend secrets in Vercel or frontend code; configure them only in the backend provider dashboard. Keep Render's single-instance disk constraint in mind if changing the deployment to multiple instances.

## Notes

- `frontend/src/services/mockService.ts` is the central data access layer. Use it for all member, payment, auth, post, job, leader, and resource operations.
- The frontend is designed to work both as a demo using local browser storage and as a frontend to an Express backend.
- The backend can use in-memory storage only in local development. Production requires MongoDB and a configured API endpoint.
# ECOSA-ONLINE
