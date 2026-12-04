'use strict';

/**
 * Build data/remediation.json from the vendored reference repos.
 *
 * For every curated link the script:
 *   1. checks the file still exists,
 *   2. finds the referenced heading and records its line number,
 *   3. pins the GitHub URL to the cloned commit.
 *
 * Run with: node scripts/build-remediation.js
 */

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { topics: sourceTopics, rules } = require('./remediation-source');

const ROOT = path.resolve(__dirname, '..');
const VENDOR = path.join(ROOT, 'vendor');
const OUT_FILE = path.join(ROOT, 'data', 'remediation.json');

const SOURCES = {
  h4cker: {
    label: 'h4cker',
    dir: path.join(VENDOR, 'h4cker'),
    repo: 'https://github.com/The-Art-of-Hacking/h4cker',
    branch: 'master',
  },
  'Ultimate-Cybersecurity-Resources': {
    label: 'Ultimate-Cybersecurity-Resources',
    dir: path.join(VENDOR, 'Ultimate-Cybersecurity-Resources'),
    repo: 'https://github.com/DhanushNehru/Ultimate-Cybersecurity-Resources',
    branch: 'main',
  },
};

const warnings = [];

function currentCommit(source) {
  try {
    return execFileSync('git', ['-C', source.dir, 'rev-parse', 'HEAD'], {
      encoding: 'utf8',
      timeout: 15000,
    }).trim();
  } catch {
    warnings.push(`${source.label}: could not read the git commit; falling back to branch "${source.branch}".`);
    return source.branch;
  }
}

function encodePath(relativePath) {
  return relativePath.split('/').map(encodeURIComponent).join('/');
}

function blobUrl(source, relativePath, line) {
  const base = `${source.repo}/blob/${source.commit}/${encodePath(relativePath)}`;
  return line ? `${base}#L${line}` : base;
}

function findAnchorLine(filePath, anchor) {
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
  const needle = anchor.toLowerCase();
  const index = lines.findIndex((line) => line.toLowerCase().includes(needle));
  return index === -1 ? null : index + 1;
}

for (const source of Object.values(SOURCES)) {
  source.commit = currentCommit(source);
}

const outputTopics = {};
let linkCount = 0;

for (const [key, topic] of Object.entries(sourceTopics)) {
  const resolvedLinks = [];

  for (const link of topic.links || []) {
    const source = SOURCES[link.source];
    if (!source) {
      warnings.push(`${key}: unknown source "${link.source}" for "${link.title}".`);
      continue;
    }

    const filePath = path.join(source.dir, link.path);
    if (!fs.existsSync(filePath)) {
      warnings.push(`${key}: missing file in ${source.label}: ${link.path}`);
      continue;
    }

    let line = null;
    if (link.anchor) {
      line = findAnchorLine(filePath, link.anchor);
      if (!line) {
        warnings.push(`${key}: anchor "${link.anchor}" not found in ${source.label}/${link.path}`);
        continue;
      }
    }

    resolvedLinks.push({
      title: link.title,
      url: blobUrl(source, link.path, line),
      source: source.label,
      sourceLabel: source.label,
      kind: link.kind || 'Reference',
    });
    linkCount += 1;
  }

  outputTopics[key] = {
    label: topic.label,
    summary: topic.summary,
    steps: topic.steps || [],
    informational: Boolean(topic.informational),
    links: resolvedLinks,
  };
}

const payload = {
  generatedAt: new Date().toISOString(),
  sources: Object.values(SOURCES).map((source) => ({
    name: source.label,
    repo: source.repo,
    commit: source.commit,
  })),
  stats: {
    topics: Object.keys(outputTopics).length,
    links: linkCount,
  },
  topics: outputTopics,
  rules,
};

fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
fs.writeFileSync(OUT_FILE, `${JSON.stringify(payload, null, 2)}\n`);

console.log(`Wrote ${path.relative(ROOT, OUT_FILE)}`);
console.log(`Topics: ${payload.stats.topics} | verified links: ${linkCount}`);
for (const warning of warnings) {
  console.warn(`WARN ${warning}`);
}
if (warnings.length) {
  console.warn(`${warnings.length} warning(s) — review the generated file before shipping.`);
}
