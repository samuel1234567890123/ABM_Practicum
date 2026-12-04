# Gemini Research: Resource Integration & Architecture

> **Evidence artifact for the practicum assignment**
>
> - **Agent:** Gemini 4 Hydrogen (High), via the local Antigravity CLI (`agy` 1.5.20)
> - **Date:** 2026-12-03 23:49 local (UTC−06:00)
> - **Mode:** read-only `plan` mode, project added with `--add-dir`
> - **Runtime:** 143.9 seconds
> - **Prompt:** [`GEMINI_PROMPT.md`](GEMINI_PROMPT.md)
> - **Raw transcript:** [`gemini-raw.md`](gemini-raw.md)
> - **Reproduce:** `node scripts/run-gemini-research.js`
> - **Review:** fact-checked by the implementer; corrections and confirmations are in section 9.

## 1. Executive Summary

- **Strong local foundation:** `server.js` and `public/app.js` already wrap Dockerized OWASP ZAP (`zaproxy/zap-stable`, `zap-baseline.py`) against Juice Shop (`127.0.0.1:3000`), persist scan history, and attach commit-pinned remediation guidance from `h4cker` and `Ultimate-Cybersecurity-Resources`.
- **Autonomous AI pentesters are poor fits here:** Both **Shannon** and **Strix** expect LLM API keys (or capable local models), run separate agentic container stacks, and add Windows friction.
- **Best un-integrated candidate:** **AI Agents for Cybersecurity** provides MCP server patterns and human-gated triage specifications that adapt cleanly to Node 26.
- **Primary recommendation:** implement a lightweight **Node MCP server + zero-key finding triage assistant** modeled on `santosomar/AI-agents-for-cybersecurity`, with optional local Ollama support.
- **Honest baseline boundary:** even with richer UI, history, and triage, the underlying scanner remains `zap-baseline.py` (1-minute spider + passive rules), which misses active vulnerabilities such as SQL injection and broken authentication.

## 2. Resource Review

| Resource | What it does | Integration cost | Needs LLM API key? | Needs Docker? | Best fit for this dashboard |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Shannon** — https://github.com/KeygraphHQ/shannon | Autonomous white-box AI pentester (Temporal workflow, Playwright) that maps source code and runs proof-of-concept exploits. | **High** — WSL2 required on Windows. | **Yes** — bring your own Anthropic/OpenAI/xAI/Bedrock key; local models via Ollama/vLLM/LM Studio. | **Yes** — Docker + Compose v2. | Poor fit for a 5-week Windows/no-key practicum; overkill for a passive ZAP dashboard. |
| **Strix** — https://github.com/usestrix/strix | Python ≥3.12 autonomous AI pentest CLI/UI using LiteLLM and a Kali sandbox. | **High** — separate Python + Vite stack; Windows path/WSL2 quirks. | **Yes** — `STRIX_LLM` + `LLM_API_KEY`; local model base URL supported. | **Yes** — `ghcr.io/usestrix/strix-sandbox` Kali container. | Poor fit; duplicates the scanning runtime and assumes capable LLM access. |
| **AI Agents for Cybersecurity** — https://github.com/santosomar/AI-agents-for-cybersecurity | Reference code and specs for RAG, LangGraph/MCP, agentic frameworks, and a multi-agent harness. | **Low–Medium** — porting the MCP/triage pattern to Node is Low. | **Partial** — Python labs default to `OPENAI_API_KEY`; the MCP/triage pattern works key-free. | **No** — runs natively. | **Best next fit:** add a Node MCP endpoint + human-gated triage to `server.js`. |
| **The Art of Hacking (`h4cker`)** — https://github.com/The-Art-of-Hacking/h4cker | Curated security guides and CodeGuard rule files. | **Already integrated** — Low to expand. | **No** | **No** | Already powers “Fix & Learn”; expand beyond the current 6 topics. |
| **Ultimate Cybersecurity Resources** — https://github.com/DhanushNehru/Ultimate-Cybersecurity-Resources | Curated security links and a PDF library. | **Already integrated** — Low to expand. | **No** | **No** | Already supplies PDF reading links in `data/remediation.json`. |

## 3. Current Dashboard: Strengths and Gaps

> Snapshot at the time of Gemini's read-only review. Section 11 lists what was implemented afterward.

### What it already does well

- **Clean local orchestration:** `server.js` checks Docker container health (`checkContainer` on `juice-shop`), launches `zaproxy/zap-stable` with `--network container:juice-shop`, prevents overlapping runs (`409` conflict), and exposes clean JSON endpoints (`/api/status`, `/api/report`, `/api/history`, `/api/scan`, `/api/scan/status/:id`, `/api/knowledge`).
- **Persistent history and normalization:** `normalizeReport` and `persistHistory` archive each run under `zap-reports/history/` (7 timestamped runs at the time of review), including `PASS`, `WARN-NEW`, and `FAIL-NEW` counts.
- **Commit-pinned “Fix & Learn” knowledge base:** `scripts/build-remediation.js` validates `scripts/remediation-source.js` against the vendored clones and resolves line anchors into `data/remediation.json` (6 topics, 20 links). URLs are pinned to the cloned commits: `h4cker` at `72e3da0…`, Ultimate at `d0c05e5…`.
- **Usable vanilla UI:** summary cards, live log streaming (`pollJob`), search/risk/confidence filtering, expandable rows, and historical scan viewing.

### Key gaps

1. **Passive-only blind spots:** `zap-reports/zap.yaml` shows a 1-minute spider plus passive scan. The latest scans have 8–9 header/caching/JS alerts (the latest has 0 High, 2 Medium, 3 Low, 4 Informational) and miss Juice Shop’s active flaws.
2. **Hidden evidence in the UI:** `normalizeReport` parses each instance’s `method`, `param`, `attack`, and `evidence`, but `renderTable` only renders the affected `uri`.
3. **Narrow knowledge-base coverage:** `remediation-source.js` maps 6 plugin IDs; any new or active ZAP rule falls back to “No curated remediation”.
4. **No triage state or scan diff:** analysts cannot mark false positives or compare new vs. fixed alerts across history.

## 4. Recommended Next Integration

### Primary choice: `santosomar/AI-agents-for-cybersecurity` (Node MCP + human-gated triage)

**Why this fits a time-constrained student best:**

- **Zero paid API keys:** adopt the repo’s `part5_agents_and_mcp_servers/mcp_servers_examples` pattern and `part8_multi-agent_harness_spec` workflow directly in Node 26. It works key-free by generating copy-ready Gemini triage prompts, and can optionally call local Ollama at `127.0.0.1:11434` if installed.
- **Zero Windows/Docker friction:** runs natively beside `server.js`; no WSL2 blocker (Shannon) or Kali sandbox pull (Strix).
- **High demo value:** connects the dashboard to Gemini/MCP-style agents and produces clear screenshots showing evidence-backed triage and analyst status tracking.

### Concrete implementation plan

1. **Vendor the reference and check the environment:**
   ```powershell
   git clone --depth 1 https://github.com/santosomar/AI-agents-for-cybersecurity vendor/ai-agents
   node --version   # verify Node 26
   # Optional free local LLM (skip for zero-key prompt-bundle mode):
   # ollama pull qwen2.5:7b
   ```

2. **Add backend modules:**
   - `scripts/triage-prompt.js` *(new)*: formats a finding’s `name`, `cweId`, `confidence`, `instances` (`method`, `param`, `evidence`, `uri`), and `remediation` into a bounded triage prompt adapted from `part8_multi-agent_harness_spec`, asking for false-positive likelihood, a Juice Shop verification step, and a patch snippet.
   - `scripts/mcp-zap-server.js` *(new)*: minimal stdio JSON-RPC MCP server modeled on `part5_agents_and_mcp_servers/mcp_servers_examples`, exposing read-only tools: `get_latest_report`, `get_finding_evidence`, `diff_latest_scans`, and `get_fix_guidance`.

3. **Extend `server.js`:**
   - Persist analyst decisions to `zap-reports/triage.json`, keyed by finding ID.
   - `POST /api/triage/:id`: build the prompt; if `OLLAMA_MODEL` is set, call `http://127.0.0.1:11434/api/generate` and return `{ mode: "ollama", analysis, prompt }`; otherwise return `{ mode: "prompt-only", prompt }`.
   - `PATCH /api/triage/:id`: save `{ status: "open"|"confirmed"|"false-positive"|"fixed", note }`.
   - `GET /api/diff`: compare the latest two history files and return `{ added, resolved, unchanged }`.

4. **Update the UI:**
   - Render `method`, `param`, and `evidence` chips under “Affected URLs”.
   - Add a **Triage & AI Review** block inside the expanded row: status selector, **Generate AI Triage** button, and a one-click **Copy Gemini Prompt** box.
   - Add a compact **Scan Diff** badge showing new vs. resolved findings.

## 5. Baseline Comparison (Custom Dashboard vs. One-Shot ZAP Baseline)

1. **Honesty on the scan engine:** both execute the same scanner (`zaproxy/zap-stable` + `zap-baseline.py` with a 1-minute spider and passive rules), so raw detection coverage is unchanged.
2. **Actionable remediation vs. raw alert text:** standard `zap_report.html` repeats generic ZAP `solution` paragraphs; the dashboard injects Fix & Learn steps and commit-pinned CodeGuard/PDF links.
3. **Longitudinal history vs. overwritten files:** one-shot `zap-baseline.py` overwrites `zap_report.*` each run; the dashboard archives timestamped runs with pass/warn/fail trends.
4. **Interactive triage vs. static HTML:** findings can be filtered by keyword, risk, and confidence, and expanded per URL without scrolling giant static tables.
5. **Operational guardrails and live visibility:** `checkContainer` verifies Juice Shop is up, streams live logs, and blocks duplicate concurrent scans.
6. **Link-rot resistance and auditability:** `scripts/build-remediation.js` verifies every markdown heading and pins each URL to an exact commit, whereas static ZAP references frequently rot.

## 6. Risks and Limitations

- **Windows 11:** CRLF line endings and path escaping can break shell wrappers or Docker mounts (`-v ${REPORTS_DIR}:/zap/wrk:rw`); Shannon’s platform docs require WSL2 on Windows.
- **Docker:** scans require Docker Desktop running and `juice-shop` active on `127.0.0.1:3000`; first-time image pulls consume multi-GB disk and bandwidth.
- **API keys:** assuming zero paid keys rules out out-of-the-box cloud runs of Shannon, Strix, and the OpenAI examples in AI-agents; local Ollama needs roughly 8–16 GB RAM/VRAM and tool-calling support (*unverified on this machine*).
- **Runtime:** the current ZAP baseline finishes in about 58 seconds; switching to a ZAP active scan or autonomous LLM exploitation adds 10–60+ minutes and can corrupt Juice Shop’s database state.
- **False positives and false negatives:** passive rules such as Dangerous JS Functions (`10110`, Low confidence) and Storable/Cacheable Content (`10049`) frequently flag benign SPA bundles, while passive scanning misses true injection/auth flaws.

## 7. Three-Step Verification Plan

1. **Static and knowledge-base integrity:** run `node --check server.js scripts/triage-prompt.js scripts/mcp-zap-server.js` and `node scripts/build-remediation.js`; expect zero syntax errors and zero broken-link warnings.
2. **API and MCP smoke test:** with Juice Shop and `node server.js` running, verify `GET /api/status` returns `running: true`, `POST /api/triage/:id` returns a structured prompt, `PATCH /api/triage/:id` writes `zap-reports/triage.json`, and `scripts/mcp-zap-server.js` answers a JSON-RPC `tools/list` call.
3. **End-to-end UI and screenshot check:** open `http://127.0.0.1:3333`, run a scan, confirm live log streaming and a new history entry, expand a finding to check evidence, triage status, and Fix & Learn links, then capture screenshots.

## 8. What Gemini Inspected

- **Inspected locally (read-only):** `server.js`, `public/index.html`, `public/app.js`, `public/styles.css` (first 100 lines), `scripts/remediation-source.js`, `scripts/build-remediation.js`, `scripts/run-gemini-research.js`, `docs/GEMINI_PROMPT.md`, `data/remediation.json` (first 120 lines), `zap-reports/zap_report.meta.json`, `zap-reports/zap.yaml`, alert summaries from `zap-reports/zap_report.json`, `zap-reports/history/` filenames, `vendor/h4cker/.github/skills/codeguard/rules/` filenames, and the git HEAD commits for both vendored repos.
- **Inspected via web:** GitHub docs and layouts for `KeygraphHQ/shannon`, `usestrix/strix`, and `santosomar/AI-agents-for-cybersecurity`.
- **Could not verify (*unverified*):** did not execute `server.js`, Docker ZAP scans, Shannon, Strix, or AI-agents scripts; did not check local Ollama availability or small-model tool-calling accuracy; did not read every vendored PDF or all of `public/styles.css`.

## 9. Fact-Check Notes (Implementer Review)

Confirmed after the Gemini run:

- **History count:** `zap-reports/history/` contains **7** timestamped runs.
- **Latest scan:** `zap_report.meta.json` shows **62 pass / 6 warn / 0 fail**, ZAP **2.17.1**, duration **84,563 ms**, exit code **2** (warnings). Earlier runs were around 58 seconds.
- **Passive-only config:** `zap-reports/zap.yaml` confirms `spider.maxDuration: 1` and a `passiveScan-wait` job; there is no active-scan job.
- **AI-agents structure:** the repo has `part5_agents_and_mcp_servers/mcp_servers_examples/` and `part8_multi-agent_harness_spec/` with `03-exploitation-validation.md`, `05-remediation.md`, and `safety-governance.md`.
- **Shannon requirements:** its README lists BYOK providers and Windows/WSL2 platform docs. The exact `blockNativeWindows` code flag was **not** independently inspected.
- **Strix requirements:** its README requires Docker and defines `STRIX_LLM` and `LLM_API_KEY`; a local `LLM_API_BASE` is supported.

Clarifications:

- “h4cker and Ultimate are already integrated” means their content powers the Fix & Learn links. Neither repo runs as a service.
- The dashboard is still a **passive** ZAP wrapper. Superiority claims must focus on workflow, history, remediation, triage, and auditability — not on deeper vulnerability detection.

## 10. Decision

**Adopt the primary recommendation.** The next build step will vendor `santosomar/AI-agents-for-cybersecurity` and implement:

1. key-free triage prompts (with optional Ollama),
2. analyst status tracking and scan diff,
3. evidence chips in the UI.

Shannon and Strix are documented as heavier future options because they require API keys, Docker sandboxes, and (for Shannon) WSL2 on Windows.

## 11. Implementation Status

**2026-12-04 — focused triage build implemented.**

- Vendored `santosomar/AI-agents-for-cybersecurity` at commit `0452bfa…` (11.7 MB, shallow clone).
- Adapted the human-gated Part 8 remediation/validation pattern into `scripts/triage-prompt.js`.
- Added `POST /api/triage/:id` to build a bounded, evidence-linked Gemini prompt (4,860 characters for the CSP finding).
- Added `PATCH /api/triage/:id` to persist analyst status (`open`, `confirmed`, `false-positive`, `fixed`) and notes to `zap-reports/triage.json`.
- Added `GET /api/triage` and `GET /api/diff` (0 new / 0 resolved / 8 unchanged on the current scans).
- Added UI evidence chips for HTTP method, parameter, attack, and evidence snippets.
- Added the Triage & AI Review block with status, note, prompt generation, copy button, and the AI-agents source link.
- Verified in headless Chrome: 5 evidence rows, 4,860-character prompt, status badge switched to Confirmed, **zero console errors**.
- Screenshot: `screenshots/week-05/step3-triage.png` (1440×3093).

**Deferred:** the standalone stdio MCP server from the original plan. The focused build delivers the visible triage workflow without adding another runtime process.

## 12. End-to-End Triage Demo

**2026-12-04 — Gemini analyzed a real finding.**

- Finding: Content Security Policy (CSP) Header Not Set (`10038-10038-1`)
- Prompt: generated by the dashboard, 4,860 characters
- Model: Gemini 4 Hydrogen (High), 17.1 seconds
- Output: valid JSON with `falsePositiveLikelihood`, `severity`, `confidence`, `why`, `verificationSteps`, `remediation`, `patchSnippet`, and `residualRisk`
- Key result: **15% false-positive likelihood**, **Medium** severity, **Medium** confidence
- Useful nuance from Gemini: three flagged URIs (`/ftp/coupons_2013.md.bak`, `/ftp/encrypt.pyc`, `/sitemap.xml`) are non-HTML resources where CSP is less applicable, and a meta-tag CSP cannot be ruled out without inspecting the HTML responses.

Artifacts:

- `docs/EXAMPLE_TRIAGE_PROMPT.md`
- `docs/EXAMPLE_TRIAGE_CSP.md`
- `docs/EXAMPLE_TRIAGE_CSP.json`
- `scripts/run-gemini-triage.js`

This demonstrates the full loop: ZAP finding → dashboard evidence → Gemini prompt → Gemini analysis → saved evidence. It remains recommendation-only and does not change the target.


