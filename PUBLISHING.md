# GitHub Pages and Android

Dodado runs directly from these static files. No npm install or build is needed.

1. Push the website changes to GitHub.
2. In repository Settings → Pages, choose Deploy from a branch, `main`, `/ (root)`.
3. In Firebase Authentication, enable Google and add `kushalarvindo.github.io` to Authorized domains (hostname only).
4. Publish `firestore.rules` in the Firebase console. A file in GitHub does not deploy the rules.
5. Visit `https://kushalarvindo.github.io/Dodado/`, sign in, and check a task on a second device before relying on cloud sync.

The browser configuration in `app.js` is public client configuration. Static hosting does not read `.env.local` or substitute Vite variables. Never put service-account credentials or OAuth client secrets in the website.

## Install on Android

Open the HTTPS site in Chrome and use Install app / Add to Home screen. An Install app button also appears when the browser supplies an install prompt. Browser eligibility and wording vary.

After the first successful online load, the service worker caches the app shell. Tasks remain in browser local storage. Google login, cloud sync, embedded maps/videos, and uncached external fonts require internet access. Browser storage can be cleared; export a JSON backup for important work.

Updates wait until all Dodado windows close, so a running focus session is not interrupted. Increase the cache version in `sw.js` whenever a cached file changes. The manifest and service worker use relative paths to support `/Dodado/` and other repository names.

Android may suspend timers and sound while the app is backgrounded or the screen is locked. This PWA does not provide native background alarms.

## Verification

Run `node scratch/verify_all.js` and `node scratch/verify_release.js`. Serve the folder over localhost to preview; service workers require localhost or HTTPS.

Before release, test Google popup login on the published domain, account restoration after reload, task changes between two devices, Android installation, and offline reopening. These require a configured Firebase project and a real browser/device.
