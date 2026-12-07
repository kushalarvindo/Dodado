# Dodado — Minimal Task Tracker & Precision Focus Timer

> A clean, symmetrical, offline-first task workspace and Pomodoro chronometer engineered with **Material Design 3 (Material You)** tonal surfaces, **True OLED Pitch Black Mode**, **4-Box Urgency Matrix**, **Precision Chrono Suite** (Pomodoro Focus • Lap Stopwatch • Ambient Clock), **Real-Time Cloud Firestore & Google Drive Sync** with tombstone-aware LWW conflict resolution, **AI Task Parser**, and **installable PWA support**.

---

## Highlights & Ergonomics

* **Symmetrical, Single-Row Executive UI**:
  * Docked full-width sticky header with zero text wrapping or card overlap, balanced 3-zone alignment (Brand | View Switcher | Account, On-Time Gauge & Unified Tool Cluster), and `tabular-nums` across all timers, badges, and metrics.
  * Clean luminance-stepped dark surfaces (`#090A0F` → `#11131A` → `#161922` → `#1E222E`) with crisp 3px semantic left borders for Overdue and Urgent (`< 6h`) tasks.
  * Dedicated inline **+ New Task (`N`)** button in the workspace header plus a bottom-left docked quick action that never obscures cards.
  * Full **5-State UI**: Empty state, 0-CLS skeleton loading during cloud restore, optimistic local actions, offline indicator, and inline sync error recovery with one-click retry.
* **Built-in Precision Chrono Suite (Right Sidebar)**:
  * **Focus Pomodoro Timer**: Interactive analog dial with draggable needle, tap-to-type custom duration (`1–120m`), `-5m / +5m` customizable steppers, active focus task selector (`#clock-task-select`), extended `>60m` darker hue signaling, and one-click / <kbd>S</kbd> **Skip Break**.
  * **Precision Lap Stopwatch**: Smooth 60-second sweeping needle with millisecond readout (`MM:SS.t`) and lap split delta recording.
  * **Ambient Clock**: Mechanical sweep with Swiss 3 o'clock date aperture and instant **12H / 24H** toggle.
  * **Generative Web Audio Soundscapes**: Zero-dependency procedural Rain/Brown Noise, 40Hz Gamma Binaural Focus, independent Mechanical Pocket Tick, and Tibetan Singing Bowl completion chimes.
* **Workspace Tools**:
  * **Grid & 4-Box Urgency Matrix**: Switch seamlessly between responsive Grid and 4-Box Matrix (*Overdue*, *Urgent < 6h*, *Active & On Track*, *Completed*).
  * **Effortless Quick-Add Bar**: Type a title, cycle Due Date, Priority, and Category pills, and hit <kbd>Enter</kbd>.
  * **Rich Task Context**: Divided `HH : MM : SS` duration inputs, subtasks, YouTube video embed (`youtube-nocookie.com`), OpenStreetMap location preview, and drag-and-drop image/file attachments (auto-downsampled via HTML5 Canvas).
  * **Zen Focus Cockpit (<kbd>Z</kbd>)**: Full-screen distraction-free view pairing the analog chronometer with a live Task Spotlight card.
  * **AI Task Parser**: Paste unstructured notes, checklists, or LLM responses to auto-extract tasks with priorities, `#tags`, and durations, or import via URL intents / `window.postMessage`.
  * **Developer & Diagnostics**: Access the optional Real-Time WebSocket Event Stream (`#stream-modal`) cleanly from **Customize → Developer & Diagnostics**.

---

## Workspace Customization Suite (<kbd>T</kbd>)

* **Universal Pitch Black Mode (True OLED `#000000`)**: Independent toggle compatible with every color palette and custom hex accent.
* **7 Material 3 Color Palettes**: Frost Ice Blue, Emerald Mint, Amethyst Violet, Amber Sunset, Rose Quartz, Onyx Carbon, plus Custom Accent Color Picker with relative luminance adaptation.
* **5 Typography Options**: Plus Jakarta Sans, Inter, Outfit, JetBrains Mono, and Cinzel.
* **Audio, Needle & Step Controls**: Master volume, independent tick toggle, Sword/Minimal/Neon needle styles, 60fps smooth vs. quartz step sweep, configurable scroll/stepper increment (`1m`, `5m`, `10m`, `15m`), and custom category management.

---

## Keyboard Shortcuts (<kbd>?</kbd>)

| Key | Action |
| :--- | :--- |
| <kbd>N</kbd> | Create new task |
| <kbd>/</kbd> | Focus quick-add input |
| <kbd>Space</kbd> | Start / Pause Pomodoro timer |
| <kbd>R</kbd> | Reset timer to default interval |
| <kbd>S</kbd> | Skip active resting break |
| <kbd>Z</kbd> | Toggle Zen Focus Mode |
| <kbd>T</kbd> | Open Workspace Customization Suite |
| <kbd>M</kbd> | Mute / unmute audio |
| <kbd>?</kbd> | Open keyboard shortcuts cheat sheet |
| <kbd>Esc</kbd> | Close active modal or exit Zen Mode |

---

## Project Structure

```text
frostfocus-dashboard/
├── index.html                 # Semantic M3 structure, modals, Zen cockpit, Chrono Suite
├── style.css                  # M3 tonal design tokens, Pitch Black OLED, responsive layout
├── app.js                     # FrostStore (with tombstones), AuthManager, Chrono, AI Bridge
├── pwa.js                     # PWA install prompt & service worker registration
├── sw.js                      # Offline app-shell service worker (dodado-shell-v32)
├── manifest.webmanifest       # PWA manifest & icons
├── firestore.rules            # Per-user Firestore security isolation rules
├── SYNC.md                    # Cloud sync, tombstones, LWW merge & auth architecture
├── PUBLISHING.md              # GitHub Pages & Android PWA publishing guide
├── src/                       # Firebase helper & optional WebSocket stream client/types
├── server/                    # Optional zero-dependency RFC 6455 WebSocket stream engine
├── scratch/                   # Automated verification suites & UI audit captures
└── .agents/skills/            # Local project engineering & design skills
```

---

## Running & Verifying Locally

Dodado is 100% static with zero build steps. Serve the folder over localhost (recommended for PWA/service worker testing) or open `index.html` directly:

```bash
python3 -m http.server 8080
```

Run the verification suite:

```bash
node scratch/verify_security.js
node scratch/verify_all.js
node scratch/verify_release.js
node scratch/profile_stream.js
node scratch/benchmark.js
```

For cloud sync details, see [`SYNC.md`](./SYNC.md). For GitHub Pages and Android PWA deployment, see [`PUBLISHING.md`](./PUBLISHING.md).

**GitHub Repository**: [https://github.com/kushalarvindo/Dodado](https://github.com/kushalarvindo/Dodado)

&copy; 2026 Kushal Arvind O. All rights reserved.
