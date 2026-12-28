# Open-source release readiness (maintainer checklist)

This is a preparation document, not a license, release announcement, audit, or claim of eligibility for any grant.

## Publication blockers

- [ ] Owner confirms release scope (entire product or standalone component), licensing rights, and selected open-source license.
- [ ] Review the entire Git history, branches, tags, PRs, issues, release artifacts and workflow logs for credentials, private data and sensitive business material. Rotate any exposed credentials. A clean current tree is not sufficient.
- [ ] Review private development notes, screenshots, third-party assets, bundled examples, model/runtime terms and attribution before disclosure.
- [ ] Review all source files and current test results. Record the exact commit tested and preserve unresolved security findings.
- [x] Prepare MIT license and third-party notices for original source.
- [ ] Confirm rights and set up a private security-reporting channel.
- [ ] Obtain explicit owner approval before changing visibility or publishing any component. Keep production deployment disabled.
- [ ] Confirm the public URL is accessible without authentication and that documentation, source and license match the released scope.
- [ ] Publish a genuine versioned release when appropriate; maintain issues, tests and changelog over time.

## Program application

The Codex for Open Source program reviews active maintenance, usage or demonstrated ecosystem importance. A public repository with a license alone does not guarantee approval. Do not invent adoption, contributors, stars, security certifications or release history.

Use the actual public profile URL and the released repository URL. Describe only the maintainer's genuine role and the current project scope, with links to actual evidence. Program: https://openai.com/form/codex-for-oss/

## Current readiness

The repository has a substantial development history and dated test evidence. The owner requested the full original repository and an MIT license is prepared. Keep it private until the remaining disclosure checks are addressed. See [the dated release review](PUBLIC_RELEASE_REVIEW.md). The documentation preparation is not a current full-history secret audit, independent security audit, test rerun or production approval.
