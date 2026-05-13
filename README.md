<p align="center">
  <img src="public/brand/logo.png" alt="ChessArbiter logo" width="120" />
</p>

<h1 align="center">ChessArbiter</h1>

<p align="center">
  FIDE-compliant chess tournament management, for clubs and arbiters.
</p>

<p align="center">
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-blue.svg"></a>
  <img alt="Version" src="https://img.shields.io/badge/version-0.1.0-informational">
  <img alt="Build" src="https://img.shields.io/badge/build-not%20wired-lightgrey">
  <img alt="Node" src="https://img.shields.io/badge/node-%3E%3D20.0.0-43853d">
</p>

---

## Screenshots

Screenshots of the dashboard, tournament view, and exports will live in
[`docs/screenshots/`](docs/screenshots/). The folder is a placeholder for the
initial release — see [`docs/screenshots/SCREENSHOTS-TODO.md`](docs/screenshots/SCREENSHOTS-TODO.md).

## Features

- Swiss pairing engine and Round Robin pairing engine.
- FIDE tiebreaks: Buchholz, Sonneborn-Berger, progressive, wins, direct encounter.
- Exports: TRF16 (FIDE rating submission), PGN, HTML tournament report.
- Fair Play module: incident logging, acceptance tracking, dedicated report.
- CSV import for player rosters.
- Per-tournament user roles (chief arbiter, deputy, organizer).
- Local-first: SQLite on disk, no external services required to run.

## Quick start

### Prerequisites

- Node.js 20 or newer
- npm 10 or newer

### Install

```bash
git clone https://github.com/deox420/chess-arbiter-fide-main.git
cd chess-arbiter-fide-main

# Frontend
npm install

# Backend
cd server
npm install
cd ..
```

### Configure environment

Copy the example env files and adjust if needed:

```bash
cp .env.example .env
cp server/.env.example server/.env
```

See [`.env.example`](.env.example) and [`server/.env.example`](server/.env.example)
for the full list of variables.

### Run

In one terminal, start the backend:

```bash
cd server
npm run dev
```

In a second terminal, start the frontend:

```bash
npm run dev
```

By default the frontend runs on `http://localhost:5173` and talks to the
backend on `http://localhost:4000`.

## Project structure

```
.
├── public/              static assets (brand, favicons, manifest)
├── src/                 React frontend (Vite)
│   ├── api/             client-side API wrappers
│   ├── components/      UI components
│   ├── pages/           top-level routes
│   └── lib/             shared utilities
├── server/              Express backend
│   └── src/
│       ├── routes/      HTTP routes
│       ├── services/    pairings, tiebreaks, exports
│       ├── middleware/  auth and request plumbing
│       └── db.js        SQLite setup
├── docs/                docs, screenshots
└── package.json
```

## FIDE compliance

The pairing and scoring code targets the **FIDE Handbook C.04.1** rules for
Swiss tournaments, the TRF16 specification for rating-submission files, and the
common FIDE tiebreak set (Buchholz, Sonneborn-Berger, direct encounter,
progressive). See [Known limitations](#roadmap) below for the honest state of
external validation.

## Roadmap

- Automated test suite (currently none).
- Validation of TRF16 output against a real FIDE-rated submission.
- Multi-user authentication (the backend currently injects a single local admin).
- Persisted import history and audit log for arbiter actions.
- Optional dark mode polish for printed exports.

## Contributing

Contributions are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for clone /
install / dev-run instructions, code style, and the commit and PR conventions
used in this repo.

## License

[MIT](LICENSE) © 2026 deox420
