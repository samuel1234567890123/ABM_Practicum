# Security Resource Integration & Architecture Report

## 1. Executive Summary

- **Strong local foundation:** [server.js](file:///C:/Users/Owner/Desktop/ABM_Practicum/Opencode/server.js) and [public/app.js](file:///C:/Users/Owner/Desktop/ABM_Practicum/Opencode/public/app.js) already wrap Dockerized OWASP ZAP (`zaproxy/zap-stable` `zap-baseline.py`) against Juice Shop (`127.0.0.1:3000`), persist scan history, and attach commit-pinned remediation guidance from `h4cker` and `Ultimate-Cybersecurity-Resources`.
- **Autonomous AI pentesters are poor fits here:** Both **Shannon** (`https://github.com/KeygraphHQ/shannon`) and **Strix** (`https://github.com/usestrix/strix`) expect LLM API keys (or heavy local models), run separate agentic container stacks, and hit Windows friction (Shannon explicitly blocks native Windows without WSL2).
- **Best un-integrated candidate:** **AI Agents for Cybersecurity** (`https://github.com/santosomar/AI-agents-for-cybersecurity`) provides MCP server patterns (`part5_agents_and_mcp_servers/`) and human-gated triage specifications (`part8_multi-agent_harness_spec/`) that adapt cleanly into Node 26.
- **Primary recommendation:** Implement a lightweight **Node MCP Server + Zero-Key Finding Triage Assistant** modeled on `santosomar/AI-agents-for-cybersecurity` (plus `attack`/`evidence` surfacing in the UI), working offline with copy-ready Gemini prompts and optional local Ollama.
- **Honest baseline boundary:** Even with richer UI, history, and triage, the underlying scanner remains `zap-baseline.py` (1-minute spider + passive rules), which misses active vulnerabilities like SQLi and broken auth.

---

## 2. Resource Review Table

| Resource | What it does | Integration cost | Needs LLM API key? | Needs Docker? | Best fit for this dashboard |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Shannon** (`https://github.com/KeygraphHQ/shannon`) | Autonomous white-box AI pentester (`shannon.mjs`, Temporal via `docker-compose.yml`, Playwright) that maps code and runs real PoC exploits. | **High** (WSL2 required; `blockNativeWindows` blocks native PowerShell/CMD). | **Yes** (BYOK Anthropic/Bedrock/Vertex; local Ollama via `host.docker.internal:11434/v1`, *unverified* on small models). | **Yes** (Docker + Compose v2). | Poor fit for 5-week Windows/no-key practicum; overkill for passive ZAP dashboard. |
| **Strix** (`https://github.com/usestrix/strix`) | Python `>=3.12` (`pyproject.toml`) autonomous AI pentest CLI/UI (`strix/llm` via LiteLLM, `strix/interface`, `strix_runs/`). | **High** (Separate Python + Vite stack; Windows path/WSL2 quirks). | **Yes** (`STRIX_LLM` + `LLM_API_KEY`; Ollama supported, tool-calling reliability *unverified*). | **Yes** (`ghcr.io/usestrix/strix-sandbox` Kali container). | Poor fit; duplicates scanning runtime and assumes paid/capable LLM access. |
| **AI Agents for Cybersecurity** (`https://github.com/santosomar/AI-agents-for-cybersecurity`) | Reference code & specs for RAG (`part4_rag_examples/`), LangGraph/MCP (`part5_agents_and_mcp_servers/`), framework threat guides (`part6_agentic_frameworks/`), and multi-agent harnesses (`part8_multi-agent_harness_spec/`). | **Low–Medium** (Python `uv` scripts = Medium; porting its MCP/triage spec to Node = Low). | **Partial** (Python labs default to `OPENAI_API_KEY`, with Ollama in `part1_foundational_topics/`; MCP/triage pattern works key-free). | **No** (Runs natively). | **Best next fit:** Add Node MCP endpoint + human-gated finding triage in [server.js](file:///C:/Users/Owner/Desktop/ABM_Practicum/Opencode/server.js). |
| **The Art of Hacking (`h4cker`)** (`https://github.com/The-Art-of-Hacking/h4cker`) | Curated security guides & CodeGuard rule files (`.github/skills/codeguard/rules/`). | **Already integrated** (Low to expand). | **No** | **No** | Already powers "Fix & Learn"; expand rules beyond 6 topics. |
| **Ultimate Cybersecurity Resources** (`https://github.com/DhanushNehru/Ultimate-Cybersecurity-Resources`) | Curated security reference links and PDF library (`cybersecurity resources/pdf/`). | **Already integrated** (Low to expand). | **No** | **No** | Already supplies PDF reading links in `data/remediation.json`. |

---

## 3. Current Dashboard: Strengths and Gaps

### What It Already Does Well
- **Clean local orchestration:** [server.js](file:///C:/Users/Owner/Desktop/ABM_Practicum/Opencode/server.js) checks Docker container health (`checkContainer` on `juice-shop`), launches `zaproxy/zap-stable` using `--network container:juice-shop`, prevents overlapping runs (`409` conflict), and exposes clean JSON endpoints (`/api/status`, `/api/report`, `/api/history`, `/api/scan`, `/api/scan/status/:id`, `/api/knowledge`).
- **Persistent history & normalization:** `normalizeReport` and `persistHistory` archive each run into `zap-reports/history/` (6 runs saved), parsing `PASS`, `WARN-NEW`, and `FAIL-NEW` counts (`parseScanCounts`).
- **Commit-pinned "Fix & Learn" KB:** [scripts/build-remediation.js](file:///C:/Users/Owner/Desktop/ABM_Practicum/Opencode/scripts/build-remediation.js) validates [scripts/remediation-source.js](file:///C:/Users/Owner/Desktop/ABM_Practicum/Opencode/scripts/remediation-source.js) against vendored clones (`h4cker` at `72e3da0...`, `Ultimate-Cybersecurity-Resources` at `d0c05e5...`), resolving line anchors into [data/remediation.json](file:///C:/Users/Owner/Desktop/ABM_Practicum/Opencode/data/remediation.json) (6 topics, 20 links).
- **Usable vanilla UI:** [public/index.html](file:///C:/Users/Owner/Desktop/ABM_Practicum/Opencode/public/index.html) and [public/app.js](file:///C:/Users/Owner/Desktop/ABM_Practicum/Opencode/public/app.js) provide summary cards, live log streaming (`pollJob`), search/risk/confidence filtering, expandable rows, and historical scan viewing.

### Key Gaps
1. **Passive-only blind spots:** [zap-reports/zap.yaml](file:///C:/Users/Owner/Desktop/ABM_Practicum/Opencode/zap-reports/zap.yaml) shows a 1-minute spider + passive scan. The latest [zap-reports/zap_report.json](file:///C:/Users/Owner/Desktop/ABM_Practicum/Opencode/zap-reports/zap_report.json) reports 8 header/caching/JS alerts (0 High, 2 Medium, 3 Low, 3 Informational) and misses Juice Shop's active flaws (SQLi, XSS, broken auth).
2. **Hidden evidence in UI:** `normalizeReport` parses each instance's `method`, `param`, `attack`, and `evidence`, yet `renderTable` in [public/app.js](file:///C:/Users/Owner/Desktop/ABM_Practicum/Opencode/public/app.js) only renders `uri` (`Affected URLs`).
3. **Narrow KB coverage:** `remediation-source.js` maps only 5 explicit `pluginIds` (`10038`, `10098`, `90004`, `10110`, `10049`) plus `10109`; any new or active ZAP rule falls back to `"No curated remediation"`.
4. **No triage state or scan diff:** Analysts cannot mark false positives (e.g., `Low` confidence `10110` Dangerous JS Functions) or compare new vs. fixed alerts across `zap-reports/history/`.

---

## 4. Recommended Next Integration

### Primary Choice: `santosomar/AI-agents-for-cybersecurity` (Node MCP + Human-Gated Triage)

**Why this fits a time-constrained student best:**
- **Zero paid API keys:** Instead of importing Python LangGraph scripts that require `OPENAI_API_KEY`, we adopt the repo's `part5_agents_and_mcp_servers/` (MCP tool interface) and `part8_multi-agent_harness_spec/` (bounded, human-approved triage workflow) directly in Node 26. It works **100% key-free** by generating copy-ready Gemini triage prompts, and optionally connects to local Ollama (`127.0.0.1:11434`) if installed.
- **Zero Windows/Docker friction:** Runs natively alongside [server.js](file:///C:/Users/Owner/Desktop/ABM_Practicum/Opencode/server.js)—no WSL2 blockers (Shannon) or Kali sandbox pulls (Strix).
- **High demo value:** Connects the dashboard to Gemini/MCP agents and produces clear Discord screenshots showing evidence-backed triage and analyst status tracking.

### Concrete Step-by-Step Implementation Plan

1. **Vendor reference & check environment (PowerShell):**
   ```powershell
   git clone --depth 1 https://github.com/santosomar/AI-agents-for-cybersecurity vendor/ai-agents
   node --version   # verify Node 26
   # Optional free local LLM (skip if using zero-key prompt-bundle mode):
   # ollama pull qwen2.5:7b
   ```

2. **Add new backend modules:**
   - `scripts/triage-prompt.js` *(NEW)*: Formats a finding's `name`, `cweId`, `confidence`, `instances` (`method`, `param`, `evidence`, `uri`), and `remediation` into a bounded triage prompt adapted from `vendor/ai-agents/part8_multi-agent_harness_spec/` (asking for false-positive likelihood, Juice Shop verification step, and patch snippet).
   - `scripts/mcp-zap-server.js` *(NEW)*: Minimal stdio JSON-RPC MCP server modeled on `vendor/ai-agents/part5_agents_and_mcp_servers/`, exposing read-only tools: `get_latest_report`, `get_finding_evidence`, `diff_latest_scans`, and `get_fix_guidance`.

3. **Extend `server.js` endpoints & persistence:**
   - Persist analyst decisions to `zap-reports/triage.json` keyed by `finding.id`.
   - `POST /api/triage/:id` — Builds prompt via `triage-prompt.js`; if `process.env.OLLAMA_MODEL` is set, calls `http://127.0.0.1:11434/api/generate` and returns `{ mode: "ollama", analysis, prompt }`, otherwise returns `{ mode: "prompt-only", prompt }`.
   - `PATCH /api/triage/:id` — Saves `{ status: "open"|"confirmed"|"false-positive"|"fixed", note }` to `zap-reports/triage.json`.
   - `GET /api/diff` — Compares the latest two files in `zap-reports/history/` and returns `{ added, resolved, unchanged }`.

4. **Update UI (`public/index.html`, `public/app.js`, `public/styles.css`):**
   - In `renderTable()`, display `method`, `param`, and `evidence` chips under `Affected URLs`.
   - Add a **Triage & AI Review** block inside `.detail-row` with a status `<select>` (`Open`, `Confirmed`, `False Positive`, `Fixed`), a **"Generate AI Triage"** button (renders Ollama output or a one-click **"Copy Gemini Prompt"** box), and a triage badge on `.row-main`.
   - Add a compact **Scan Diff** badge in the summary strip showing `+new / -resolved` findings vs. the previous scan.

---

## 5. Baseline Comparison (Custom Dashboard vs. One-Shot ZAP Baseline)

1. **Honesty on the scan engine:** Both execute the exact same scanner (`zaproxy/zap-stable` `zap-baseline.py` with a 1-minute spider and passive rules via `--network container:juice-shop`), so raw detection coverage and passive-only limits are unchanged.
2. **Actionable remediation vs. raw alert text:** Standard `zap_report.html` repeats generic ZAP `solution` paragraphs; the dashboard injects `Fix & Learn` steps and commit-pinned `h4cker` CodeGuard + `Ultimate-Cybersecurity-Resources` PDFs.
3. **Longitudinal history vs. overwritten files:** One-shot `zap-baseline.py` overwrites `zap_report.*` every run; [server.js](file:///C:/Users/Owner/Desktop/ABM_Practicum/Opencode/server.js) archives timestamped runs in `zap-reports/history/` with Pass/Warn/Fail trends.
4. **Interactive triage vs. static HTML:** The dashboard filters findings in real time by keyword, risk, and confidence, and expands per-URL details without scrolling giant static tables.
5. **Operational guardrails & live visibility:** `checkContainer` verifies `juice-shop` is up before running Docker, streams live logs (`pollJob`), and blocks duplicate concurrent scans (`409`).
6. **Link-rot resistance & auditability:** [scripts/build-remediation.js](file:///C:/Users/Owner/Desktop/ABM_Practicum/Opencode/scripts/build-remediation.js) verifies every markdown heading and pins URLs to exact Git commits (`72e3da0...`, `d0c05e5...`), whereas static ZAP references frequently rot.

---

## 6. Risks and Limitations

- **Windows 11:** `CRLF` line endings and Windows path escaping can break shell wrappers or Docker mounts (`-v ${REPORTS_DIR}:/zap/wrk:rw`); native Windows also blocks Shannon (`blockNativeWindows`).
- **Docker:** Scans require Docker Desktop running and `juice-shop` active on `127.0.0.1:3000`; first-time image pulls (`zaproxy/zap-stable` or Strix's Kali image) consume multi-GB disk/bandwidth.
- **API keys:** Assuming zero paid keys rules out out-of-the-box cloud runs of Shannon, Strix, and `AI-agents-for-cybersecurity`'s OpenAI examples; local Ollama requires ~8–16 GB RAM/VRAM and tool-calling support (*unverified* on this machine).
- **Runtime:** Current ZAP baseline finishes in ~58s (`durationMs: 57877` in [zap-reports/zap_report.meta.json](file:///C:/Users/Owner/Desktop/ABM_Practicum/Opencode/zap-reports/zap_report.meta.json)); switching to ZAP active scan (`zap-full-scan.py`) or autonomous LLM exploitation adds 10–60+ minutes and can corrupt Juice Shop's database state.
- **False positives & false negatives:** Passive rules like `Dangerous JS Functions` (`10110`, Confidence `Low`) and `Storable and Cacheable Content` (`10049`) frequently flag benign SPA bundles, while passive scanning misses true injection/auth flaws.

---

## 7. Three-Step Verification Plan

1. **Static & KB integrity check:** After editing, run `node --check server.js scripts/triage-prompt.js scripts/mcp-zap-server.js` and `node scripts/build-remediation.js` to verify zero syntax errors and zero broken link warnings.
2. **API & MCP smoke test:** With `juice-shop` and `node server.js` running, verify `GET /api/status` returns `running: true`, `POST /api/triage/10038-10038-` returns a structured prompt, `PATCH /api/triage/10038-10038-` writes `zap-reports/triage.json`, and `scripts/mcp-zap-server.js` responds to a JSON-RPC `tools/list` call.
3. **End-to-end UI & screenshot check:** Open `http://127.0.0.1:3333`, click **Run New Scan**, confirm live log streaming and a new entry in `zap-reports/history/`, expand a finding to verify `evidence`, triage status, and **Fix & Learn** links, and capture screenshots for Discord.

---

## 8. Inspected vs. Unverified Scope

- **Inspected locally (read-only):** [server.js](file:///C:/Users/Owner/Desktop/ABM_Practicum/Opencode/server.js), [public/index.html](file:///C:/Users/Owner/Desktop/ABM_Practicum/Opencode/public/index.html), [public/app.js](file:///C:/Users/Owner/Desktop/ABM_Practicum/Opencode/public/app.js), [public/styles.css](file:///C:/Users/Owner/Desktop/ABM_Practicum/Opencode/public/styles.css) (L1–100), [scripts/remediation-source.js](file:///C:/Users/Owner/Desktop/ABM_Practicum/Opencode/scripts/remediation-source.js), [scripts/build-remediation.js](file:///C:/Users/Owner/Desktop/ABM_Practicum/Opencode/scripts/build-remediation.js), [scripts/run-gemini-research.js](file:///C:/Users/Owner/Desktop/ABM_Practicum/Opencode/scripts/run-gemini-research.js), [docs/GEMINI_PROMPT.md](file:///C:/Users/Owner/Desktop/ABM_Practicum/Opencode/docs/GEMINI_PROMPT.md), [data/remediation.json](file:///C:/Users/Owner/Desktop/ABM_Practicum/Opencode/data/remediation.json) (L1–120), [zap-reports/zap_report.meta.json](file:///C:/Users/Owner/Desktop/ABM_Practicum/Opencode/zap-reports/zap_report.meta.json), [zap-reports/zap.yaml](file:///C:/Users/Owner/Desktop/ABM_Practicum/Opencode/zap-reports/zap.yaml), alert summaries from [zap-reports/zap_report.json](file:///C:/Users/Owner/Desktop/ABM_Practicum/Opencode/zap-reports/zap_report.json), `zap-reports/history/` filenames, `vendor/h4cker/.github/skills/codeguard/rules/` filenames, and git HEAD commits for both vendored repos.
- **Inspected via web search:** GitHub docs/layouts for `KeygraphHQ/shannon`, `usestrix/strix`, and `santosomar/AI-agents-for-cybersecurity`.
- **Could not verify (*unverified*):** Did not execute `server.js`, Docker ZAP scans, Shannon, Strix, or `AI-agents-for-cybersecurity` scripts; did not check local Ollama availability or small-model tool-calling accuracy; did not read all vendored PDFs/markdown files or [public/styles.css](file:///C:/Users/Owner/Desktop/ABM_Practicum/Opencode/public/styles.css) beyond line 100.
