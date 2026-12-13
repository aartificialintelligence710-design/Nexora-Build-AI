# Nexora Build AI · local development build 0.2
## Shan ke liye startup
1. ZIP ko Extract All karein. Node.js 24 LTS https://nodejs.org se install karein. Test version 24.24.0 tha. npm install ki zaroorat nahi.
2. Windows par Start-Nexora.cmd double-click karein. Ya folder mein PowerShell khol kar node server.js chalayein. Window khuli rakhein.
3. Chrome mein http://127.0.0.1:3787 kholein. Get started se local account banayein. Unique 12+ character password rakhein. Email verify ya password reset abhi nahi hota.
4. New project mein naam, template aur brief likhein. Website ke liye “A green bakery cafe in Dargai” try karein. Template mode text ko seedha page par rakhta hai. Code tab mein file badlein aur switch se pehle Save & check dabayein.
5. Passport mein findings aur incomplete checks dekhein. Print / PDF se Save as PDF choose karein. Versions se purana snapshot restore hota hai. ZIP download production approval nahi hai.
6. Guard mein sirf apni authorized text files dein. Secrets pehle hata dein. Import aur edits database mein rehte hain. Ek flat ZIP (120 KB tak) bhi chalegi. Nested folders aur repository links supported nahi hain.
7. Account mein plan badalna sirf local simulation hai. Koi payment nahi. Ctrl+C se server band karein.

## Exports
Extract into a separate folder. Review code first. Open a generated Website's index.html locally. For Tasks, run node start.cjs there and visit http://127.0.0.1:4090. This is a local single-user task list. Complete removes a task. For PWA use a dedicated localhost static server with only its exported files, load once online, then test offline. Never serve the studio directory as static files. Do not execute unreviewed imports.
## Configuration
See .env.example. Set PowerShell variables before node server.js. To enable founder access register locally, verify your own numeric ID under Account, stop the server, set $env:ADMIN_ID to that number as a string and restart. Unset when finished. Protect OS access. For optional local copywriting set $env:OLLAMA_MODEL to an installed local model name with Ollama listening at 127.0.0.1 port 11434. Only use a trusted local model. Select the checkbox per creation. A failed inference produces an error. Retry without AI. No API key required.
## Backup
Stop server. Run node backup.js save studio-01.bak and protect the backup as sensitive. To recover, move the current studio.db and its sidecars to a separate safe folder first. Run node backup.js restore studio-01.bak then restart. Restore refuses to overwrite an existing database. Verify projects and operator identity before re-enabling admin.
## Costs
No platform charge, installed third-party runtime packages or hosted services needed for the local template path. Hardware, power and connectivity are yours. Local inference may exceed a 4 GB laptop's capacity. Public hosting, monitoring, email, audits and paid inference are unpriced and disabled.
## Development
Use Node 24.24.0. Run node --test tests.js checks.test.js with 3891 and 4090 free. Optional node browser.cjs requires Playwright resolvable by Node, Chrome and port 3894. No browser dependency is bundled. Read ARCHITECTURE.md, SECURITY_STATUS.md and TASKS.md before changes. BRIEF.md is the requested scope, not a feature list. If a bundle is included, git clone history.bundle nexora-dev recovers the source history.

## Version 0.2
Use a separate extracted folder. Keep your old copy. To migrate local accounts, stop both studios and back up the old database using node backup.js save studio-old.bak. Copy that backup into the new folder and run node backup.js restore studio-old.bak before the first launch. The schema adds events and indexes at startup. Use Activity → Run checks again to get new evidence on old projects.
Records: select Records and describe stock inventory or appointment booking. Export and extract into a fresh folder for every schema. From there run node start.cjs and visit http://127.0.0.1:4090. Stop other generated apps on that port first. Each Records app uses records.db in its own directory. No automatic migration between generated schemas. The preview is static. Only use synthetic data for testing.
For a local compatible chat endpoint at 127.0.0.1:1234/v1/chat/completions set $env:LOCAL_MODEL to the installed model name before startup. This takes precedence over OLLAMA_MODEL. Account → Test connection sends a fixed prompt. Enable inference separately per brief. AI can propose headings, sections, palette, layout and typed form fields. Template generation uses fixed capabilities. Regeneration replaces manual edits in a new version.
Account → Change password signs out every session. Recent activity records a limited local history. Back up before changes. No email recovery or identity verification.
Run node records-browser.cjs separately from other tests. As with browser.cjs this requires Playwright plus Chrome. See SECURITY_STATUS.md for optional QA_IMAGE setup.
