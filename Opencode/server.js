const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn, execFile } = require('child_process');
const { buildTriagePrompt } = require('./scripts/triage-prompt');

const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, 'public');
const REPORTS_DIR = path.join(ROOT, 'zap-reports');
const HISTORY_DIR = path.join(REPORTS_DIR, 'history');
const LATEST_REPORT = path.join(REPORTS_DIR, 'zap_report.json');
const LATEST_META = path.join(REPORTS_DIR, 'zap_report.meta.json');
const KB_FILE = path.join(ROOT, 'data', 'remediation.json');
const TRIAGE_FILE = path.join(REPORTS_DIR, 'triage.json');

const HOST = '127.0.0.1';
const PORT = Number(process.env.PORT) || 3333;
const CONTAINER = process.env.JUICE_CONTAINER || 'juice-shop';
const TARGET = process.env.JUICE_TARGET || 'http://127.0.0.1:3000';
const ZAP_IMAGE = process.env.ZAP_IMAGE || 'zaproxy/zap-stable';

const jobs = new Map();
let activeJobId = null;
const knowledgeBase = readJson(KB_FILE, null);
let triageStore = readJson(TRIAGE_FILE, {});
if (!triageStore || typeof triageStore !== 'object' || Array.isArray(triageStore)) {
  triageStore = {};
}

for (const dir of [REPORTS_DIR, HISTORY_DIR]) {
  fs.mkdirSync(dir, { recursive: true });
}

function readJson(file, fallback = null) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return fallback;
  }
}

function writeJson(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
}

function toArray(value) {
  if (value == null) return [];
  return Array.isArray(value) ? value : [value];
}

function stripHtml(input) {
  if (!input) return '';
  return String(input)
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|li|div|h[1-6])>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\r/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const RISK_BY_CODE = { 3: 'High', 2: 'Medium', 1: 'Low', 0: 'Informational' };
const CONFIDENCE_BY_CODE = { 3: 'High', 2: 'Medium', 1: 'Low', 0: 'False Positive' };

function normalizeReport(raw, extraMeta = {}) {
  const sites = toArray(raw && raw.site);
  const findings = [];
  const insights = toArray(raw && raw.insights).map((i) => ({
    level: i.level || '',
    reason: i.reason || '',
    description: i.description || '',
    statistic: i.statistic != null ? String(i.statistic) : '',
    key: i.key || '',
  }));

  let target = TARGET;
  let firstSite = null;

  for (const site of sites) {
    if (!firstSite) firstSite = site;
    const siteName = site['@name'] || site['@host'] || '';
    for (const alert of toArray(site.alerts)) {
      const riskCode = Number(alert.riskcode);
      const code = Number.isFinite(riskCode) ? riskCode : 0;
      const instances = toArray(alert.instances).map((inst) => ({
        uri: inst.uri || '',
        method: inst.method || '',
        param: inst.param || '',
        attack: stripHtml(inst.attack || ''),
        evidence: stripHtml(inst.evidence || ''),
      }));
      findings.push({
        id: `${alert.pluginid || 'rule'}-${alert.alertRef || ''}`,
        pluginId: String(alert.pluginid || ''),
        alertRef: String(alert.alertRef || ''),
        name: alert.name || alert.alert || 'Unknown finding',
        riskCode: code,
        risk: RISK_BY_CODE[code] || 'Informational',
        riskDesc: alert.riskdesc || '',
        confidence: CONFIDENCE_BY_CODE[Number(alert.confidence)] || 'Unknown',
        count: Number(alert.count) || instances.length,
        cweId: String(alert.cweid || ''),
        wascId: String(alert.wascid || ''),
        description: stripHtml(alert.desc || ''),
        solution: stripHtml(alert.solution || ''),
        reference: stripHtml(alert.reference || ''),
        otherInfo: stripHtml(alert.otherinfo || ''),
        site: siteName,
        instances,
      });
    }
  }

  if (firstSite && firstSite['@name']) target = firstSite['@name'];

  const metaFile = readJson(LATEST_META, null);
  const normalizedMeta = {
    target,
    scannedAt: extraMeta.scannedAt || (raw && raw.created) || (metaFile && metaFile.scannedAt) || null,
    generated: (raw && raw['@generated']) || (metaFile && metaFile.generated) || null,
    zapVersion: (raw && raw['@version']) || (metaFile && metaFile.zapVersion) || null,
    pass: extraMeta.pass !== undefined ? extraMeta.pass : metaFile ? metaFile.pass : null,
    warn: extraMeta.warn !== undefined ? extraMeta.warn : metaFile ? metaFile.warn : null,
    fail: extraMeta.fail !== undefined ? extraMeta.fail : metaFile ? metaFile.fail : null,
    exitCode: extraMeta.exitCode !== undefined ? extraMeta.exitCode : metaFile ? metaFile.exitCode : null,
    durationMs: extraMeta.durationMs !== undefined ? extraMeta.durationMs : metaFile ? metaFile.durationMs : null,
    source: extraMeta.source || (metaFile && metaFile.source) || 'import',
  };

  if (normalizedMeta.warn == null) {
    normalizedMeta.warn = findings.filter((f) => f.riskCode < 3).length;
  }
  if (normalizedMeta.fail == null) {
    normalizedMeta.fail = findings.filter((f) => f.riskCode >= 3).length;
  }

  return { meta: normalizedMeta, findings: attachRemediation(findings), insights };
}

function remediationFor(finding) {
  if (!knowledgeBase || !Array.isArray(knowledgeBase.rules)) return null;

  const pluginId = String(finding.pluginId || '');
  const cwe = String(finding.cweId || '');
  const name = String(finding.name || '').toLowerCase();

  for (const rule of knowledgeBase.rules) {
    const pluginMatch = Array.isArray(rule.pluginIds) && rule.pluginIds.includes(pluginId);
    const keywordMatch = Array.isArray(rule.keywords)
      ? rule.keywords.some((keyword) => name.includes(String(keyword).toLowerCase()))
      : true;
    const cweMatch = rule.cwe != null && String(rule.cwe) === cwe;
    const keywordOnlyMatch = rule.cwe == null && Array.isArray(rule.keywords) && keywordMatch;

    if (pluginMatch || (cweMatch && keywordMatch) || keywordOnlyMatch) {
      const topic = knowledgeBase.topics && knowledgeBase.topics[rule.topic];
      if (!topic) return null;
      return {
        ...topic,
        topic: rule.topic,
        sources: knowledgeBase.sources || [],
        generatedAt: knowledgeBase.generatedAt || null,
      };
    }
  }

  return null;
}

function attachRemediation(findings) {
  return findings.map((finding) => ({
    ...finding,
    remediation: remediationFor(finding),
    triage: triageStore[finding.id] || null,
  }));
}

function saveTriage(id, patch) {
  const current = triageStore[id] || {};
  const entry = { ...current, ...patch, updatedAt: new Date().toISOString() };
  triageStore[id] = entry;
  writeJson(TRIAGE_FILE, triageStore);
  return entry;
}

function findingKey(finding) {
  return finding.id || `${finding.pluginId || 'rule'}-${finding.name || 'finding'}`;
}

function findFinding(id) {
  const raw = readJson(LATEST_REPORT, null);
  if (raw) {
    const latest = normalizeReport(raw).findings.find((finding) => finding.id === id);
    if (latest) return latest;
  }

  for (const item of listHistory()) {
    const data = readJson(path.join(HISTORY_DIR, `${item.id}.json`), null);
    if (!data) continue;
    const hit = (data.findings || []).find((finding) => finding.id === id);
    if (hit) {
      return {
        ...hit,
        remediation: remediationFor(hit),
        triage: triageStore[hit.id] || null,
      };
    }
  }
  return null;
}

function readBody(req, callback) {
  let body = '';
  req.on('data', (chunk) => {
    body += chunk;
    if (body.length > 1_000_000) req.destroy();
  });
  req.on('end', () => {
    if (!body) return callback(null, {});
    try {
      return callback(null, JSON.parse(body));
    } catch (err) {
      return callback(err);
    }
  });
  req.on('error', callback);
}

async function runOllama(prompt) {
  const model = process.env.OLLAMA_MODEL;
  const base = (process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434').replace(/\/+$/, '');
  const response = await fetch(`${base}/api/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model, prompt, stream: false }),
    signal: AbortSignal.timeout(120000),
  });
  if (!response.ok) throw new Error(`Ollama returned HTTP ${response.status}`);
  const data = await response.json();
  return data.response || '';
}

function scanDiff() {
  const items = listHistory();
  if (items.length < 2) {
    return { available: false, added: [], resolved: [], unchanged: 0 };
  }

  const latest = readJson(path.join(HISTORY_DIR, `${items[0].id}.json`), null);
  const previous = readJson(path.join(HISTORY_DIR, `${items[1].id}.json`), null);
  if (!latest || !previous) {
    return { available: false, added: [], resolved: [], unchanged: 0 };
  }

  const toMap = (data) => new Map((data.findings || []).map((finding) => [findingKey(finding), finding]));
  const latestMap = toMap(latest);
  const previousMap = toMap(previous);

  const added = [...latestMap.entries()]
    .filter(([key]) => !previousMap.has(key))
    .map(([, finding]) => finding.name);
  const resolved = [...previousMap.entries()]
    .filter(([key]) => !latestMap.has(key))
    .map(([, finding]) => finding.name);
  const unchanged = [...latestMap.keys()].filter((key) => previousMap.has(key)).length;

  return {
    available: true,
    latestId: latest.meta && latest.meta.id,
    previousId: previous.meta && previous.meta.id,
    added,
    resolved,
    unchanged,
  };
}

function latestReportPayload() {
  const raw = readJson(LATEST_REPORT, null);
  if (!raw) {
    return { meta: null, findings: [], insights: [] };
  }
  return normalizeReport(raw);
}

function historyMeta(item) {
  return {
    id: item.id,
    target: item.target,
    scannedAt: item.scannedAt,
    pass: item.pass,
    warn: item.warn,
    fail: item.fail,
    exitCode: item.exitCode,
    durationMs: item.durationMs,
    source: item.source,
  };
}

function listHistory() {
  let files = [];
  try {
    files = fs.readdirSync(HISTORY_DIR).filter((f) => f.endsWith('.json'));
  } catch {
    files = [];
  }
  const items = [];
  for (const file of files) {
    const data = readJson(path.join(HISTORY_DIR, file), null);
    if (data && data.meta) items.push(historyMeta({ id: data.meta.id || file.replace(/\.json$/, ''), ...data.meta }));
  }
  items.sort((a, b) => String(b.scannedAt || '').localeCompare(String(a.scannedAt || '')));
  return items;
}

function historyIdFrom(dateString) {
  const date = dateString ? new Date(dateString) : new Date();
  const dt = Number.isNaN(date.getTime()) ? new Date() : date;
  return dt.toISOString().replace(/[:.]/g, '-');
}

function persistHistory(payload, meta) {
  const id = historyIdFrom(meta.scannedAt);
  const item = {
    meta: { ...meta, id },
    findings: payload.findings,
    insights: payload.insights,
  };
  writeJson(path.join(HISTORY_DIR, `${id}.json`), item);
  return id;
}

function seedHistoryIfEmpty() {
  if (listHistory().length > 0) return;
  if (!fs.existsSync(LATEST_REPORT)) return;
  const payload = latestReportPayload();
  if (!payload.findings.length && !payload.meta) return;
  persistHistory(payload, { ...payload.meta, source: payload.meta.source || 'import' });
}

function parseScanCounts(text) {
  const pick = (label) => {
    const matches = [...String(text).matchAll(new RegExp(`${label}:\\s*(\\d+)`, 'g'))];
    return matches.length ? Number(matches[matches.length - 1][1]) : null;
  };
  return {
    pass: pick('PASS'),
    warn: pick('WARN-NEW'),
    fail: pick('FAIL-NEW'),
  };
}

function checkContainer(callback) {
  execFile('docker', ['inspect', '-f', '{{.State.Running}}', CONTAINER], { timeout: 15000 }, (err, stdout) => {
    if (err) {
      callback(`Could not inspect Docker container "${CONTAINER}". Is Docker running?`);
      return;
    }
    if (String(stdout).trim() !== 'true') {
      callback(`Container "${CONTAINER}" is not running. Start it before scanning.`);
      return;
    }
    callback(null);
  });
}

function startScan() {
  if (activeJobId && jobs.get(activeJobId) && jobs.get(activeJobId).status === 'running') {
    return { error: 'A scan is already running.', jobId: activeJobId };
  }

  const id = `scan-${Date.now()}`;
  const job = {
    id,
    status: 'running',
    startedAt: new Date().toISOString(),
    finishedAt: null,
    exitCode: null,
    logs: [],
    error: null,
    resultId: null,
  };
  jobs.set(id, job);
  activeJobId = id;

  const addLog = (chunk) => {
    const lines = String(chunk).split(/\r?\n/).filter((l) => l.length);
    for (const line of lines) {
      job.logs.push(line);
    }
    if (job.logs.length > 800) job.logs = job.logs.slice(-800);
  };

  checkContainer((containerError) => {
    if (containerError) {
      job.status = 'failed';
      job.error = containerError;
      job.finishedAt = new Date().toISOString();
      activeJobId = null;
      return;
    }

    const startedAtMs = Date.now();
    const args = [
      'run', '--rm',
      '--network', `container:${CONTAINER}`,
      '-v', `${REPORTS_DIR}:/zap/wrk:rw`,
      ZAP_IMAGE,
      'zap-baseline.py',
      '-t', TARGET,
      '-r', 'zap_report.html',
      '-J', 'zap_report.json',
      '-w', 'zap_report.md',
    ];

    addLog(`$ docker ${args.join(' ')}`);
    let child;
    try {
      child = spawn('docker', args, { windowsHide: true });
    } catch (err) {
      job.status = 'failed';
      job.error = err.message;
      job.finishedAt = new Date().toISOString();
      activeJobId = null;
      return;
    }

    let combined = '';
    child.stdout.on('data', (d) => { const s = d.toString(); combined += s; addLog(s); });
    child.stderr.on('data', (d) => { const s = d.toString(); combined += s; addLog(s); });
    child.on('error', (err) => {
      job.status = 'failed';
      job.error = err.message;
      job.finishedAt = new Date().toISOString();
      activeJobId = null;
    });
    child.on('close', (code) => {
      job.exitCode = code;
      job.finishedAt = new Date().toISOString();
      job.durationMs = Date.now() - startedAtMs;
      const counts = parseScanCounts(combined);

      const raw = readJson(LATEST_REPORT, null);
      if (!raw) {
        job.status = 'failed';
        job.error = 'Scan finished but no ZAP JSON report was produced.';
        activeJobId = null;
        return;
      }

      const payload = normalizeReport(raw, {
        pass: counts.pass,
        warn: counts.warn,
        fail: counts.fail,
        exitCode: code,
        durationMs: job.durationMs,
        source: 'scan',
        scannedAt: (raw && raw.created) || new Date().toISOString(),
      });

      const meta = {
        ...payload.meta,
        exitCode: code,
        durationMs: job.durationMs,
        source: 'scan',
      };
      writeJson(LATEST_META, meta);
      job.resultId = persistHistory(payload, meta);
      job.status = 'done';
      activeJobId = null;
    });
  });

  return { jobId: id };
}

const CONTENT_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.png': 'image/png',
};

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

function serveStatic(req, res, pathname) {
  const rel = pathname === '/' ? 'index.html' : decodeURIComponent(pathname).replace(/^\/+/, '');
  const filePath = path.join(PUBLIC_DIR, rel);
  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': CONTENT_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
    });
    res.end(data);
  });
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${HOST}:${PORT}`);
  const pathname = url.pathname;
  const method = req.method || 'GET';

  if (pathname === '/api/status' && method === 'GET') {
    checkContainer((error) => {
      sendJson(res, 200, {
        container: CONTAINER,
        running: !error,
        error: error || null,
        target: TARGET,
      });
    });
    return;
  }

  if (pathname === '/api/knowledge' && method === 'GET') {
    if (!knowledgeBase) {
      sendJson(res, 200, { enabled: false, generatedAt: null, sources: [], stats: null, topics: [] });
      return;
    }
    sendJson(res, 200, {
      enabled: true,
      generatedAt: knowledgeBase.generatedAt || null,
      sources: knowledgeBase.sources || [],
      stats: knowledgeBase.stats || null,
      topics: Object.entries(knowledgeBase.topics || {}).map(([id, topic]) => ({
        id,
        label: topic.label,
        links: (topic.links || []).length,
      })),
    });
    return;
  }

  if (pathname === '/api/triage' && method === 'GET') {
    sendJson(res, 200, { items: triageStore });
    return;
  }

  if (pathname === '/api/diff' && method === 'GET') {
    sendJson(res, 200, scanDiff());
    return;
  }

  if (pathname.startsWith('/api/triage/') && (method === 'POST' || method === 'PATCH')) {
    const id = decodeURIComponent(pathname.slice('/api/triage/'.length));
    const finding = findFinding(id);
    if (!finding) {
      sendJson(res, 404, { error: 'Finding not found.' });
      return;
    }

    if (method === 'POST') {
      const prompt = buildTriagePrompt(finding);
      if (!process.env.OLLAMA_MODEL) {
        sendJson(res, 200, { mode: 'prompt-only', prompt });
        return;
      }
      runOllama(prompt)
        .then((analysis) => sendJson(res, 200, { mode: 'ollama', prompt, analysis }))
        .catch((err) => sendJson(res, 200, {
          mode: 'prompt-only',
          prompt,
          warning: `Ollama unavailable: ${err.message}`,
        }));
      return;
    }

    readBody(req, (err, body) => {
      if (err) {
        sendJson(res, 400, { error: 'Invalid JSON body.' });
        return;
      }
      const allowed = new Set(['open', 'confirmed', 'false-positive', 'fixed']);
      if (!allowed.has(body.status)) {
        sendJson(res, 400, { error: 'Invalid triage status.' });
        return;
      }
      const note = typeof body.note === 'string' ? body.note.slice(0, 2000) : '';
      const triage = saveTriage(id, { status: body.status, note });
      sendJson(res, 200, { id, triage });
    });
    return;
  }

  if (pathname === '/api/report' && method === 'GET') {
    sendJson(res, 200, latestReportPayload());
    return;
  }

  if (pathname === '/api/history' && method === 'GET') {
    sendJson(res, 200, { items: listHistory() });
    return;
  }

  if (pathname.startsWith('/api/history/') && method === 'GET') {
    const id = decodeURIComponent(pathname.slice('/api/history/'.length));
    const data = readJson(path.join(HISTORY_DIR, `${id}.json`), null);
    if (!data) {
      sendJson(res, 404, { error: 'Scan not found.' });
      return;
    }
    sendJson(res, 200, { meta: data.meta, findings: attachRemediation(data.findings || []), insights: data.insights || [] });
    return;
  }

  if (pathname === '/api/scan' && method === 'POST') {
    const result = startScan();
    if (result.error) {
      sendJson(res, 409, result);
      return;
    }
    sendJson(res, 202, result);
    return;
  }

  if (pathname.startsWith('/api/scan/status/') && method === 'GET') {
    const id = decodeURIComponent(pathname.slice('/api/scan/status/'.length));
    const job = jobs.get(id);
    if (!job) {
      sendJson(res, 404, { error: 'Job not found.' });
      return;
    }
    sendJson(res, 200, {
      id: job.id,
      status: job.status,
      exitCode: job.exitCode,
      startedAt: job.startedAt,
      finishedAt: job.finishedAt,
      resultId: job.resultId,
      error: job.error,
      logs: job.logs.slice(-200),
    });
    return;
  }

  if (pathname.startsWith('/api/')) {
    sendJson(res, 404, { error: 'Unknown API endpoint.' });
    return;
  }

  if (method !== 'GET' && method !== 'HEAD') {
    res.writeHead(405);
    res.end('Method not allowed');
    return;
  }

  serveStatic(req, res, pathname);
});

seedHistoryIfEmpty();

server.listen(PORT, HOST, () => {
  console.log(`ZAP Security Dashboard running at http://${HOST}:${PORT}`);
  console.log(`Juice Shop container: ${CONTAINER} | Target: ${TARGET}`);
});
