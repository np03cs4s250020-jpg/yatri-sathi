# Yatri Sathi

[![CI](https://github.com/np03cs4s250020-jpg/yatri-sathi/actions/workflows/ci.yml/badge.svg)](https://github.com/np03cs4s250020-jpg/yatri-sathi/actions/workflows/ci.yml)

**Yatri Sathi** (यात्री साथी, "traveller's companion") is a responsive web app that connects travellers with **verified local cultural hosts** and **licensed trekking guides** in Nepal.

It is a final-year project for module 6CS007 (University of Wolverhampton / Herald College Kathmandu).

## What it does

- **Festival-led discovery:** browse a festival calendar (Dashain, Tihar, Holi, Indra Jatra, …) and find cultural experiences and treks linked to each festival.
- **Layered trust:** hosts and guides go through identity and licence verification. Travellers leave reviews after completed bookings and can chat with a host before booking.
- **Availability-based booking:** pick an open slot, pay with **eSewa**, and the funds are held until the experience is completed.
- **My Memories:** travellers keep a private or public journal of their trips.
- **Admin tools:** verification review, disputes, reports and payout records.

The four user roles are `traveller`, `host` (cultural host), `guide` (trekking guide) and `admin`.

## Tech stack

| Layer                | Technology                                                                                                    |
| -------------------- | ------------------------------------------------------------------------------------------------------------- |
| Frontend (`client/`) | React, Vite, React Router, Tailwind CSS, FullCalendar, React-Leaflet + OpenStreetMap, Socket.IO client, Axios |
| Backend (`server/`)  | Node.js, Express, Mongoose, JWT (HTTP-only cookies), bcrypt, express-validator, Socket.IO, Multer             |
| Database             | MongoDB Atlas                                                                                                 |
| File storage         | Amazon S3 (public bucket for photos, private encrypted bucket for ID documents)                               |
| Payments             | eSewa ePay v2 (test environment)                                                                              |
| Testing              | Jest, Supertest, mongodb-memory-server (server); Vitest, React Testing Library (client); Cypress (end-to-end) |
| CI                   | GitHub Actions: lint, test and build on every push and pull request                                           |

## Project structure

```
yatri-sathi/
├── .github/workflows/ci.yml   # CI pipeline
├── client/                    # React + Vite frontend
│   └── src/
│       ├── components/ui/     # Button, Input, Badge, Card, Modal (accessible base components)
│       ├── lib/api.js         # Axios instance (/api)
│       ├── pages/
│       └── index.css          # Tailwind + design tokens (colours, fonts)
├── server/                    # Express REST API + Socket.IO
│   ├── src/
│   │   ├── app.js             # Express app (used by index.js and tests)
│   │   ├── index.js           # Starts the server
│   │   ├── config/  controllers/  middleware/  models/  routes/  services/  utils/
│   ├── tests/
│   └── .env.example
└── docs/
    └── database-design.md     # ERD, field visibility, indexes
```

## Getting started

### Prerequisites

- [Node.js](https://nodejs.org/) **22 LTS or newer** (Vite needs Node 20.19+ or 22.12+)
- npm (bundled with Node.js)
- [Git](https://git-scm.com/)
- A [MongoDB Atlas](https://www.mongodb.com/atlas) cluster, or a local MongoDB instance (backend only)

Check your versions:

```bash
node -v
npm -v
```

### 1. Clone the repository

```bash
git clone https://github.com/np03cs4s250020-jpg/yatri-sathi.git
cd yatri-sathi
```

### 2. Install dependencies

The frontend and backend are separate npm projects, so install each one:

```bash
cd client
npm install

cd ../server
npm install
```

### 3. Configure environment variables

The backend reads its settings from `server/.env`. This file is git-ignored and must **never** be committed. Copy the template and fill in real values:

```bash
cd server
cp .env.example .env
```

At minimum, set `MONGODB_URI` (your MongoDB Atlas connection string) and `JWT_SECRET`.

### 4. Run the app

Start the backend and the frontend in two terminals:

```bash
# Terminal 1
cd server
npm run dev        # http://localhost:5050
```

```bash
# Terminal 2
cd client
npm run dev        # http://localhost:5173
```

Open http://localhost:5173. The home page shows **API: connected** when the frontend can reach `GET /api/health` (Vite forwards `/api` requests to port 5050).

### Scripts

**Client** (`client/`)

| Command           | What it does                                         |
| ----------------- | ---------------------------------------------------- |
| `npm run dev`     | Start the Vite dev server with hot reload            |
| `npm test`        | Run component tests (Vitest + React Testing Library) |
| `npm run lint`    | Run ESLint                                           |
| `npm run format`  | Format code with Prettier                            |
| `npm run build`   | Build the production bundle into `client/dist/`      |
| `npm run preview` | Serve the production build locally                   |

**Server** (`server/`)

| Command              | What it does                                                                                               |
| -------------------- | ---------------------------------------------------------------------------------------------------------- |
| `npm run dev`        | Start the API with nodemon (restarts on changes)                                                           |
| `npm start`          | Start the API                                                                                              |
| `npm test`           | Run unit and API tests (Jest + Supertest, in-memory MongoDB)                                               |
| `npm run lint`       | Run ESLint                                                                                                 |
| `npm run format`     | Format code with Prettier                                                                                  |
| `npm run seed:admin` | Create the admin account from `ADMIN_EMAIL` / `ADMIN_PASSWORD` in `.env` (run again to reset its password) |

## Deploying to Render (free)

`render.yaml` describes one free web service. It builds the React client, then runs the API, and the API also serves the built client (`SERVE_CLIENT=true`). The site, the API and the auth cookie therefore share one domain.

1. In MongoDB Atlas, open **Network Access** and allow `0.0.0.0/0`. Render's free plan has no fixed IP address.
2. In Render, choose **New → Blueprint** and pick this repository. Render reads `render.yaml`.
3. Fill in the values it asks for: `MONGODB_URI`, `CLOUDINARY_URL`, `BREVO_API_KEY`, and `CLIENT_URL` (the service's own `https://….onrender.com` address). Render generates `JWT_SECRET` and `TWO_STEP_SECRET`.
4. Create the admin account by running `npm run seed:admin` locally, with `MONGODB_URI` pointing at the same database.

Every push to `main` redeploys. A free service sleeps after 15 minutes without traffic, and the first visit after that takes about a minute.

## Accounts and roles

Visitors can sign up as a **traveller**, **cultural host** or **trekking guide**. The **admin** account is created only with `npm run seed:admin`, never through sign-up.

| Endpoint                                | Who                  | What it does                                                  |
| --------------------------------------- | -------------------- | ------------------------------------------------------------- |
| `POST /api/auth/register`               | Anyone               | Create an account and email a 6-digit code                    |
| `POST /api/auth/login`                  | Anyone               | Check the password; sign in, or ask for a code (rate-limited) |
| `GET /api/auth/two-step/challenge`      | Pending sign-in      | What the code page needs (method, masked email, resend wait)  |
| `POST /api/auth/two-step/verify`        | Pending sign-in      | Check an email, authenticator app or backup code; sign in     |
| `POST /api/auth/two-step/resend`        | Pending sign-in      | Email a new code (once every 30 seconds)                      |
| `POST /api/auth/logout`                 | Anyone               | Sign out                                                      |
| `GET /api/auth/me`                      | Signed in            | The current user                                              |
| `GET /api/auth/two-step`                | Signed in            | Two-step status                                               |
| `POST /api/auth/two-step/setup`         | Signed in            | Start turning it on: email code, or app secret + QR code      |
| `POST /api/auth/two-step/setup/confirm` | Signed in            | Confirm with the first code; returns 10 backup codes once     |
| `POST /api/auth/two-step/backup-codes`  | Signed in (password) | Replace the backup codes                                      |
| `POST /api/auth/two-step/disable`       | Traveller (password) | Turn two-step off                                             |
| `GET /api/admin/summary`                | Admin                | User counts and what is waiting in each queue                 |
| `GET /api/admin/verifications`          | Admin                | Verification requests by status, waiting ones oldest first    |
| `GET /api/admin/verifications/:id`      | Admin                | One request; add `/documents/:kind` for a 5-minute link       |
| `PATCH /api/admin/verifications/:id`    | Admin                | Approve, or reject with a reason                              |
| `GET /api/admin/users`                  | Admin                | Search by name or email, filter by role or suspended          |
| `PATCH /api/admin/users/:id/suspension` | Admin                | Suspend or reactivate an account                              |
| `GET /api/verification/me`              | Host, guide          | Their own verification status and licence expiry              |
| `POST /api/verification`                | Host, guide          | Send an ID, a guide licence or a renewed licence              |
| `GET /api/hosts/:id`                    | Anyone               | A host's or guide's public profile                            |

The session is a JWT in an HTTP-only, Secure, SameSite cookie. Protected endpoints use the `requireAuth` and `requireRole(...)` middleware in `server/src/middleware/auth.middleware.js`.

### Verification and badges

- Hosts send their ID and guides also send their licence. Documents go to private storage; admins open them through links that stop working after 5 minutes.
- Each request is decided once. The admin who decided and the time are saved, and a rejection always has a reason that the host or guide can read.
- An approved host shows **Verified host** and an approved guide **Licence verified** with the expiry month. The licence number and the documents are never public.
- A guide's badge is checked on every read against the last licence an admin approved. It disappears the day after that licence expires (Nepal time). From 30 days before, the guide is reminded and can send a renewed licence; the badge stays while the renewal is reviewed, until the old licence expires.
- Suspending an account signs the person out everywhere, refuses their sign-in and hides their profile and listings. Reactivating restores the listings that were live. Admins can't suspend themselves or each other.

### Two-step sign-in

- **Sign-up** sends a 6-digit code to the email address. The account is signed in only once the code is entered, and the email is then marked as confirmed.
- **Sign-in** asks for a code when the email is not confirmed yet, when the person has turned two-step on, and always for hosts, guides and admins. The session cookie is set only after the code is accepted.
- Codes come by **email** or from an **authenticator app** (TOTP, RFC 6238, with a QR code). The app secret is stored encrypted (AES-256-GCM). **Backup codes** work once each and only their hashes are stored.
- Emailed codes are hashed, single-use and last 10 minutes. After 5 wrong codes the code stops working for 15 minutes (or until a new one is sent), and the lock is logged. A new code can be sent every 30 seconds.
- **Trust this device for 30 days** sets a signed HTTP-only cookie; changing two-step settings makes every trusted device ask again.
- Hosts, guides and admins without two-step get `403 { code: "TWO_STEP_SETUP_REQUIRED" }` from role-protected endpoints, and the app sends them to **Sign-in and security** first.
- Email is sent from `yatrisathi.app@gmail.com`. `EMAIL_DRIVER=brevo` sends it through Brevo's HTTPS API (`BREVO_API_KEY`), which works on hosts that block SMTP ports. `EMAIL_DRIVER=smtp` uses any SMTP server (`SMTP_*`). In development without a driver, the email (with the code) is printed in the API console.

### Password reset

- **Forgot it?** on the sign-in page leads to `/forgot-password`. `POST /api/auth/forgot-password` always gives the same answer, sent before any lookup, so it never shows whether an account exists. At most one link per person every 30 seconds; requests are also rate-limited per IP address.
- The emailed link is `/reset-password#token=…`. The token is random (256 bits), only its hash is stored, it works for 30 minutes and once, and only the newest link works. Being after `#`, it never reaches a server log or a `Referer` header.
- Saving a new password (at least 8 characters with a number, not the current one) signs the account out on every other device and turns off trusted devices, then signs in. Accounts with two-step sign-in still enter their code. A "Your password was changed" email follows.

### Profile photos

- `PUT /api/users/me/avatar` takes one `photo` (JPG, PNG or WebP, up to 5 MB) and `DELETE /api/users/me/avatar` removes it.
- The file's real bytes are checked, not just its name or content type. Every photo is re-encoded as a 512 px square WebP, which also removes EXIF data such as the GPS location phones add.
- `STORAGE_DRIVER=local` (the default) keeps photos in `server/uploads/` (git-ignored), served at `/uploads`. `STORAGE_DRIVER=s3` puts them in `S3_PUBLIC_BUCKET`, optionally served through `S3_PUBLIC_URL` (for example CloudFront). `STORAGE_DRIVER=cloudinary` uploads them to Cloudinary using `CLOUDINARY_URL`, under `CLOUDINARY_FOLDER`. A replaced or removed photo is deleted.

## Design system

Colours and fonts are Tailwind tokens defined in `client/src/index.css` (Tailwind's default palette is switched off), so you write `bg-midnight`, `bg-laliguras`, `bg-marigold`, `bg-mist`, `text-slate`, `text-glacier`, `font-display` and so on. Fonts are Bricolage Grotesque (headings), Geist (text) and Anek Devanagari (Nepali). Sathi, the logo, is in `client/src/components/brand/`; base components live in `client/src/components/ui/`. They use real buttons and labels, 44px touch targets and a visible marigold focus outline, and a test checks that every text/background colour pair meets the WCAG AA 4.5:1 contrast ratio. Photos are temporary images from Wikimedia Commons (CC BY-SA), credited in the footer.

## Database design

See [docs/database-design.md](docs/database-design.md) for the ERD, which fields are private and the indexes.

## Author

**Srijan Pokhrel**, Herald College Kathmandu
