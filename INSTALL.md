# Install and run Nexora Build AI

## Local setup

Install [Node.js 24](https://nodejs.org/) and Git, or extract the repository ZIP to a new folder. Use a current desktop browser. Check the Node version before starting the studio.

```sh
git clone https://github.com/aartificialintelligence710-design/Nexora-Build-AI.git
cd Nexora-Build-AI
node --version
node server.js
```

If you downloaded a ZIP, run the last two commands from the directory containing `package.json`. Windows users can double-click `Start-Nexora.cmd`. Choose one launcher at a time. Node provides the SQLite runtime and the template path uses built-in modules. With npm installed, `npm start` also runs the studio.

Open [127.0.0.1:3787](http://127.0.0.1:3787) and create a disposable account with a unique password of 12–128 characters. Follow the [example review](README.md#try-a-review-in-five-minutes). Keep the terminal open until you finish. Press Ctrl+C to stop.

## Data and configuration

- The default `studio.db` contains local accounts and project data. Protect the database, sidecars, exports and backups. The signing key defaults to `private/passport.pem`. Keep it separate from anything you share.
- Configure environment variables in the launching shell. [.env.example](.env.example) lists settings. The server does not load a dotenv file automatically. Keep credentials outside Git.
- The [development guide](DEVELOPMENT.md) explains backup and restore, optional local models and cloud request budgets. Use a fresh folder for the first run. Back up an existing installation before moving or upgrading it.
- Keep the service bound to loopback. Never serve the checkout as a static directory. Review exported code before any separate use.

## Run the checks

Use an isolated checkout with synthetic data and default settings. Free ports 3891, 3893, 4090, 4092 and 4178 for the Node tests. The browser checks also use 3894, 3896 and 4182. Run the suites sequentially because they reuse ports.

```sh
node --test --test-concurrency=2 tests.js *.test.js
```

The optional browser suite requires Playwright and installed Chrome or Edge. For example, in PowerShell from a clean checkout with npm, install the test runner locally and run the scripts one at a time.

```powershell
npm install --no-save --package-lock=false playwright@1.62.1
node browser.cjs
node journeys.cjs
node records-browser.cjs
node desk-browser.cjs
node source-browser.cjs
node visual-test.js
```

For Edge, set `$env:BROWSER_CHANNEL='msedge'` in a new PowerShell session and rerun the four scripts from `journeys.cjs` through `source-browser.cjs`. The first and last commands that run browser tests use Chrome. The visual check uses synthetic model responses and requires Chrome's native sandbox.

## Troubleshooting

| Symptom | Action |
| --- | --- |
| Missing `node:sqlite` | Check the executable on PATH and use Node 24. |
| Address already in use | Stop the conflicting process you control or set `PORT` for the studio and open that port. Tests use fixed ports. |
| Missing Playwright | Install the optional runner or set `NODE_PATH` to an existing environment's node_modules directory. |
| Local AI launcher cannot find model files | Use `node server.js` for the example and templates. The AI launcher expects separately obtained files with matching digests. |
| Missing signing key after migration | Stop the server and locate the original key and database backup before restoring. See [Backup](DEVELOPMENT.md#backup). |
