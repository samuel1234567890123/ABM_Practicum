'use strict';

/**
 * Curated source map for the "Fix & Learn" panel.
 *
 * Each topic lists plain-English fix guidance plus the exact pages in the
 * vendored reference repos that support it. The build script resolves the
 * heading to a line number and pins the GitHub URL to the cloned commit, so
 * links stay stable even if the upstream repos change.
 */

const H4CKER = 'h4cker';
const ULTIMATE = 'Ultimate-Cybersecurity-Resources';

const topics = {
  csp: {
    label: 'Content Security Policy (CSP)',
    summary:
      'ZAP found responses without a Content-Security-Policy header. CSP tells the browser which scripts, styles, frames, and other resources may load, which limits the impact of XSS and injection bugs.',
    steps: [
      'Add a Content-Security-Policy response header at the web server or reverse proxy.',
      'Roll it out in Content-Security-Policy-Report-Only mode first, review the violation reports, then enforce it.',
      'Prefer nonce- or hash-based script-src rules over broad domain allow-lists.',
    ],
    links: [
      {
        source: H4CKER,
        path: '.github/skills/codeguard/rules/codeguard-0-client-side-web-security.md',
        anchor: '### Content Security Policy (CSP)',
        title: 'CodeGuard: CSP rules and a baseline policy',
        kind: 'Fix guide',
      },
      {
        source: H4CKER,
        path: 'cybersecurity-domains/cryptography-pki/cryptography-and-pki/tutorials/tls-ssl-guide.md',
        anchor: '# Content Security Policy',
        title: 'Security headers in Nginx, including CSP',
        kind: 'Config example',
      },
      {
        source: H4CKER,
        path: 'cybersecurity-domains/application-security/web-application-testing/README.md',
        anchor: '### CSP',
        title: 'CSP testing notes and bypass references',
        kind: 'Test notes',
      },
      {
        source: ULTIMATE,
        path: 'cybersecurity resources/pdf/Owasp Testing Guide v4 ( PDFDrive ).pdf',
        title: 'OWASP Testing Guide v4 (PDF)',
        kind: 'Further reading',
      },
      {
        source: ULTIMATE,
        path: "cybersecurity resources/pdf/The Web Application Hacker's Handbook - WordPress.com ( PDFDrive ).pdf",
        title: "The Web Application Hacker's Handbook (PDF)",
        kind: 'Further reading',
      },
    ],
  },

  cors: {
    label: 'Cross-Origin Resource Sharing (CORS)',
    summary:
      'The app sends permissive cross-domain headers. A wildcard or reflected Origin together with credentials lets other sites read authenticated responses.',
    steps: [
      'Replace Access-Control-Allow-Origin: * with an explicit allow-list of trusted origins.',
      'Only send Access-Control-Allow-Credentials: true for an exact origin — never combined with *.',
      'Validate the Origin header on the server and reject preflights from unknown origins.',
    ],
    links: [
      {
        source: H4CKER,
        path: '.github/skills/codeguard/rules/codeguard-0-client-side-web-security.md',
        anchor: '### HTML5, CORS, WebSockets, Storage',
        title: 'CodeGuard: CORS rules and misconfiguration checklist',
        kind: 'Fix guide',
      },
      {
        source: H4CKER,
        path: 'cybersecurity-domains/application-security/web-application-testing/api_security_assessment_README.md',
        anchor: '### 9. CORS Configuration',
        title: 'API assessment: CORS checks (wildcard, credentials, reflection)',
        kind: 'Test checklist',
      },
      {
        source: ULTIMATE,
        path: 'cybersecurity resources/pdf/Hacking APIs Breaking Web Application Programming Interfaces (Corey J. Ball).pdf',
        title: 'Hacking APIs (PDF)',
        kind: 'Further reading',
      },
      {
        source: ULTIMATE,
        path: "cybersecurity resources/pdf/The Web Application Hacker's Handbook - WordPress.com ( PDFDrive ).pdf",
        title: "The Web Application Hacker's Handbook (PDF)",
        kind: 'Further reading',
      },
    ],
  },

  'coop-coep': {
    label: 'Cross-Origin Isolation (COOP / COEP)',
    summary:
      'Cross-Origin-Opener-Policy (COOP) and Cross-Origin-Embedder-Policy (COEP) are missing or invalid. They isolate browsing contexts and enable cross-origin isolation, reducing XS-Leak and Spectre-style risks.',
    steps: [
      'Set Cross-Origin-Opener-Policy: same-origin on HTML responses.',
      'Set Cross-Origin-Embedder-Policy: require-corp (or credentialless) and add CORP/CORS headers to embedded resources.',
      'Retest third-party embeds and popups after enabling — some will need a crossorigin attribute or CORP header.',
    ],
    links: [
      {
        source: H4CKER,
        path: '.github/skills/codeguard/rules/codeguard-0-client-side-web-security.md',
        anchor: 'COOP/COEP and CORP',
        title: 'CodeGuard: COOP/COEP and XS-Leak controls',
        kind: 'Fix guide',
      },
      {
        source: H4CKER,
        path: '.github/skills/codeguard/rules/codeguard-0-client-side-web-security.md',
        anchor: 'COOP/COEP/CORP',
        title: 'CodeGuard: browser isolation implementation checklist',
        kind: 'Checklist',
      },
      {
        source: ULTIMATE,
        path: 'cybersecurity resources/pdf/Owasp Testing Guide v4 ( PDFDrive ).pdf',
        title: 'OWASP Testing Guide v4 (PDF)',
        kind: 'Further reading',
      },
    ],
  },

  'dangerous-js': {
    label: 'Dangerous JavaScript Functions',
    summary:
      'ZAP found JavaScript patterns that can become DOM-based XSS or code-execution sinks, such as eval, document.write, or assigning untrusted data to innerHTML.',
    steps: [
      'Replace eval, new Function, and string-based setTimeout/setInterval with function callbacks.',
      'Build DOM nodes with createElement and textContent instead of raw innerHTML/outerHTML.',
      'If HTML is unavoidable, sanitize it with a maintained library such as DOMPurify and consider Trusted Types.',
    ],
    links: [
      {
        source: H4CKER,
        path: '.github/skills/codeguard/rules/codeguard-0-client-side-web-security.md',
        anchor: 'Dangerous Sinks',
        title: 'CodeGuard: DOM-based XSS and dangerous sinks',
        kind: 'Fix guide',
      },
      {
        source: H4CKER,
        path: '.github/skills/codeguard/rules/codeguard-0-framework-and-languages.md',
        anchor: 'Avoid dangerous functions',
        title: 'CodeGuard: avoid dangerous language functions',
        kind: 'Fix guide',
      },
      {
        source: ULTIMATE,
        path: 'cybersecurity resources/pdf/Real-World Bug Hunting_ A Field Guide to Web Hacking Real-World Bug Hunting_ A Field Guide to Web Hacking ( PDFDrive ).pdf',
        title: 'Real-World Bug Hunting (PDF)',
        kind: 'Further reading',
      },
      {
        source: ULTIMATE,
        path: "cybersecurity resources/pdf/The Web Application Hacker's Handbook - WordPress.com ( PDFDrive ).pdf",
        title: "The Web Application Hacker's Handbook (PDF)",
        kind: 'Further reading',
      },
    ],
  },

  caching: {
    label: 'HTTP Caching Policy',
    summary:
      'ZAP reports storable or cacheable responses. That is often fine for static assets, but sensitive responses need explicit cache rules to avoid leaking data through shared caches or browser history.',
    steps: [
      'For authenticated or sensitive responses, send Cache-Control: no-store (plus Pragma: no-cache for legacy proxies).',
      'For public static assets, set an explicit Cache-Control: public, max-age=... and include a content hash in the filename.',
      'Document the caching policy per route so nothing is left to browser defaults.',
    ],
    links: [
      {
        source: H4CKER,
        path: '.github/skills/codeguard/rules/codeguard-0-session-management-and-cookies.md',
        anchor: 'Cache-Control: no-store',
        title: 'CodeGuard: no-store for session responses',
        kind: 'Fix guide',
      },
      {
        source: H4CKER,
        path: '.github/skills/codeguard/rules/codeguard-0-input-validation-injection.md',
        anchor: 'Cache-Control: no-store',
        title: 'CodeGuard: caching rules for sensitive data',
        kind: 'Fix guide',
      },
      {
        source: ULTIMATE,
        path: 'cybersecurity resources/pdf/Owasp Testing Guide v4 ( PDFDrive ).pdf',
        title: 'OWASP Testing Guide v4 (PDF)',
        kind: 'Further reading',
      },
      {
        source: ULTIMATE,
        path: "cybersecurity resources/pdf/The Web Application Hacker's Handbook - WordPress.com ( PDFDrive ).pdf",
        title: "The Web Application Hacker's Handbook (PDF)",
        kind: 'Further reading',
      },
    ],
  },

  informational: {
    label: 'Informational finding',
    summary:
      'This is an informational ZAP finding: it describes the application (for example, that it is a modern web app) rather than reporting a vulnerability.',
    steps: [],
    links: [],
    informational: true,
  },
};

const rules = [
  // Plugin IDs are the most precise match, so they come first.
  { pluginIds: ['10038'], topic: 'csp' },
  { pluginIds: ['10098'], topic: 'cors' },
  { pluginIds: ['90004'], topic: 'coop-coep' },
  { pluginIds: ['10110'], topic: 'dangerous-js' },
  { pluginIds: ['10049'], topic: 'caching' },
  { pluginIds: ['10109'], topic: 'informational' },

  // CWE + keyword fallbacks for imports from other ZAP versions.
  { cwe: '693', keywords: ['content security policy', 'csp'], topic: 'csp' },
  { cwe: '693', keywords: ['cross-origin-embedder', 'cross-origin-opener', 'coop', 'coep'], topic: 'coop-coep' },
  { cwe: '264', keywords: ['cross-domain', 'cors'], topic: 'cors' },
  { cwe: '749', topic: 'dangerous-js' },
  { cwe: '524', topic: 'caching' },
];

module.exports = { topics, rules };
