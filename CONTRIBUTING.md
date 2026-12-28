# Contributing to Nexora Build AI

Nexora is an experimental local development studio. Contributions to the original project are welcome under the [MIT license](LICENSE). Preserve existing notices and document any new dependency or asset in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## Getting started

- Start with the [installation guide](INSTALL.md), [development guide](DEVELOPMENT.md), [architecture](ARCHITECTURE.md) and [security boundaries](SECURITY_STATUS.md).
- Use Node.js 24 and an isolated development checkout. Do not copy the founder's databases, keys, backups or private models.
- Use synthetic fixtures and keep the studio on loopback. Never execute unreviewed generated or imported project source.
- Set up only explicitly authorized optional services. Do not perform paid requests or live payment tests as part of a contribution.

## Bugs and proposals

For ordinary bugs, open an issue when repository access permits. Include the version or commit, environment, exact steps, expected and actual behavior, and a minimal synthetic reproduction. Redact credentials, private source and personal data. Report security issues privately using [SECURITY.md](SECURITY.md).

## Pull requests

1. Create a focused branch from the current default branch.
2. Explain the problem, scope, behavior changes and limitations.
3. Add or update relevant tests. Run `node --test --test-concurrency=2 tests.js *.test.js` with the [test ports](INSTALL.md#run-the-checks) free. Include the Node version and test summary.
4. For UI changes, follow the disposable browser checks in DEVELOPMENT.md and include safe screenshots where helpful.
5. Update relevant docs and disclose checks that could not run. Never represent fixture-based or historical results as a current production security audit.
6. Check `git diff --cached` and the author email on each commit before pushing. Exclude local accounts, signing keys, paid provider settings, backups and personal screenshots. Submit the PR for maintainer review. Include only code and assets you have the right to contribute.

Keep generated source inert, preserve existing user data, and do not weaken the deployment gate. Read [AGENTS.md](AGENTS.md) and [RESUME.md](RESUME.md) before working on the active development checkout.
