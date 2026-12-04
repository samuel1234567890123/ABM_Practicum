const state = {
  findings: [],
  meta: null,
  history: [],
  activeId: null,
  viewingHistoryId: null,
  latestHistoryId: null,
  pollTimer: null,
};

const els = {
  targetLabel: document.getElementById('targetLabel'),
  connDot: document.getElementById('connDot'),
  connText: document.getElementById('connText'),
  scanBtn: document.getElementById('scanBtn'),
  scanLabel: document.querySelector('#scanBtn .btn-label'),
  scanSpinner: document.querySelector('#scanBtn .btn-spinner'),
  scanPanel: document.getElementById('scanPanel'),
  scanPulse: document.getElementById('scanPulse'),
  scanStatusText: document.getElementById('scanStatusText'),
  scanLog: document.getElementById('scanLog'),
  toggleLogBtn: document.getElementById('toggleLogBtn'),
  passCount: document.getElementById('passCount'),
  warnCount: document.getElementById('warnCount'),
  failCount: document.getElementById('failCount'),
  lastScanValue: document.getElementById('lastScanValue'),
  lastScanHint: document.getElementById('lastScanHint'),
  findingsSub: document.getElementById('findingsSub'),
  diffBadge: document.getElementById('diffBadge'),
  findingsBody: document.getElementById('findingsBody'),
  emptyState: document.getElementById('emptyState'),
  emptyText: document.getElementById('emptyText'),
  searchInput: document.getElementById('searchInput'),
  riskFilter: document.getElementById('riskFilter'),
  confidenceFilter: document.getElementById('confidenceFilter'),
  historyList: document.getElementById('historyList'),
  refreshHistoryBtn: document.getElementById('refreshHistoryBtn'),
  viewingBar: document.getElementById('viewingBar'),
  viewingText: document.getElementById('viewingText'),
  backToLatestBtn: document.getElementById('backToLatestBtn'),
  footerMeta: document.getElementById('footerMeta'),
};

function esc(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

function riskClass(risk) {
  const key = String(risk || '').toLowerCase();
  if (key === 'high') return 'badge-high';
  if (key === 'medium') return 'badge-medium';
  if (key === 'low') return 'badge-low';
  if (key === 'informational') return 'badge-informational';
  return 'badge-unknown';
}

function formatDate(iso) {
  if (!iso) return 'Unknown';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

function linkify(text) {
  return esc(text).replace(/(https?:\/\/[^\s<]+)/g,
    '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>');
}

async function api(path, options) {
  const res = await fetch(path, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

async function checkStatus() {
  try {
    const status = await api('/api/status');
    els.connDot.classList.toggle('is-up', !!status.running);
    els.connDot.classList.toggle('is-down', !status.running);
    els.connText.textContent = status.running ? `${status.container} running` : `${status.container} stopped`;
  } catch {
    els.connDot.classList.remove('is-up', 'is-down');
    els.connText.textContent = 'localhost';
  }
}

function renderSummary(meta) {
  const pass = meta && meta.pass != null ? meta.pass : null;
  const warn = meta && meta.warn != null ? meta.warn : null;
  const fail = meta && meta.fail != null ? meta.fail : null;
  els.passCount.textContent = pass == null ? '—' : pass;
  els.warnCount.textContent = warn == null ? '—' : warn;
  els.failCount.textContent = fail == null ? '—' : fail;
  els.lastScanValue.textContent = meta && meta.scannedAt ? formatDate(meta.scannedAt) : '—';
  els.lastScanHint.textContent = meta && meta.source
    ? `Source: ${meta.source}${meta.exitCode != null ? ` · exit ${meta.exitCode}` : ''}`
    : 'No scan yet';
}

function currentFilteredFindings() {
  const q = els.searchInput.value.trim().toLowerCase();
  const risk = els.riskFilter.value;
  const conf = els.confidenceFilter.value;
  return state.findings.filter((f) => {
    if (risk !== 'all' && f.risk !== risk) return false;
    if (conf !== 'all' && f.confidence !== conf) return false;
    if (!q) return true;
    const haystack = [
      f.name,
      f.description,
      f.solution,
      f.site,
      ...(f.instances || []).map((i) => i.uri),
    ].join(' ').toLowerCase();
    return haystack.includes(q);
  });
}

function renderFixBlock(finding) {
  const fix = finding.remediation;
  if (!fix) {
    return `
      <div class="detail-block full fix-learn is-empty">
        <h4>Fix &amp; Learn</h4>
        <p class="fix-none">No curated remediation for this finding yet.</p>
      </div>`;
  }

  const steps = (fix.steps || []).length
    ? `<ol class="fix-steps">${fix.steps.map((step) => `<li>${esc(step)}</li>`).join('')}</ol>`
    : '';
  const links = (fix.links || []).length
    ? `<ul class="fix-links">${fix.links.map((link) => `
        <li>
          <a href="${esc(link.url)}" target="_blank" rel="noopener noreferrer">${esc(link.title)}</a>
          <span class="link-source">${esc(link.sourceLabel || link.source || '')}${link.kind ? ` · ${esc(link.kind)}` : ''}</span>
        </li>`).join('')}</ul>`
    : '';
  const empty = !steps && !links;

  return `
    <div class="detail-block full fix-learn${empty ? ' is-empty' : ''}">
      <h4>Fix &amp; Learn <span class="fix-source">h4cker + Ultimate-Cybersecurity-Resources</span></h4>
      <p class="fix-summary">${esc(fix.summary || '')}</p>
      ${steps}
      ${links}
      ${empty ? '<p class="fix-none">Informational only — no action required.</p>' : ''}
      <p class="fix-credit">Knowledge base: ${esc((fix.sources || []).map((source) => source.name).join(' + '))}${fix.generatedAt ? ` · pinned ${esc(String(fix.generatedAt).slice(0, 10))}` : ''}</p>
    </div>`;
}

function triageLabel(status) {
  return ({
    open: 'Open',
    confirmed: 'Confirmed',
    'false-positive': 'False positive',
    fixed: 'Fixed',
  })[status] || 'Open';
}

function findingById(id) {
  return state.findings.find((finding) => finding.id === id) || null;
}

function renderEvidence(finding) {
  const instances = finding.instances || [];
  if (!instances.length) return '';

  const shown = instances.slice(0, 8).map((instance) => {
    const chips = [];
    if (instance.method) chips.push(`<span class="ev-chip">${esc(instance.method)}</span>`);
    if (instance.param) chips.push(`<span class="ev-chip">param: ${esc(instance.param)}</span>`);
    if (instance.attack) chips.push(`<span class="ev-chip ev-attack">attack: ${esc(instance.attack)}</span>`);
    if (instance.evidence) chips.push(`<span class="ev-chip ev-evidence">evidence: ${esc(instance.evidence)}</span>`);
    return `<li><a href="${esc(instance.uri)}" target="_blank" rel="noopener noreferrer">${esc(instance.uri)}</a>${chips.join('')}</li>`;
  }).join('');

  const more = instances.length > 8
    ? `<p class="evidence-more">Showing 8 of ${instances.length} recorded requests.</p>`
    : '';

  return `
    <div class="detail-block full">
      <h4>Request Evidence (${instances.length})</h4>
      <ul class="evidence-list">${shown}</ul>
      ${more}
    </div>`;
}

function renderTriage(finding) {
  const triage = finding.triage || {};
  const status = triage.status || 'open';
  const note = triage.note || '';
  const options = ['open', 'confirmed', 'false-positive', 'fixed']
    .map((value) => `<option value="${value}"${value === status ? ' selected' : ''}>${triageLabel(value)}</option>`)
    .join('');

  return `
    <div class="detail-block full triage-block" data-finding-id="${esc(finding.id)}">
      <h4>Triage &amp; AI Review</h4>
      <div class="triage-row">
        <label class="triage-field">Status
          <select class="triage-status">${options}</select>
        </label>
        <label class="triage-field triage-note-field">Analyst note
          <input class="triage-note" type="text" maxlength="2000" placeholder="Optional note…" value="${esc(note)}" />
        </label>
        <button class="btn btn-ghost btn-small triage-save" type="button">Save</button>
        <button class="btn btn-primary btn-small triage-ai" type="button">Generate AI Triage</button>
        <button class="btn btn-ghost btn-small triage-copy" type="button" hidden>Copy prompt</button>
      </div>
      <p class="triage-hint">Builds a ready-to-paste Gemini prompt from this finding, following the human-gated Part 8 pattern in <a href="https://github.com/santosomar/AI-agents-for-cybersecurity" target="_blank" rel="noopener noreferrer">AI-agents-for-cybersecurity</a>. No paid key needed. If <code>OLLAMA_MODEL</code> is set, it can answer inline.</p>
      <pre class="triage-output" hidden></pre>
    </div>`;
}

function updateTriageBadge(finding) {
  const row = Array.from(els.findingsBody.querySelectorAll('tr.row-main'))
    .find((tr) => tr.dataset.findingId === finding.id);
  if (!row) return;
  const slot = row.querySelector('.triage-badge-slot');
  if (!slot) return;
  const status = finding.triage && finding.triage.status;
  slot.innerHTML = status && status !== 'open'
    ? `<span class="triage-badge triage-${esc(status)}">${esc(triageLabel(status))}</span>`
    : '';
}

async function patchTriage(finding, status, note) {
  const data = await api(`/api/triage/${encodeURIComponent(finding.id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status, note }),
  });
  finding.triage = data.triage;
  updateTriageBadge(finding);
  return data.triage;
}

async function loadDiff() {
  try {
    const diff = await api('/api/diff');
    if (!diff.available) {
      els.diffBadge.hidden = true;
      return;
    }
    const parts = [];
    if (diff.added.length) parts.push(`+${diff.added.length} new`);
    if (diff.resolved.length) parts.push(`−${diff.resolved.length} resolved`);
    els.diffBadge.textContent = parts.length ? parts.join(' · ') : 'No change vs previous scan';
    els.diffBadge.className = `diff-badge${diff.added.length ? ' has-new' : ''}${diff.resolved.length ? ' has-resolved' : ''}`;
    els.diffBadge.hidden = false;
  } catch {
    els.diffBadge.hidden = true;
  }
}

function renderTable() {
  const filtered = currentFilteredFindings();
  const total = state.findings.length;
  els.findingsSub.textContent = total
    ? `${filtered.length} of ${total} finding${total === 1 ? '' : 's'}`
    : 'No findings loaded';

  if (!filtered.length) {
    els.findingsBody.innerHTML = '';
    els.emptyState.hidden = false;
    els.emptyText.textContent = total
      ? 'No findings match your filters.'
      : 'No findings yet. Run a scan to populate the dashboard.';
    return;
  }
  els.emptyState.hidden = true;

  const rows = filtered.map((f, index) => {
    const key = `${f.id}-${index}`;
    const urls = [...new Set((f.instances || []).map((i) => i.uri).filter(Boolean))];
    const urlItems = urls.length
      ? urls.map((u) => `<li><a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(u)}</a></li>`).join('')
      : '<li>No affected URLs recorded.</li>';
    const triageStatus = f.triage && f.triage.status;
    const triageBadge = triageStatus && triageStatus !== 'open'
      ? `<span class="triage-badge triage-${esc(triageStatus)}">${esc(triageLabel(triageStatus))}</span>`
      : '';

    return `
      <tr class="row-main" data-key="${esc(key)}" data-finding-id="${esc(f.id)}">
        <td><span class="badge ${riskClass(f.risk)}">${esc(f.risk)}</span></td>
        <td>
          <span class="finding-name">${esc(f.name)}<span class="triage-badge-slot">${triageBadge}</span></span>
          <span class="finding-site">${esc(f.site || '')}</span>
        </td>
        <td><span class="count-chip">${esc(f.count)}</span></td>
        <td><span class="conf">${esc(f.confidence)}</span></td>
        <td><span class="cwe">${f.cweId ? 'CWE-' + esc(f.cweId) : '—'}</span></td>
        <td><div class="desc-cell">${esc(f.description)}</div></td>
      </tr>
      <tr class="detail-row" hidden>
        <td colspan="6">
          <div class="detail-grid">
            <div class="detail-block full">
              <h4>Description</h4>
              <p>${esc(f.description) || '—'}</p>
            </div>
            <div class="detail-block">
              <h4>Recommended Fix</h4>
              <p>${esc(f.solution) || '—'}</p>
            </div>
            <div class="detail-block">
              <h4>References</h4>
              <p>${linkify(f.reference) || '—'}</p>
            </div>
            ${renderEvidence(f)}
            ${renderFixBlock(f)}
            ${renderTriage(f)}
            <div class="detail-block full">
              <h4>Affected URLs (${urls.length})</h4>
              <ul class="url-list">${urlItems}</ul>
            </div>
          </div>
        </td>
      </tr>`;
  });

  els.findingsBody.innerHTML = rows.join('');
}

function renderHistory() {
  if (!state.history.length) {
    els.historyList.innerHTML = '<div class="history-empty">No scan history yet. Run a scan to create one.</div>';
    return;
  }
  els.historyList.innerHTML = state.history.map((item, index) => {
    const isLatest = index === 0;
    const active = state.activeId === item.id;
    const pass = item.pass == null ? '<span class="stat-chip stat-na">Pass —</span>' : `<span class="stat-chip stat-pass">Pass ${esc(item.pass)}</span>`;
    const warn = item.warn == null ? '<span class="stat-chip stat-na">Warn —</span>' : `<span class="stat-chip stat-warn">Warn ${esc(item.warn)}</span>`;
    const fail = item.fail == null ? '<span class="stat-chip stat-na">Fail —</span>' : `<span class="stat-chip stat-fail">Fail ${esc(item.fail)}</span>`;
    return `
      <button class="history-card${active ? ' is-active' : ''}" data-id="${esc(item.id)}">
        <div class="history-top">
          <span class="history-id">${esc(item.id)}</span>
          ${isLatest ? '<span class="history-badge">Latest</span>' : ''}
        </div>
        <div class="history-date">${esc(formatDate(item.scannedAt))}</div>
        <div class="history-target">${esc(item.target || '')}</div>
        <div class="history-stats">${pass}${warn}${fail}</div>
      </button>`;
  }).join('');
}

function renderPayload(payload, historyId = null) {
  state.findings = payload.findings || [];
  state.meta = payload.meta || null;
  state.viewingHistoryId = historyId;
  state.activeId = historyId;

  if (payload.meta && payload.meta.target) {
    els.targetLabel.textContent = payload.meta.target;
  }
  els.footerMeta.textContent = payload.meta && payload.meta.zapVersion
    ? `ZAP ${payload.meta.zapVersion}`
    : '';

  renderSummary(payload.meta);
  renderTable();
  renderHistory();

  if (historyId && historyId !== state.latestHistoryId) {
    els.viewingBar.hidden = false;
    els.viewingText.textContent = `Viewing historical scan from ${formatDate(payload.meta && payload.meta.scannedAt)}`;
  } else {
    els.viewingBar.hidden = true;
  }
}

async function loadLatest() {
  try {
    const payload = await api('/api/report');
    const latestId = state.history.length ? state.history[0].id : null;
    renderPayload(payload, latestId);
  } catch (err) {
    els.findingsSub.textContent = `Failed to load report: ${err.message}`;
  }
}

async function refreshHistory() {
  try {
    const data = await api('/api/history');
    state.history = data.items || [];
    state.latestHistoryId = state.history.length ? state.history[0].id : null;
  } catch {
    state.history = [];
    state.latestHistoryId = null;
  }
  renderHistory();
}

async function loadHistory(id) {
  try {
    const payload = await api(`/api/history/${encodeURIComponent(id)}`);
    renderPayload(payload, id);
  } catch (err) {
    els.findingsSub.textContent = `Failed to load scan: ${err.message}`;
  }
}

function setScanUi(running, message) {
  els.scanBtn.disabled = running;
  els.scanSpinner.hidden = !running;
  els.scanLabel.textContent = running ? 'Scanning…' : 'Run New Scan';
  els.scanStatusText.textContent = message || (running ? 'Scan in progress…' : 'Scan complete');
}

function appendLogs(logs) {
  els.scanLog.textContent = logs.join('\n');
  els.scanLog.scrollTop = els.scanLog.scrollHeight;
}

async function pollJob(jobId) {
  clearInterval(state.pollTimer);
  state.pollTimer = setInterval(async () => {
    try {
      const job = await api(`/api/scan/status/${encodeURIComponent(jobId)}`);
      appendLogs(job.logs || []);
      if (job.status === 'running') {
        return;
      }
      clearInterval(state.pollTimer);
      state.pollTimer = null;
      if (job.status === 'done') {
        els.scanPulse.classList.add('is-done');
        setScanUi(false, 'Scan complete — results saved to history.');
        await refreshHistory();
        await loadLatest();
        await loadDiff();
        checkStatus();
      } else {
        els.scanPulse.classList.add('is-failed');
        setScanUi(false, `Scan failed: ${job.error || 'unknown error'}`);
        checkStatus();
      }
    } catch (err) {
      clearInterval(state.pollTimer);
      state.pollTimer = null;
      els.scanPulse.classList.add('is-failed');
      setScanUi(false, `Lost connection to scan: ${err.message}`);
    }
  }, 1500);
}

async function runScan() {
  els.scanPanel.hidden = false;
  els.scanLog.textContent = '';
  els.scanPulse.classList.remove('is-done', 'is-failed');
  setScanUi(true, 'Starting OWASP ZAP baseline scan…');
  els.scanBtn.disabled = true;

  try {
    const data = await api('/api/scan', { method: 'POST' });
    await pollJob(data.jobId);
  } catch (err) {
    if (err.status === 409 && err.data && err.data.jobId) {
      await pollJob(err.data.jobId);
      return;
    }
    els.scanPulse.classList.add('is-failed');
    setScanUi(false, `Could not start scan: ${err.message}`);
    checkStatus();
  }
}

els.scanBtn.addEventListener('click', runScan);
els.refreshHistoryBtn.addEventListener('click', refreshHistory);
els.backToLatestBtn.addEventListener('click', loadLatest);
els.searchInput.addEventListener('input', renderTable);
els.riskFilter.addEventListener('change', renderTable);
els.confidenceFilter.addEventListener('change', renderTable);
els.toggleLogBtn.addEventListener('click', () => {
  const hidden = els.scanLog.hidden;
  els.scanLog.hidden = !hidden;
  els.toggleLogBtn.textContent = hidden ? 'Hide log' : 'Show log';
});

els.findingsBody.addEventListener('click', (event) => {
  if (event.target.closest('a')) return;
  const row = event.target.closest('tr.row-main');
  if (!row) return;
  const detail = row.nextElementSibling;
  if (detail && detail.classList.contains('detail-row')) {
    detail.hidden = !detail.hidden;
  }
});

els.findingsBody.addEventListener('click', async (event) => {
  const aiBtn = event.target.closest('.triage-ai');
  const copyBtn = event.target.closest('.triage-copy');
  const saveBtn = event.target.closest('.triage-save');
  if (!aiBtn && !copyBtn && !saveBtn) return;

  const block = event.target.closest('.triage-block');
  if (!block) return;
  const finding = findingById(block.dataset.findingId);
  if (!finding) return;
  const hint = block.querySelector('.triage-hint');
  const output = block.querySelector('.triage-output');

  if (copyBtn) {
    const prompt = copyBtn.dataset.prompt || '';
    try {
      await navigator.clipboard.writeText(prompt);
      copyBtn.textContent = 'Copied';
      setTimeout(() => { copyBtn.textContent = 'Copy prompt'; }, 1500);
    } catch {
      hint.textContent = 'Clipboard unavailable — select the prompt text manually.';
    }
    return;
  }

  if (saveBtn) {
    const status = block.querySelector('.triage-status').value;
    const note = block.querySelector('.triage-note').value;
    saveBtn.disabled = true;
    try {
      await patchTriage(finding, status, note);
      hint.textContent = 'Triage saved.';
    } catch (err) {
      hint.textContent = `Save failed: ${err.message}`;
    } finally {
      saveBtn.disabled = false;
    }
    return;
  }

  aiBtn.disabled = true;
  const original = aiBtn.textContent;
  aiBtn.textContent = 'Generating…';
  if (output) {
    output.hidden = false;
    output.textContent = 'Building triage prompt…';
  }
  try {
    const data = await api(`/api/triage/${encodeURIComponent(finding.id)}`, { method: 'POST' });
    if (output) {
      output.textContent = data.mode === 'ollama' ? data.analysis : data.prompt;
    }
    const copy = block.querySelector('.triage-copy');
    if (copy) {
      copy.dataset.prompt = data.prompt || '';
      copy.hidden = false;
    }
    if (data.warning) hint.textContent = data.warning;
    else if (data.mode === 'ollama') hint.textContent = 'Inline Ollama analysis complete.';
    else hint.textContent = 'Prompt ready. Copy it into Gemini for analysis.';
  } catch (err) {
    if (output) output.textContent = `Triage failed: ${err.message}`;
    hint.textContent = 'Could not generate triage.';
  } finally {
    aiBtn.disabled = false;
    aiBtn.textContent = original;
  }
});

els.findingsBody.addEventListener('change', async (event) => {
  const select = event.target.closest('.triage-status');
  if (!select) return;
  const block = select.closest('.triage-block');
  const finding = findingById(block.dataset.findingId);
  if (!finding) return;
  const hint = block.querySelector('.triage-hint');
  try {
    await patchTriage(finding, select.value, block.querySelector('.triage-note').value);
    hint.textContent = 'Status saved.';
  } catch (err) {
    hint.textContent = `Save failed: ${err.message}`;
  }
});

els.historyList.addEventListener('click', (event) => {
  const card = event.target.closest('.history-card');
  if (!card) return;
  loadHistory(card.dataset.id);
});

async function init() {
  await refreshHistory();
  await loadLatest();
  await loadDiff();
  checkStatus();
}

init();
