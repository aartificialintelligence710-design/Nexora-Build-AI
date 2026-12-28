# Security policy

## Supported scope

Nexora Build AI is an experimental local development project, not a production-ready hosting or security certification service. The current development branch is the focus of review; no long-term support or patch service-level commitment is announced.

## Reporting a suspected vulnerability

Open the [Security tab](https://github.com/aartificialintelligence710-design/Nexora-Build-AI/security) and choose **Report a vulnerability** when available. If that option is missing, request a private channel from the maintainer. A public request should say only that you need a private reporting contact.

Provide the affected commit, component, impact, and reproducible steps using synthetic data. Remove secrets and personal information. Do not include production credentials, actual customer data, or third-party targets.

Do not publish exploit details in a public issue. Ordinary non-security bugs can be reported through the issue tracker.

Testing must be limited to systems you own or are explicitly authorized to test. Do not run arbitrary generated/imported code, probe unrelated services, or access other users' data.

## Known limitations

See [SECURITY_STATUS.md](SECURITY_STATUS.md) for the recorded security boundary, [TEST_RESULTS.md](TEST_RESULTS.md) for dated evidence, and [TASKS.md](TASKS.md) for unresolved work. Static checks, signatures, and fixture tests are not independent security audits. General execution isolation and production deployment are not established. Production publishing remains blocked.
