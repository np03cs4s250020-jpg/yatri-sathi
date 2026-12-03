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

## Accounts and roles

Visitors can sign up as a **traveller**, **cultural host** or **trekking guide**. The **admin** account is created only with `npm run seed:admin`, never through sign-up.

| Endpoint                  | Who       | What it does                               |
| ------------------------- | --------- | ------------------------------------------ |
| `POST /api/auth/register` | Anyone    | Create an account and sign in              |
| `POST /api/auth/login`    | Anyone    | Sign in (failed attempts are rate-limited) |
| `POST /api/auth/logout`   | Anyone    | Sign out                                   |
| `GET /api/auth/me`        | Signed in | The current user                           |
| `GET /api/admin/summary`  | Admin     | User counts and verification queue         |

The session is a JWT in an HTTP-only, Secure, SameSite cookie. Protected endpoints use the `requireAuth` and `requireRole(...)` middleware in `server/src/middleware/auth.middleware.js`.

## Design system

Colours and fonts are Tailwind tokens defined in `client/src/index.css`, so you write `bg-crimson`, `text-blue`, `bg-marigold`, `text-muted`, `font-display` and so on. Base components live in `client/src/components/ui/`. They use real buttons and labels, 44px touch targets and visible focus rings, and a test checks that every text/background colour pair meets the WCAG AA 4.5:1 contrast ratio.

## Database design

See [docs/database-design.md](docs/database-design.md) for the ERD, which fields are private and the indexes.

## Author

**Srijan Pokhrel**, Herald College Kathmandu
