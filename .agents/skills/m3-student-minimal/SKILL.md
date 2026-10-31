---
name: M3 Student Minimal
description: Transforms generic AI-slop task apps into clean, human, student-crafted Material You (Material 3) interfaces.
---
# Instructions
- **Kill AI Slop Copywriting:** Delete all corporate buzzwords ("Supercharge your workflow", "Unleash productivity", "Seamless cloud synergy"). Replace with casual, human, student-built microcopy (e.g., Empty state: "Nothing left to do. Go touch grass or grab a coffee.", Sync button: "Backed up to Google Drive").
- **True Material You (M3) Minimalist Tokens:**
  - Use tonal surface hierarchy instead of heavy drop shadows: `surface` (#121316), `surface-container-low` (#1A1B1F), `surface-container` (#1E1F23), `surface-container-high` (#282A2F), and a soft pastel primary accent (e.g., `#B4C5FF` or dynamic seed color).
  - Use pill-shaped (`border-radius: 9999px`) filter chips and floating action buttons, and `16px` to `24px` rounded corners on task cards.
- **Tactile Micro-Interactions:**
  - Task completion must feel satisfying: smooth custom checkbox morph, subtle strikethrough animation from left to right, and opacity fade to `0.55`.
  - Support keyboard-first UX: `Enter` to quick-add a task, `Esc` to cancel, and clean category/priority chips without cluttering the card.
