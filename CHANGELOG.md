# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog 1.1.0](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.1.0] - 2026-05-14

First public release.

### Highlights

- Backend rewritten on Express + SQLite, replacing the previous base44-backed prototype.
- FIDE Swiss and Round Robin pairing engines targeting Handbook C.04.1.
- TRF16, PGN, and HTML tournament reports generated server-side.
- Fair Play module with incident logging, acceptances, and a dedicated report.
- Branded UI redesign with logo, favicons, and a consistent visual system.

### Added

- **Backend** — Express server, SQLite via `better-sqlite3`, modular routes
  (`tournaments`, `players`, `matches`, `fair_play_*`, `tournament_users`,
  `arbiter_logs`, `functions`), local-admin auth middleware.
- **FIDE logic** — Swiss pairings, Round Robin pairings, recomputed tiebreaks
  (Buchholz, Sonneborn-Berger, progressive, wins, direct encounter).
- **Exports** — TRF16 generator, PGN generator, HTML tournament report,
  dedicated Fair Play report.
- **Imports** — CSV player import.
- **Frontend** — Dashboard, tournament list, tournament detail pages; players
  panel wired to the backend; role-aware UI for tournament users.
- **Branding** — Logo, favicons, web manifest, brand colors and typography
  applied across the app.
- **Repo hygiene** — `.gitignore`, `.gitattributes`, `.editorconfig`,
  `.env.example` files for both frontend and backend.
- **Docs** — README, CONTRIBUTING, CODE_OF_CONDUCT, SECURITY, MIT LICENSE.

### Known limitations

- No automated tests yet.
- TRF16 output has been validated against synthetic samples, not yet against an
  official FIDE-rated event submission.
- Single-user auth only; multi-user use requires a proper auth layer.
- Screenshots in `docs/screenshots/` are placeholders for this release.

[Unreleased]: https://github.com/deox420/chess-arbiter-fide-main/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/deox420/chess-arbiter-fide-main/releases/tag/v0.1.0
