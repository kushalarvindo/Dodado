---
name: Security Hardening Audit
description: Defensive OWASP ASVS & static-PWA security auditing, input sanitization, WebSocket/Firestore hardening, and regression verification for Dodado.
---
# Defensive Audit Checklist
1. **DOM Injection & Output Encoding (OWASP A03)**:
   - Audit every `innerHTML`, `insertAdjacentHTML`, `href`, `src`, and inline `style` interpolation.
   - Require `escapeHTML()` for text nodes, `escapeAttr()` for HTML attributes, `sanitizeUrl()` (`http:`/`https:` only) for links, `sanitizeImageDataUrl()` (base64 raster PNG/JPEG/WebP/GIF only) for thumbnails, and `sanitizeHexColor()` for inline CSS colors.
2. **CSV Formula Injection & Export Hygiene (OWASP CWE-1236)**:
   - Neutralize CSV cells starting with `=`, `+`, `-`, `@`, `\t`, or `\r` by prefixing a single quote (`'`) before RFC 4180 quoting so spreadsheet apps cannot execute formulas from exported task titles/notes.
3. **Import Bounds & Prototype Pollution (OWASP A08)**:
   - Enforce maximum file size limits before reading JSON/text imports (`<= 5 MB`), strip `__proto__`, `constructor`, and `prototype` keys via `stripUnsafeKeys()`, and cap batch import counts.
4. **Cross-Origin Messaging & WebSocket CSWSH Defense (OWASP A01 / A04)**:
   - Validate `event.origin` on `window.postMessage`.
   - On local WebSocket servers (`server/stream_engine.js`), validate the HTTP `Origin` header on upgrade (allow localhost/127.0.0.1/empty non-browser clients only), enforce a `1 MB` max frame size, and cap concurrent client connections.
5. **Firestore Security Rules & Client Storage Hygiene**:
   - Enforce `request.auth != null && request.auth.uid == userId` plus document size/type checks in `firestore.rules`.
   - Never bundle private server credentials or service account keys in static assets.
6. **CSP, Referrer Policy & Service Worker Boundaries (OWASP A05)**:
   - Maintain scoped CSP (`object-src 'none'`, `base-uri 'self'`, `form-action 'self'`), `strict-origin-when-cross-origin`, `rel="noopener noreferrer"` on external links, and strict same-origin app-shell-only caching in `sw.js`.
