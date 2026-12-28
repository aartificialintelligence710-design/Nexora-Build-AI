# Nexora Build AI

Nexora is a local development studio for reviewing proposed changes to websites and small web apps. Start with a template or a structured source proposal. Compare the files, inspect a static preview, and decide which version to save.

**Development preview** · Node.js 24 · SQLite · [MIT license](LICENSE)

## Try a review in five minutes

The example runs on your machine with Node.js 24. It needs no provider account, model download or package installation.

```sh
git clone https://github.com/aartificialintelligence710-design/Nexora-Build-AI.git
cd Nexora-Build-AI
node server.js
```

1. Open [the local studio](http://127.0.0.1:3787). Register a disposable account using a unique test password.
2. In **Builder**, choose **Open source workspace → Explore an example → Review example portfolio**.
3. Inspect the four pages of [Form & Field](examples/form-field.json). Switch viewport sizes and compare the proposed files.
4. Save a reviewed snapshot or discard the draft. Open **Versions** to compare saved work. Stop the studio with Ctrl+C.

See the [installation guide](INSTALL.md) for Windows setup, test commands, storage and troubleshooting.

## How it works

| Workflow | What happens |
| --- | --- |
| Templates | A brief supplies fields and copy for Website, PWA, Tasks, Records or Desk projects. |
| Source proposals | Import a structured response or configure a model. Select files for a change, compare the proposed edits and confirm each deletion. |
| Review | Guard examines source as data. A restricted preview reconstructs a subset of HTML and CSS. Scripts and active form interactions stay disabled. |
| Evidence | A signed Passport records findings, incomplete checks and the reviewed version. Export the source ZIP for inspection or restore an earlier version. |

**Production deployment is blocked.** A signature identifies a reviewed snapshot. It cannot establish that the project runs correctly or is safe to host. Keep the studio on loopback and use synthetic data. Read the [security boundary](SECURITY_STATUS.md) before importing files or configuring providers.

## Reproduce the checks

```sh
node --test --test-concurrency=2 tests.js *.test.js
```

The suite covers review approval, ownership, version recovery, backup integrity and deployment refusal. [Test results](TEST_RESULTS.md) distinguish local checks from model evaluations. In the [six-brief benchmark](benchmarks/README.md), the small local model produced zero accepted full projects. The screenshots show partial diagnostic outputs.

## Project resources

- [Development guide](DEVELOPMENT.md) and [architecture](ARCHITECTURE.md) cover configuration, provider boundaries and implementation details.
- [Contributing](CONTRIBUTING.md) and [security reporting](SECURITY.md) explain how to propose changes and report problems.
- [Changelog](CHANGELOG.md), [project history](PROJECT_STATE.md) and [open work](TASKS.md) describe milestones and remaining work. [BRIEF.md](BRIEF.md) records the original product goals.
- [Release review](PUBLIC_RELEASE_REVIEW.md) and [release checklist](OPEN_SOURCE_READINESS.md) document the source review process.

The original source and documentation are available under the [MIT license](LICENSE). See [third-party notices](THIRD_PARTY_NOTICES.md) for separate tools and asset provenance.
