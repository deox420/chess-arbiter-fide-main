# Security Policy

## Supported versions

| Version | Supported          |
| ------- | ------------------ |
| 0.1.x   | :white_check_mark: |
| < 0.1   | :x:                |

Until the project reaches `1.0.0`, only the latest `0.x` minor line receives
security fixes.

## Reporting a vulnerability

Please report security issues privately. Do **not** open a public GitHub
issue for a suspected vulnerability.

- Email: `security@chessarbiter.invalid` *(placeholder — replace with a real
  contact address before publishing)*

Include:

- A description of the issue and its potential impact.
- Steps to reproduce, ideally with a minimal repro case.
- Affected version, commit, or branch.
- Your preferred contact channel for follow-up.

## Disclosure timeline

- We aim to acknowledge new reports within **5 business days**.
- A fix or mitigation plan will typically be communicated within **30 days**
  of acknowledgement.
- Coordinated public disclosure target: **90 days** from the initial report,
  or sooner if a fix is shipped and users have had time to upgrade.

If you need to share a long timeline because of complexity or coordination,
say so in your initial report and we will agree on a schedule.

## Out of scope

- Issues that require physical access to the user's machine.
- Denial-of-service caused by sending the local server enormously large
  inputs in a single-user local context.
- Vulnerabilities in third-party dependencies that already have a public CVE
  and a published upstream fix — please open a normal PR or issue to bump
  the affected dependency.
