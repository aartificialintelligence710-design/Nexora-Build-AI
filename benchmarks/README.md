## Evaluating a future local coding model

The reusable runner accepts only an explicitly configured local profile. Example for a trusted, already installed model named coder with LOCAL_CODING_MODEL set to coder and a compatible endpoint on loopback port 1234:

```powershell
node coding-benchmark.js "Local compatible/coder" direct Inventory --screenshots
node coding-benchmark.js "Local compatible/coder" team --screenshots
```

Use an actual local model ID. For Ollama, configure OLLAMA_CODING_MODEL and use the matching Ollama/model ID. Omit the brief name to run all six. Quote the two-word brief name `"Real estate"`. The screenshot option requires a sandbox-capable Chrome and Playwright on NODE_PATH. Direct mode caps requests at two per case. Team mode caps at fourteen. Each case is saved as inert JSON in a fresh ignored releases directory before any optional screenshot attempt. Traffic is restricted by the model adapter to the selected loopback endpoint. No studio account, subscription, project execution or cloud provider is used. The installed lightweight alias is refused.

Compare summary.json, the per-case evidence, actual text files and images against all acceptance criteria. Failed cases or missing requested projections exit nonzero. A zero exit means the requested drafts and optional projections were collected. It grants no functional, visual or security acceptance.

# Six coding briefs on the installed CPU model

2026-12-14 · Qwen2.5 0.5B · local llama.cpp b13171 · synthetic inputs only

**No complete project was produced.** Five structured responses contained file descriptions like `index.html content` and one was malformed or incomplete. Validation rejected all six. Each structured request had a 1,300-token output cap under the installed 2,048-token runtime context. These results describe this configuration. They cannot establish how a larger model or a longer context would perform.

The separate diagnostic requested HTML and CSS one file at a time, up to 1,050 tokens per file. All six HTML responses terminated. Four stylesheets hit the limit. The screenshots below are offline Chrome projections of these partial results, including the unfinished styles. No templates were substituted. No external assets, scripts, services, dependency installs or project tests ran. A static projection can omit content or differ from the eventual application.

| Brief and intended outcome | Evidence from source and visual inspection | Mobile / desktop |
| --- | --- | --- |
| Fashion · product detail, sizes, persistent cart, checkout review, editorial imagery and a mobile grid | Numbered lists replace products and selections. No cart state, payment review or product detail. No photography or grid. Truncated CSS and an unresolved fragment. | [375](Fashion/375.png) · [1366](Fashion/1366.png) |
| Real estate · budget and location filters, listing details and validated viewing requests, gallery and visible prices | Generic paragraphs link to sections. No search fields, listing pages, viewing form, gallery or prices. Truncated CSS. | [375](Real%20estate/375.png) · [1366](Real%20estate/1366.png) |
| SaaS · authenticated workspace, role checks, durable plans and usage, labeled charts and compact mobile navigation | Feature descriptions only. No interactive controls, roles, persistence or analytics. Navigation text disappears at mobile width without a replacement control. | [375](SaaS/375.png) · [1366](SaaS/1366.png) |
| Portfolio · filtering, case study pages and validated contact, asymmetric hierarchy and reduced motion | Three repeated descriptions, generic read-more links and no linked case study files. No filtering or form. Repeated single-column sections with no distinct art direction or reduced-motion handling. Unresolved fragment and new-window policy concern. | [375](Portfolio/375.png) · [1366](Portfolio/1366.png) |
| Restaurant · seasonal menu filters, date and party size, availability response, warm editorial design and readable mobile menu | A menu and date/time inputs exist. No party size, filter or availability logic. All five controls and the menu disappear in the phone projection. Truncated CSS. | [375](Restaurant/375.png) · [1366](Restaurant/1366.png) |
| Inventory · roles, transactional SQL movements, validated API, alerts and tests, usable table with visible warning states | Three static tables with sample records. Edit and Delete are labels. No server, schema, role enforcement, alerts or tests. The phone view overflows by 21 px and clips the rightmost column. Truncated CSS. | [375](Inventory/375.png) · [1366](Inventory/1366.png) |

## Originality and security

The diagnostic HTML files differ byte-for-byte. Real estate and SaaS have identical sets of three-tag sequences (Jaccard similarity 1). Fashion and real estate visibly reuse a dark header, centered list navigation and light content card. Unique hashes alone are weak evidence of originality. The scripts and stylesheets referenced by the files were never fetched. The independent static pass flagged unpinned external scripts on five pages. All six lack confirmed referrer and content policies. All six remain blocked. Absence of horizontal overflow elsewhere does not establish visual acceptance. None of the functional journeys was verified.

[Machine-readable evidence](results.json) includes exact inputs, output hashes, rejection reasons, per-file sizes, checks, findings, comparison scores and screenshot digests. The inert model envelopes remain in ignored local release folders. From the repository root with the verified runtime already listening, use `node coding-sample.js` and then `node coding-focused.js` for a new sample. With Playwright on NODE_PATH and a sandbox-capable Chrome, use `node coding-evaluate.js code-UUID focused-UUID` with the actual output directory names. Re-evaluation requires no model calls. The benchmark runner is deliberately scoped to this model and these synthetic briefs.
