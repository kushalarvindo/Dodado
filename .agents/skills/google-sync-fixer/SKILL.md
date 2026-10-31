---
name: Google Sync Architect
description: Fixes Google Identity Services (GIS) OAuth2, Google Drive appDataFolder cloud backup, restore, and two-way local-first sync.
---
# Instructions
When fixing Google Auth, Backup, Restore, and Sync in a web app:
- **Modern Auth Only:** Deprecate old `gapi.auth2`. Use **Google Identity Services (GIS)** (`google.accounts.oauth2.initTokenClient`) OR **Firebase Auth + Firestore** (if Firebase is already installed in package.json).
- **Zero-Backend Drive Backup (If using Drive API):**
  - Request scope: `https://www.googleapis.com/auth/drive.appdata`.
  - Store the task database as a single `tasks_backup.json` inside the hidden `appDataFolder` space so it never clutters the user's visible Google Drive.
  - **Backup:** Check if `tasks_backup.json` exists via `files.list` (`spaces='appDataFolder'`). If yes, `PATCH` via `/upload/drive/v3/files/{fileId}?uploadType=multipart`. If no, `POST` to create it.
  - **Restore & Sync:** Fetch file content via `files.get` with `alt=media`. Merge tasks by `id` and `updatedAt` timestamp (Last-Write-Wins) combined with local `localStorage` / `IndexedDB` so offline edits are never overwritten by stale cloud data.
- **Error Handling:** Always handle token expiration (401) gracefully by triggering a silent or one-click re-auth prompt and showing a clear sync status pill (`Synced`, `Syncing...`, `Offline - Saved Locally`).
