# Contributing to ChessArbiter

Thanks for your interest in ChessArbiter. This document covers how to set up a
development environment, the code style we follow, and what we expect in pull
requests.

## Getting started

### Prerequisites

- Node.js 20 or newer
- npm 10 or newer
- Git

### Clone and install

```bash
git clone https://github.com/deox420/chess-arbiter-fide-main.git
cd chess-arbiter-fide-main

# Frontend deps
npm install

# Backend deps
cd server
npm install
cd ..
```

### Configure environment

```bash
cp .env.example .env
cp server/.env.example server/.env
```

Edit the values if your ports or paths differ from the defaults.

### Run in development

In one terminal:

```bash
cd server
npm run dev
```

In a second terminal:

```bash
npm run dev
```

## Code style

- 2-space indentation, LF line endings, UTF-8 (enforced via `.editorconfig`
  and `.gitattributes`).
- Prefer small, focused modules.
- No dead code, no commented-out blocks left behind in commits.
- Comment only where the *why* is non-obvious; let names carry the *what*.

## Commit convention

We use [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/).
Examples:

```
feat(pairings): handle odd-player byes for last round
fix(trf16): pad player IDs to 4 digits per spec
docs(readme): clarify backend prerequisites
chore(deps): bump express to 4.21.2
```

Common types: `feat`, `fix`, `docs`, `chore`, `refactor`, `test`, `style`,
`perf`, `build`, `ci`.

## Branch naming

- `feat/<short-description>` for new features
- `fix/<short-description>` for bug fixes
- `docs/<short-description>` for documentation only
- `chore/<short-description>` for housekeeping

Branch off `main`.

## Pull request checklist

Before opening a PR, please confirm:

- [ ] The branch is rebased on the latest `main`.
- [ ] Commit messages follow Conventional Commits.
- [ ] No `node_modules/`, `dist/`, `.env`, or `*.db` files are staged.
- [ ] No secrets in code, config, fixtures, or commit messages.
- [ ] The PR description explains what changed and why.
- [ ] If the change is user-facing, `CHANGELOG.md` under `[Unreleased]` is
      updated.

## Reporting bugs

Open a GitHub issue with steps to reproduce, expected behavior, and the
actual behavior. Include the FIDE rule reference if the bug is in pairing or
scoring logic.

## Security issues

Do **not** open public issues for security vulnerabilities. See
[SECURITY.md](SECURITY.md) for the responsible disclosure process.
