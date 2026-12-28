# Contributing to Nexora Build AI

Nexora is an experimental local development studio. Repository access and licensing are determined by the maintainers; this guide does not grant permissions beyond the applicable license.

## Getting started

- Read [README.md](README.md), [DEVELOPMENT.md](DEVELOPMENT.md), [ARCHITECTURE.md](ARCHITECTURE.md) and [SECURITY_STATUS.md](SECURITY_STATUS.md).
- Use Node.js 24 and an isolated development checkout. Do not copy the founder's databases, keys, backups or private models.
- Use synthetic fixtures and keep the studio on loopback. Never execute unreviewed generated or imported project source.
- Set up only explicitly authorized optional services. Do not perform paid requests or live payment tests as part of a contribution.

## Bugs and proposals

For ordinary bugs, open an issue when repository access permits. Include the version or commit, environment, exact steps, expected and actual behavior, and a minimal synthetic reproduction. Redact credentials, private source and personal data. Report security issues privately using [SECURITY.md](SECURITY.md).

## Pull requests

1. Create a focused branch from the current default branch.
2. Explain the problem, scope, behavior changes and limitations.
3. Add or update relevant tests; run `npm test` with the required local ports free.
4. For UI changes, follow the disposable browser checks in DEVELOPMENT.md and include safe screenshots where helpful.
5. Update relevant docs and disclose checks that could not run. Never represent fixture-based or historical results as a current production security audit.
6. Submit the PR for maintainer review. Include only code and assets you have the right to contribute.

Keep generated source inert, preserve existing user data, and do not weaken the deployment gate. Read [AGENTS.md](AGENTS.md) and [RESUME.md](RESUME.md) before working on the active development checkout.
