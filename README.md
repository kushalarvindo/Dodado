# Dodado | A Elegant, simple task tracker + podomodo

> A human-centered, minimal, and elegant task management workspace engineered with **Google Material Design 3 (Material You)**, **Golden Ratio ($\phi \approx 1.618$) Spatial Harmony**, a built-in **Precision Chrono Suite** (Pomodoro Focus • Lap Stopwatch • Precision Clock) with butter-smooth 60fps needle physics, **True OLED AMOLED Pitch Black Mode**, **Dynamic >60m Darker Hue Extended Flow Signaling**, **Custom Category Architecture**, **Mousewheel Select Acceleration**, **Zen Focus Mode Cockpit with Task Spotlight**, **Divided H:M:S Duration Inputs**, **OpenStreetMap & YouTube Video Integrations**, **Drag & Drop File Attachments**, and **One-Click Break Skipping**.

---

## ⏱️ Built-in Precision Chrono Suite (Right Sidebar)

* **Direct Pomodoro Task Selector**:
  * Choose which task to focus on directly from the Chrono sidebar via the **Active Focus Target** dropdown (`#clock-task-select`).
  * Seamlessly synchronized with task card timer icons, automatically setting the focus duration to the task's estimated time.
  * Clear or switch targets anytime with the clean dismiss button.
* **Option to Skip Break (<kbd>S</kbd>)**:
  * During resting breaks, an animated, pulsing **"Skip Break"** pill appears immediately next to the session status.
  * One-click or <kbd>S</kbd> hotkey instantly bypasses the break and prepares the next focus sprint with zero friction.
* **Three Operational Chrono Modes**:
  * **Focus Pomodoro Timer**: Count-down timer with active SVG sector wedge, quick presets (`25m Focus`, `50m Flow`, `5m Break`, `15m Rest`), draggable needle to set custom minutes (1–60m), and session cycle tracker (🍅 1/4).
  * **Interactive Tap-to-Type Time**:
    * Tap or click directly on the digital time readout (`25:00`) to reveal an inline Material 3 numeric input.
    * Type any custom focus duration with strict limits enforced: **1 to 120 minutes**.
    * Instant validation and needle spring calibration on <kbd>Enter</kbd> or checkmark confirm.
  * **Precision Stepper Controls**: Rapid `-5m` (decrement) and `+5m` (increment) buttons to adjust focus intervals without dragging.
  * **Precision Lap Stopwatch**: Count-up chronometer with smooth sweeping 60-second chronometer needle, millisecond digital precision (`MM:SS.t`), and dynamic **Lap Split Recording** with delta calculations.
  * **Swiss Ambient Clock**: Real-time automatic mechanical sweep with continuous second hand and calendar date aperture window (`25`).
* **Active Session Protection (No Inadvertent Disruptions)**:
  * While the focus timer is running, accidental needle dragging, stepper clicks, or preset chip clicks are safely blocked.
  * Prompts with an informative floating toast (`Pause focus timer before modifying duration.`) and pulses the Pause button to guide the user intentionally.
* **Procedural Generative Focus Soundscapes (Web Audio API)**:
  * Zero external audio files, zero latency, seamless continuous loops:
    * **Off**: Muted ambient sound.
    * **Rain / Brown Noise**: Procedurally synthesized soft rain with lowpass frequency filter for deep concentration.
    * **40Hz Gamma Wave**: True stereo binaural entrainment (200Hz Left / 240Hz Right = 40Hz beat frequency) with decoupled 40Hz isochronic tremolo and warm lowpass filtering.
    * **Mechanical Pocket Tick**: Discrete vintage escapement click every second.
* **Daily Focus Goal & Progress Tracker**:
  * Daily goal tracker (`Today: 45 / 120m`) with animated progress bar and streak history persisted in `localStorage`.

---

## 🧭 Workspace Architecture & Features

1. **Divided Duration Inputs (Hours : Minutes : Seconds)**:
   * When creating or editing deliverables, duration is divided into three separate Material 3 inputs: `[ HH ] HR : [ MM ] MIN : [ SS ] SEC`.
   * Includes smart auto-advancing on two digits and calculates total seconds for precision timekeeping.
2. **Resource Links & YouTube Video Embed**:
   * Add documentation links, code repositories, or educational YouTube videos.
   * YouTube links automatically parse video IDs and render an interactive, embedded 16:9 player both in the modal and directly inside task cards and Zen Mode.
3. **Location Context & OpenStreetMap Preview**:
   * Attach study locations, campus halls, room numbers, or cities.
   * Features a "Find Map" locator button and embedded OpenStreetMap preview iframe with direct OpenStreetMap search links.
4. **Drag & Drop File Attachments**:
   * Dedicated dropzone supporting images, PDFs, code files, and documents with instant file size and type detection.
   * Image files generate data URL thumbnails for fast visual inspection.
   * Supports dragging files directly onto any existing task card in the workspace.
5. **Zen Focus Mode Cockpit with Live Task Spotlight (<kbd>Z</kbd>)**:
   * Natural, smooth vertical scrolling (`overflow-y: auto !important`) ensures you are never stuck or locked out.
   * Features a companion **Task Spotlight Card** displaying the active deliverable's description, interactive micro-milestones checklist, companion YouTube video, OpenStreetMap location, and attached files right alongside the analog clock.
6. **Golden Ratio ($\phi \approx 1.618$) Spatial Harmony**:
   * Layout columns are calibrated to mathematical harmony: the Chrono sidebar spans $382\text{px}$ (the golden section of $1000\text{px}$ standard content grids) with `1.618rem` rhythmic spacing tokens.
7. **4-Box Quadrant Matrix View**:
   * Partitions tasks into 4 distinctive M3 Container Quadrants:
     * **Overdue** *(Urgent triage)*
     * **Urgent (< 6h)** *(Imminent deadlines)*
     * **Active & On Track** *(Healthy progress)*
     * **Completed** *(Verified deliverables)*
8. **JSON Workspace Backup & Restore**:
   * One-click download of all tasks, micro-milestones, media attachments, and focus session stats to a `.json` backup file.
   * One-click restore to merge archived tasks back into the active workspace.
9. **Keyboard Shortcuts Cheat Sheet (<kbd>?</kbd>)**:
   * <kbd>N</kbd>: Create new task protocol
   * <kbd>Space</kbd>: Start / Pause Pomodoro chrono
   * <kbd>R</kbd>: Reset chrono to default interval
   * <kbd>S</kbd>: Skip break when in resting interval
   * <kbd>Z</kbd>: Toggle Zen Focus Mode
   * <kbd>T</kbd>: Open Theme &amp; Workspace Customization Suite
   * <kbd>M</kbd>: Mute / unmute audio soundscape
   * <kbd>?</kbd>: Open keyboard shortcuts cheat sheet
   * <kbd>Esc</kbd>: Dismiss active modals or exit Zen mode

---

## 🎨 Workspace Customization Suite (<kbd>T</kbd>)

* **Precision Ambient Clock & 12H / 24H Format Toggle**:
  * Real-time continuous mechanical second hand sweep with calendar date aperture window positioned at Swiss 3 o'clock (`[ 25 ]`).
  * In Ambient Clock mode, dial numerals automatically adapt to a 12-hour watch dial (12 at top, 6 at bottom, 9 at left, with date aperture framing 3 o'clock).
  * Fast interactive **12H | 24H** segmented toggle pill directly under the digital display allows one-click switching between standard 12-hour (`08:30:15 PM`) and 24-hour military (`20:30:15`) formats.
* **Scroll-to-Adjust Time Fields & Customizable Step Size**:
  * Hovering mouse wheel over any duration display or input immediately increments or decrements the value with fluid tactile feedback.
  * Supported on:
    * **Pomodoro digital readout & inline editor** (`#clock-digital-display`, `#time-type-input`)
    * **Analog clock dial face** (`#dial-interactive-zone`)
    * **Add / Edit Task HMS fields** (`#task-est-hours`, `#task-est-minutes`, `#task-est-seconds`)
  * **Customizable Step Size**: Configure step increment in Workspace Customizer (`1m`, `5m`, `10m`, `15m`), dynamically synchronizing `[-5m]` / `[+5m]` stepper buttons and wheel increments.

---

## 🎨 Workspace Customization Suite (<kbd>T</kbd>)

* **Universal Pitch Black Mode (True OLED / AMOLED #000000)**:
  * An independent universal mode that applies across **ANY** selected theme palette or custom accent color.
  * Converts all backgrounds and surfaces to true `#000000` black (0% display backlight) while maintaining full vibrancy of your chosen color palette (Frost Blue, Emerald Mint, Amethyst, Sunset, Rose Quartz, Onyx, or user custom hex color).
* **7 Material 3 Color Palettes (Symmetrical Grid Layout)**:
  * **Frost Ice Blue** (Default): Deep polar cyan, electric indigo and crystalline glass.
  * **Emerald Mint**: Botanical cyber green, dark jade, and minty highlights.
  * **Amethyst Violet**: Celestial royal purple, neon lavender, and deep twilight.
  * **Amber Sunset**: Warm radiant gold, burnt copper, and amber glow.
  * **Rose Quartz**: Blush coral, berry magenta, and soft rose.
  * **Onyx Carbon**: Pure monochrome titanium, slate gray, and bright platinum.
  * **Custom Accent Mode**: Interactive native color picker (`#custom-theme-picker`) and hex input (`#custom-theme-hex`) allowing any accent color from the user with dynamic relative luminance calculation ($L = 0.2126R + 0.7152G + 0.0722B$).
* **5 Typography Styles**:
  * **Plus Jakarta Sans**: Default geometric modern UI font.
  * **Inter**: Clean neo-grotesque interface font.
  * **Outfit**: Warm rounded contemporary font.
  * **JetBrains Mono**: Precision monospace typography for engineers.
  * **Cinzel**: Classical luxury serif typography.
* **Audio Feedback & Focus Soundscapes Engine**:
  * **Master Audio Engine**: One-click master toggle.
  * **Master Volume Slider**: 0% to 100% linear control with live feedback.
  * **Continuous Swiss Pocket Ticking**: Toggle vintage escapement tick sound on every second during focus sessions.
  * **Tactile Mechanical Clicks**: Toggle synthetic ratchet dial & button clicks.
  * **Tibetan Singing Bowl Chimes**: Toggle harmonic brass bell completion chimes.
  * **Soundscape Modes**: 40Hz Binaural Gamma Focus, 6Hz Theta Flow, Pink Noise Ocean, and Silent Cockpit.
* **Chrono Needle Styles, Sweep Physics & Break Automation**:
  * **Sword Blade**: Aerodynamic tapered needle with counterweight.
  * **Minimal Pin**: Ultra-fine Bauhaus hairline pointer.
  * **Neon Glow**: High-lumen glowing laser beam.
  * **Needle Sweep Motion**: Switch between **60fps Butter Smooth Sweep** (continuous high-refresh sweep) and **Discrete Quartz Step** (precise 1-second step motion).
  * **Skip Breaks Entirely (Continuous Flow)**: Bypass resting intervals completely to immediately roll into the next focus session without pause.
  * **Auto-start Breaks**: Optional automatic 5-minute break start when resting intervals are active.
* **Resilient YouTube Companion Player**:
  * Embedded player powered by privacy-enhanced `youtube-nocookie.com` with `referrerpolicy="strict-origin-when-cross-origin"`.
  * Expanded regex matching standard watch URLs, short links (`youtu.be`), YouTube Shorts (`/shorts/`), YouTube Live (`/live/`), and mobile URLs.
  * Built-in header bar with direct "Open on YouTube ↗" button and intelligent fallback banner for videos where third-party iframe playback has been restricted by the content creator.
* **Full Persistence**:
  * All customization preferences and custom categories are instantly stored in `localStorage` (`frostfocus_customizer_prefs`, `dodado_custom_categories`) and apply in real-time.

---

## 📁 File Structure

```
dodado/
├── index.html        # Material 3 semantic structure, Serene loader, Zen cockpit, Chrono Suite
├── style.css         # Golden ratio tokens, OLED Pitch Black, M3 checkboxes, shimmer FAB, Zen mode
├── app.js            # Rotational drag physics, task dropdown sync, Custom categories, 60fps loop
└── README.md         # Architecture and documentation
```

---

## 🚀 Running Dodado

Open [`index.html`](file:///C:/Users/Kushal%20Arvind%20O/.gemini/antigravity/scratch/frostfocus-dashboard/index.html) in any modern web browser. 100% frontend-only, zero dependencies, zero build steps.

**GitHub Repository**: [https://github.com/kushalarvindo/Dodado](https://github.com/kushalarvindo/Dodado)

&copy; 2026 Kushal Arvind O. All rights reserved.
