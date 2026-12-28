# Source release checklist

Use this list for each candidate. Record the commit and results in the corresponding release review. The [December review](PUBLIC_RELEASE_REVIEW.md) covers the original open-source preparation.

1. Compare the candidate with the default branch. Check all reachable commits, refs, tags, pull requests, attachments, release assets and workflow logs. Review author metadata, images, examples and planning notes for disclosure.
2. Resolve credential findings before publication. Revoke any exposed secret, review its use and agree on a history remediation plan with the owner. Keep local databases and signing material out of Git.
3. Verify the [license](LICENSE), [notices](THIRD_PARTY_NOTICES.md), attribution and contributor rights. Obtain approval for the intended scope.
4. Follow [INSTALL.md](INSTALL.md) in a clean checkout. Record test versions, failures and unsupported checks in [TEST_RESULTS.md](TEST_RESULTS.md). Keep project execution restrictions and the deployment gate in place.
5. Review [private reporting instructions](SECURITY.md). Confirm the public repository, default branch, license and documentation using an unauthenticated session after publication.
6. Record changes in the changelog. Track unresolved issues and release only versions that have actually been tested.
