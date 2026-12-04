'use strict';

/**
 * Reproducible Gemini research run for the practicum evidence.
 *
 * Reads docs/GEMINI_PROMPT.md, invokes the local Antigravity Gemini CLI in
 * read-only plan mode, and writes the full transcript to docs/gemini-raw.md.
 *
 * Run with: node scripts/run-gemini-research.js
 */

const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const AGY = 'C:\\Users\\Owner\\.gemini\\bin\\agy.exe';
const PROMPT_FILE = path.join(ROOT, 'docs', 'GEMINI_PROMPT.md');
const OUT_FILE = path.join(ROOT, 'docs', 'gemini-raw.md');

const prompt = fs.readFileSync(PROMPT_FILE, 'utf8');

const args = [
  `--add-dir=${ROOT}`,
  '--mode=plan',
  '--model=gemini-4-hydrogen-high',
  '--dangerously-skip-permissions',
  '--output-format=text',
  `--print=${prompt}`,
];

const started = Date.now();
const result = spawnSync(AGY, args, {
  encoding: 'utf8',
  maxBuffer: 100 * 1024 * 1024,
  timeout: 900000,
  windowsHide: true,
});
const elapsed = ((Date.now() - started) / 1000).toFixed(1);
const stdout = result.stdout || '';
const stderr = result.stderr || '';

fs.writeFileSync(
  OUT_FILE,
  stdout + (stderr ? `\n\n--- stderr ---\n${stderr}` : ''),
  'utf8',
);

console.log(
  `exit=${result.status} signal=${result.signal || 'none'} elapsed=${elapsed}s ` +
  `stdout=${stdout.length} stderr=${stderr.length}`,
);
if (result.error) console.error(result.error.message);
