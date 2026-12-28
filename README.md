# Nexora Build AI

**Build Anything. Secure Everything.** — project vision

Nexora Build AI is an experimental, local-first development workspace for creating and reviewing websites and small web applications from natural-language briefs. It combines lightweight project compilers, optional AI-assisted source proposals, versioned review and bounded security checks.

> **Development preview:** Nexora is not production-ready. Generated/imported source remains inert during review; general execution isolation, unrestricted generation, independent security assurance and production publishing are not available. Use synthetic data and trusted local tooling only.

## What you can explore

- Website, PWA, Tasks, Records and Desk template workflows.
- Multi-file source proposals, scoped changes, comparison and version restoration.
- Optional local or configured cloud model adapters with explicit request controls.
- Bounded specialist workflows and recorded review evidence.
- Passive Guard source checks, supported repairs and retesting.
- Signed, version-specific evidence and ZIP export for source inspection.

The broader autonomous software factory is a roadmap, not a list of completed features.

## Quick start

Requirements: a trusted Node.js 24 runtime and a local development checkout. The template workflow needs no paid service or bundled AI model.

```sh
node --version
npm start
```

Open http://127.0.0.1:3787. Register a disposable local account with a unique password, then explore a template or the source review example. Stop the server with Ctrl+C. Do not expose the studio to the public internet or execute unfamiliar exported code.

For Windows launcher setup, configuration, optional AI providers, exact scope of previews and backup instructions, read [the development guide](DEVELOPMENT.md). See [.env.example](.env.example) for configuration names; do not commit actual credentials.

## Verification

```sh
npm test
```

Use a disposable checkout, synthetic data, and keep the required loopback ports free (see DEVELOPMENT.md). The test record dated 2026-12-14 documents 53 passing automated tests and browser checks for the corresponding earlier development state. These are historical results, not a fresh test run or production certification. The installed small model did not pass the six full-project benchmark briefs.

- [Recorded test results](TEST_RESULTS.md)
- [Coding benchmarks](benchmarks/README.md)
- [Security boundaries and limitations](SECURITY_STATUS.md)

## Documentation

| Document | Purpose |
| --- | --- |
| [Development guide](DEVELOPMENT.md) | Original detailed setup, workflows and historical notes |
| [Architecture](ARCHITECTURE.md) | Components and design boundaries |
| [Project state](PROJECT_STATE.md) | Current checkpoint and known gaps |
| [Roadmap](TASKS.md) | Open engineering priorities |
| [Changelog](CHANGELOG.md) | Development history |
| [Contributing](CONTRIBUTING.md) | Development and review workflow |
| [Security policy](SECURITY.md) | Responsible vulnerability reporting |

## Project status and license

This repository is in development. The proposed original project source is licensed under the [MIT License](LICENSE); third-party materials retain their own terms (see [third-party notices](THIRD_PARTY_NOTICES.md)). Release scope, privacy and third-party rights must be verified before changing visibility. See [release readiness](OPEN_SOURCE_READINESS.md).

