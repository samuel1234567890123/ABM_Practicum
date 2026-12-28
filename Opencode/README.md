# ZAP Security Dashboard

A local, single-page security dashboard for the ABM practicum. It orchestrates OWASP ZAP baseline scans against OWASP Juice Shop, keeps a timestamped scan history, attaches commit-pinned remediation guidance, and turns each finding into an evidence-linked triage prompt for Gemini.

The dashboard is a Node 26 HTTP server with a vanilla HTML/CSS/JavaScript UI. There is no build step and no framework.

![Dashboard overview](<../screenshots/week-04/zap security dash board.png>)

## What it does

- Runs `zaproxy/zap-stable` baseline scans against the local Juice Shop container from a single button.
- Streams scan logs live and blocks duplicate concurrent scans.
- Stores every scan under `zap-reports/history/` and shows pass / warn / fail trends.
- Filters findings by keyword, risk, and confidence.
- Shows the request evidence ZAP collects (method, parameter, attack string, evidence snippet).
- Adds **Fix & Learn** guidance from `h4cker` and `Ultimate-Cybersecurity-Resources`, with links pinned to the exact Git commits and headings used to build the knowledge base.
- Adds a **Triage & AI Review** block: analyst status, notes, a ready-to-paste Gemini prompt, and optional local Ollama analysis.
- Shows a **scan diff** badge with new vs. resolved findings between the two latest scans.

![Fix & Learn panel](../screenshots/week-05/step1-fix-and-learn.png)

![Triage and AI review](../screenshots/week-05/step3-triage.png)

## Why this is better than a one-shot ZAP baseline

| Capability | One-shot `zap-baseline.py` | This dashboard |
| --- | --- | --- |
| Orchestration | Manual command and target setup | One button, container check, live logs, duplicate-scan guard |
| Results | Overwrites `zap_report.*` each run | Timestamped history with pass/warn/fail trends |
| Remediation | Generic ZAP `solution` text | Curated steps plus commit-pinned h4cker / Ultimate links |
| Evidence | Hidden in the JSON report | Method, parameter, attack, and evidence chips in the row |
| Triage | None | Status, note, Gemini prompt, optional Ollama |
| Change tracking | None | New vs. resolved findings between scans |
| Link durability | Static references rot | Build script verifies headings and pins URLs to commits |
| Detection depth | Passive baseline only | **Same engine** — no extra detection depth claimed |

The last row is important: this project improves the *workflow around* ZAP, not the scanner itself. It is still a passive baseline scan. Active scanning, authenticated scanning, and exploit validation are listed under **Future work**.

## Architecture

```text
Browser (public/index.html + app.js)
        |
        v
Node HTTP server (server.js) ---- data/remediation.json (Fix & Learn KB)
        |                                  ^
        |                                  |
        +--> Docker: zaproxy/zap-stable --network container:juice-shop
        |         |
        |         +--> zap-reports/zap_report.{json,html,md}
        |
        +--> zap-reports/history/*.json      (scan history)
        +--> zap-reports/triage.json         (analyst status + notes)
        +--> scripts/triage-prompt.js        (Gemini prompt builder)
        +--> docs/GEMINI_RESEARCH.md         (Gemini investigation evidence)
```

## Quick start

### Prerequisites

- Windows 11 (also works on Linux/macOS with Docker)
- Docker Desktop running
- Node.js 24+ (tested on Node 26)
- The `juice-shop` container

### 1. Start Juice Shop

```powershell
docker start juice-shop
# If the container does not exist:
docker run -d --name juice-shop -p 127.0.0.1:3000:3000 bkimminich/juice-shop
```

### 2. Start the dashboard

```powershell
cd Opencode
node server.js
```

Open <http://127.0.0.1:3333>. The server binds to `127.0.0.1` only.

### 3. Run a scan

Click **Run New Scan**. The server checks that the `juice-shop` container is running, launches ZAP with `--network container:juice-shop`, writes the reports to `zap-reports/`, and stores the normalized run in history.

## API

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/status` | Docker container and target status |
| `GET` | `/api/report` | Latest normalized report with remediation and triage |
| `GET` | `/api/history` | Scan history metadata |
| `GET` | `/api/history/:id` | One historical scan |
| `POST` | `/api/scan` | Start a baseline scan |
| `GET` | `/api/scan/status/:id` | Live scan status and log tail |
| `GET` | `/api/knowledge` | Fix & Learn source and topic summary |
| `GET` | `/api/triage` | All analyst status entries |
| `POST` | `/api/triage/:id` | Build a Gemini triage prompt; optional inline Ollama |
| `PATCH` | `/api/triage/:id` | Save `{ "status": "...", "note": "..." }` |
| `GET` | `/api/diff` | Added, resolved, and unchanged findings between the latest two scans |

Allowed triage statuses: `open`, `confirmed`, `false-positive`, `fixed`.

### Optional local Ollama

By default `POST /api/triage/:id` returns `{ "mode": "prompt-only", "prompt": "..." }`, ready to paste into Gemini. To answer inline with a local model:

```powershell
$env:OLLAMA_MODEL = "qwen2.5:7b"
$env:OLLAMA_BASE_URL = "http://127.0.0.1:11434"   # optional
node server.js
```

If Ollama is unreachable, the endpoint falls back to prompt-only mode with a warning.

## Fix & Learn knowledge base

The generated file `data/remediation.json` is committed, so the dashboard works without the reference repositories. It currently contains 6 topics and 20 verified links.

To rebuild it from the vendored repos:

```powershell
git clone --depth 1 https://github.com/The-Art-of-Hacking/h4cker.git vendor/h4cker
git clone --depth 1 https://github.com/DhanushNehru/Ultimate-Cybersecurity-Resources.git vendor/Ultimate-Cybersecurity-Resources
git -C vendor/Ultimate-Cybersecurity-Resources config core.longpaths true
git -C vendor/Ultimate-Cybersecurity-Resources reset --hard HEAD
git clone --depth 1 https://github.com/santosomar/AI-agents-for-cybersecurity.git vendor/ai-agents
node scripts/build-remediation.js
```

`vendor/` is gitignored. The build script checks every referenced file and heading, resolves the line number, and pins each URL to the cloned commit. If a heading disappears, it prints a warning instead of producing a silent broken link.

Known pinned commits:

- `h4cker`: `72e3da0fa1411ef754a5d61b59cb0f58bf64f5f4`
- `Ultimate-Cybersecurity-Resources`: `d0c05e526d3579d46584be26547e84d38bcbe48b`
- `AI-agents-for-cybersecurity`: `0452bfa7a2d38e80a1d1e83ff088dcdb2b15577b`

## Gemini evidence

The assignment required Gemini to investigate and integrate the resources.

- `docs/GEMINI_PROMPT.md` — exact research prompt
- `docs/gemini-raw.md` — full raw transcript
- `docs/GEMINI_RESEARCH.md` — reviewed report, resource table, recommendation, baseline comparison, and fact-check notes
- `docs/EXAMPLE_TRIAGE_CSP.md` — a real finding analyzed end-to-end by Gemini
- `scripts/run-gemini-research.js` — reproducible research runner
- `scripts/run-gemini-triage.js` — reproducible triage demo

The local Antigravity CLI was used in read-only plan mode for the research task. The triage demo takes a real dashboard-generated prompt and sends it to Gemini 4 Hydrogen (High).

## Verification performed

- `node --check` on `server.js`, `public/app.js`, and the prompt/script files.
- `node scripts/build-remediation.js` → 6 topics, 20 links, zero warnings.
- All 15 unique knowledge-base URLs returned HTTP 200.
- Headless Chrome: 9 findings, 5 evidence rows, 4,860-character triage prompt, status persisted, zero console errors.
- Historical-scan findings also generate prompts.
- Invalid triage status returns HTTP 400.
- End-to-end Gemini triage demo returned valid JSON in 17.1 seconds.
- Final scan (2026-12-28): 62 pass / 6 warn / 0 fail, ZAP 2.17.1, ~58–85 seconds depending on the run. The live demo added one new informational finding (`Non-Storable Content`), and the diff badge correctly showed **+1 new**.

## Project structure

```text
Opencode/
  server.js                 HTTP server, scan runner, APIs
  public/
    index.html              dashboard markup
    app.js                  rendering, filters, triage, scan polling
    styles.css              dark dashboard theme
  scripts/
    remediation-source.js   curated topic → fix guide mapping
    build-remediation.js    verifies headings and pins URLs
    triage-prompt.js        Gemini triage prompt builder
    run-gemini-research.js  reproducible Gemini research run
    run-gemini-triage.js    end-to-end triage demo
  data/
    remediation.json        generated Fix & Learn knowledge base
  docs/
    GEMINI_PROMPT.md
    GEMINI_RESEARCH.md
    gemini-raw.md
    EXAMPLE_TRIAGE_CSP.md
  zap-reports/
    zap_report.{json,html,md}
    zap_report.meta.json
    history/*.json
    triage.json
  vendor/                   reference repos (gitignored)
  README.md
```

## Limitations and security

- **Passive only:** the scanner is `zap-baseline.py`; it does not find SQL injection, broken authentication, or other active flaws.
- **Local only:** the server binds to `127.0.0.1` and has no authentication. Do not expose it to a network.
- **No active/authenticated scanning:** ZAP authentication and `zap-full-scan.py` are not wired in.
- **Triage is recommendation-only:** generated prompts and optional Ollama output do not change the target. Analysts must verify.
- **MCP server deferred:** the standalone stdio MCP server from the Gemini plan was not built; the focused triage workflow was shipped instead.
- **Secrets:** `Sam_ABM_Key.txt` is excluded via `.gitignore` and must never be zipped or committed.
- **Windows long paths:** the Ultimate repo contains very long PDF filenames; enable `core.longpaths` before checkout.

## Future work

- ZAP active scan option and authenticated scan context.
- Shannon or Strix integration for proof-of-concept exploit validation (requires LLM keys, Docker sandboxes, and WSL2 for Shannon).
- Standalone MCP server exposing read-only ZAP tools.
- PDF/JSON export and scheduled scans.
- More knowledge-base topics (authentication, SQL injection, access control).

## Credits

- [OWASP ZAP](https://www.zaproxy.org/) and [OWASP Juice Shop](https://owasp.org/www-project-juice-shop/)
- [The Art of Hacking (h4cker)](https://github.com/The-Art-of-Hacking/h4cker)
- [Ultimate Cybersecurity Resources](https://github.com/DhanushNehru/Ultimate-Cybersecurity-Resources)
- [AI Agents for Cybersecurity](https://github.com/santosomar/AI-agents-for-cybersecurity)
- Gemini via the local Antigravity CLI

This is an educational lab project, not a production security product.
