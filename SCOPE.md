# Practicum Scope

## Overview

- **Project / Practicum Title:** ABM Practicum — ZAP Security Dashboard
- **Duration:** Weeks 01–05
- **Environment:** Windows 11, Docker Desktop, Node.js 26, OWASP Juice Shop, OWASP ZAP baseline
- **Repository:** `ABM_Practicum` (`Opencode/` contains the application)

## Objectives

- Build a functional local dashboard that actually runs OWASP ZAP scans, not a mockup.
- Integrate at least one of the assignment resources into the system in a visible, working way.
- Use Gemini (or a Gemini agent) to investigate the resources and document the integration decision.
- Explain, with evidence, how the custom system is superior to a one-shot ZAP baseline scan.
- Capture screenshots and package the system for personal submission on Discord.

## In Scope

- Local OWASP Juice Shop target on `127.0.0.1:3000`.
- OWASP ZAP baseline scans through Docker (`zaproxy/zap-stable`).
- Node 26 HTTP server and vanilla JavaScript dashboard.
- Scan history, live logs, container health checks, and duplicate-scan protection.
- Findings search and risk/confidence filters.
- Commit-pinned Fix & Learn knowledge base from `h4cker` and `Ultimate-Cybersecurity-Resources`.
- Request-evidence chips and a human-gated triage workflow.
- Gemini triage prompt generation, analyst status/notes, optional local Ollama analysis.
- Scan diff between the two latest scans.
- Documentation, screenshots, Gemini evidence, and the submission package.

## Out of Scope

- Production deployment or internet-facing exposure.
- ZAP active scanning, authenticated scanning, or exploit execution.
- Runtime integration of Shannon or Strix (they require paid LLM keys; Shannon also requires WSL2 on Windows).
- The standalone stdio MCP server from the Gemini plan (deferred; the focused triage workflow was shipped).
- Automatic remediation or automatic finding closure.
- Any target other than the local Juice Shop lab.

## Deliverables

- Working dashboard code in `Opencode/` with `README.md`.
- `docs/GEMINI_RESEARCH.md`, `docs/GEMINI_PROMPT.md`, and `docs/gemini-raw.md`.
- `docs/EXAMPLE_TRIAGE_CSP.md` and `docs/EXAMPLE_TRIAGE_CSP.json` (real Gemini analysis).
- Screenshots in `screenshots/week-01` through `screenshots/week-05`.
- Weekly progress log in `PRACTICUM_LOG.md`.
- Clean git commit and a submission zip that excludes `vendor/`, `node_modules/`, and `Sam_ABM_Key.txt`.
