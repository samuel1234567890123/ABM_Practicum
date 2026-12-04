'use strict';

/**
 * Build a bounded, evidence-linked triage prompt for one ZAP finding.
 *
 * The structure follows the human-gated remediation and validation phases in
 * santosomar/AI-agents-for-cybersecurity (part8_multi-agent_harness_spec):
 * recommendations only, evidence-attributed, and no invented exploits.
 */

function truncate(value, max) {
  const text = String(value == null ? '' : value).trim();
  if (text.length <= max) return text;
  return `${text.slice(0, max).trimEnd()}…`;
}

function buildTriagePrompt(finding) {
  const instances = (finding.instances || []).slice(0, 5).map((instance, index) => ({
    index: index + 1,
    uri: instance.uri || '',
    method: instance.method || '',
    param: instance.param || '',
    attack: truncate(instance.attack, 300),
    evidence: truncate(instance.evidence, 300),
  }));

  const remediation = finding.remediation
    ? {
        topic: finding.remediation.topic,
        summary: truncate(finding.remediation.summary, 700),
        steps: (finding.remediation.steps || []).slice(0, 5),
        links: (finding.remediation.links || []).slice(0, 5).map((link) => ({
          title: link.title,
          url: link.url,
          source: link.source,
        })),
      }
    : null;

  const payload = {
    id: finding.id,
    name: finding.name,
    risk: finding.risk,
    confidence: finding.confidence,
    cweId: finding.cweId,
    pluginId: finding.pluginId,
    site: finding.site,
    occurrences: finding.count,
    description: truncate(finding.description, 1400),
    zapSolution: truncate(finding.solution, 900),
    instances,
    knowledgeBase: remediation,
  };

  return [
    'You are a senior application security analyst reviewing exactly one OWASP ZAP finding.',
    '',
    'Rules:',
    '- Base every claim on the FINDING DATA below. If evidence is missing, say so explicitly.',
    '- This is a human-gated recommendation, not an autonomous exploit and not a fix deployment.',
    '- Do not invent a CVE, payload, or patch that the evidence does not support.',
    '- Keep the whole answer under 400 words.',
    '',
    'Return JSON only, with exactly this shape:',
    '{',
    '  "falsePositiveLikelihood": <integer 0-100>,',
    '  "severity": "High" | "Medium" | "Low" | "Informational",',
    '  "confidence": "High" | "Medium" | "Low",',
    '  "why": "<short evidence-based reasoning>",',
    '  "verificationSteps": ["<safe, read-only check>", "..."],',
    '  "remediation": ["<specific fix step>", "..."],',
    '  "patchSnippet": "<optional snippet, or empty string>",',
    '  "residualRisk": "<short>"',
    '}',
    '',
    'FINDING DATA:',
    JSON.stringify(payload, null, 2),
  ].join('\n');
}

module.exports = { buildTriagePrompt };
