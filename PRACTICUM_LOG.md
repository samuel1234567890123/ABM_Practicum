# Practicum Log

## Week 01
- **Dates:** 2026-11-30
- **Focus:** Environment and access setup
- **Activities:**
  - Configured the Near AI account used for the local coding agent.
  - Reviewed the assignment resources and the baseline OWASP ZAP workflow.
  - Confirmed the Windows 11, Docker Desktop, Node.js 26, and Git toolchain.
- **Screenshots:** `screenshots/week-01/`
- **Notes / Reflections:**
  - The local environment needed Docker Desktop running before any scan could work.
  - Kept all work local; no production targets were touched.

## Week 02
- **Dates:** 2026-12-07
- **Focus:** Tooling and workspace setup
- **Activities:**
  - Set up the OpenCode terminal workflow.
  - Organized the `ABM_Practicum` repository, screenshots, and scope/log files.
  - Initialized git and verified Docker, Node, and Git availability.
- **Screenshots:** `screenshots/week-02/`
- **Notes / Reflections:**
  - A reproducible local workspace made the later scan and dashboard work much easier.
  - The repository started with no commits, so all project files are new work.

## Week 03
- **Dates:** 2026-12-14
- **Focus:** Baseline OWASP ZAP scan
- **Activities:**
  - Started the local OWASP Juice Shop container on `127.0.0.1:3000`.
  - Ran the OWASP ZAP baseline scan against Juice Shop.
  - Captured the baseline result: 62 pass, 6 warnings, 0 failures (ZAP 2.17.1).
- **Screenshots:** `screenshots/week-03/`
- **Notes / Reflections:**
  - The baseline is passive: it finds header, caching, and JavaScript-pattern issues but not active flaws such as SQL injection or broken authentication.
  - Exit code 2 means warnings, not a failed scan.

## Week 04
- **Dates:** 2026-12-21
- **Focus:** Dashboard v1
- **Activities:**
  - Built a Node 26 HTTP server and a vanilla HTML/CSS/JavaScript dashboard.
  - Added container health checks, one-click ZAP scans, live log streaming, duplicate-scan protection, normalized findings, search/risk/confidence filters, and timestamped scan history.
  - Verified multiple real scans against Juice Shop and reviewed the persisted reports.
- **Screenshots:** `screenshots/week-04/`
- **Notes / Reflections:**
  - The dashboard was functional but still only wrapped the same passive ZAP engine.
  - The next step was to make the results actionable and to integrate the assignment resources.

## Week 05
- **Dates:** 2026-12-28 – 2027-01-01
- **Focus:** Resource integration, Gemini research, triage, and submission packaging
- **Activities:**
  - Vendored `h4cker`, `Ultimate-Cybersecurity-Resources`, and `AI-agents-for-cybersecurity` as read-only references.
  - Built the commit-pinned **Fix & Learn** knowledge base: 6 topics, 20 verified links, zero build warnings.
  - Ran Gemini 4 Hydrogen (High) through the local Antigravity CLI in read-only plan mode; saved the prompt, raw transcript, and reviewed report under `docs/`.
  - Added request-evidence chips, Gemini triage prompt generation, analyst status/notes, optional Ollama support, and the scan-diff badge.
  - Ran an end-to-end Gemini triage demo on the CSP finding; it returned valid JSON in 17.1s.
  - Re-ran the OWASP ZAP baseline on 2026-12-28 (62 pass / 6 warnings / 0 failures) and rebuilt the final submission package.
  - Wrote the README, this log, the scope, and prepared the submission package.
- **Screenshots:** `screenshots/week-05/`
- **Notes / Reflections:**
  - The scanner is still passive; the improvement is in workflow, history, remediation, evidence, and auditability.
  - Shannon and Strix are documented as future options because they require LLM keys, Docker sandboxes, and WSL2 for Shannon.
  - The standalone MCP server was deferred; the focused triage workflow was shipped instead.
  - `Sam_ABM_Key.txt` is a secret and is excluded from git and the submission zip.
