# Dodado Cloud Sync & Authentication Architecture (`SYNC.md`)

This document provides the technical reference for data persistence, authentication, multi-tier synchronization, conflict resolution, and UI state guarantees in **Dodado**.

---

## 1. High-Level Architecture Overview

Dodado runs as a zero-build, offline-first static web application (PWA). Guest tasks are persisted locally in `localStorage`. Signing in with Google connects both task documents (`/users/{uid}/tasks/{taskId}`) and user metadata (`/users/{uid}` — custom categories, daily focus statistics, customizer preferences, and deletion tombstones) to Cloud Firestore with real-time `onSnapshot` listeners. Google Drive `appDataFolder` serves as a zero-backend fallback. The optional local WebSocket event-stream module (`server/stream_engine.js`) is decoupled from task authentication and accessible on demand via **Customize → Developer & Diagnostics**.

```
┌──────────────────────────────────────────────────────────────────────────┐
│                                CLIENT                                    │
│                                                                          │
│  ┌───────────────────────┐            ┌───────────────────────────────┐  │
│  │   UI / FrostApp DOM   │            │        AIAgentBridge          │  │
│  │ (5-State Ergonomics)  │            │  (Gemini / ChatGPT / Intents) │  │
│  └───────────▲───────────┘            └───────────────┬───────────────┘  │
│              │                                        │                  │
│  ┌───────────▼───────────┐                            │                  │
│  │       FrostStore      │◄───────────────────────────┘                  │
│  │ (Tasks, Cats, Delete  │                                               │
│  │      Tombstones)      │                                               │
│  └───────────▲───────────┘                                               │
│              │                                                           │
│  ┌───────────▼────────────────────────────────────────────────────────┐  │
│  │                          AuthManager                               │  │
│  │  ┌──────────────────┐    ┌─────────────────┐   ┌────────────────┐  │  │
│  │  │   localStorage   │    │  Firebase Auth  │   │  GIS / Google  │  │  │
│  │  │  (Offline First) │    │  (Popup OAuth)  │   │  Drive Client  │  │  │
│  │  └──────────────────┘    └────────┬────────┘   └────────┬───────┘  │  │
│  └───────────────────────────────────┼─────────────────────┼──────────┘  │
└──────────────────────────────────────┼─────────────────────┼─────────────┘
                                       │                     │
                                       ▼                     ▼
               ┌───────────────────────────────┐   ┌──────────────────────┐
               │    Google Cloud Firestore     │   │  Google Drive API    │
               │  - users/{uid}/tasks/{taskId} │   │  - appDataFolder     │
               │  - users/{uid} (metadata +    │   │  - tasks_backup.json │
               │    tombstones, live listener) │   │  - Zero-backend JSON │
               │  - Real-time onSnapshot       │   │                      │
               └───────────────────────────────┘   └──────────────────────┘
```

---

## 2. Authentication Flow

### Primary: Firebase Google Auth Popup
* **SDK**: Firebase Web SDK compat v10.12.2 (`firebase-app-compat.js`, `firebase-auth-compat.js`, `firebase-firestore-compat.js`).
* **Trigger**: "Continue with Google" button (`#google-signin-btn`).
* **Method**: `authService.signInWithPopup(googleProvider)`.
* **Parameters**: `provider.setCustomParameters({ prompt: 'select_account' })` requests an account chooser. Popup permissions, network access, and authorized domains in Firebase Console still affect sign-in.
* **Result**: Returns authenticated `UserCredential` containing `uid`, `displayName`, `email`, and `photoURL`.

### Fallback: Google Identity Services (GIS)
* **SDK**: `https://accounts.google.com/gsi/client`.
* **Method**: `google.accounts.oauth2.initTokenClient` requesting scopes:
  * `openid email profile https://www.googleapis.com/auth/drive.appdata`
* **Handling**: Captures access token for direct REST interactions with Google Drive `appDataFolder`. Token expiry (`isTokenExpired()`) and HTTP `401` responses clear the expired token, switch the status pill to `Offline`, and prompt one-click reconnect without losing local edits.

---

## 3. Storage, Tombstones & Conflict Resolution (Last-Write-Wins)

### 3.1 Local Storage Keys
| Key | Type | Description |
| :--- | :--- | :--- |
| `frost_m3_tasks_v4` | `Array<Task>` | Primary local task store |
| `dodado_custom_categories` | `Array<Category>` | User-created custom task categories |
| `dodado_task_tombstones` | `Record<string, number>` | Soft-delete tombstones (`taskId -> deletedAt` epoch ms), auto-pruned after 30 days |
| `dodado_auth_state` | `Object` | Active session mode (`guest` \| `account`), user profile, and `lastSynced` |
| `dodado_account_backup_{uid}` | `Object` | Per-user local offline vault snapshot |
| `frost_daily_stats_{YYYY-MM-DD}` | `Object` | Daily completed pomodoro minutes and session count |
| `frostfocus_customizer_prefs` | `Object` | Theme, pitch black, typography, soundscape, tick, and clock needle preferences |

### 3.2 Data Normalization (`normalizeTask`)
Runtime normalization is implemented in vanilla JavaScript inside `FrostStore.normalizeTask`:
```typescript
interface Task {
  id: string;                      // Unique ID (e.g., 'task-1730000000-abcde')
  title: string;                   // Deliverable title (trimmed)
  description: string;             // Detailed description / notes
  category: string;                // 'academic' | 'engineering' | 'work' | 'personal' | customId
  priority: 'critical' | 'high' | 'medium' | 'low';
  createdAt: number;               // Epoch millisecond timestamp
  updatedAt: number;               // Epoch millisecond timestamp (used for LWW sync)
  deadline: number;                // Epoch millisecond due date
  estimatedDurationSec: number;    // Estimated seconds
  estimatedMinutes: number;        // Estimated minutes (minimum 1)
  link: string;                    // Resource URL or YouTube video link
  location: string;                // Physical location context
  attachments: Array<Attachment>;  // Downsampled Data URIs or file meta
  completed: boolean;              // Completion status
  pinned: boolean;                 // Pinned to top of matrix/grid
  subtasks: Array<{                // Checklist milestones
    id: string;
    text: string;
    completed: boolean;
  }>;
}
```

### 3.3 Tombstone-Aware Merge Algorithm (Last-Write-Wins)
When signing in, syncing across devices, or running Cloud Restore:
1. Remote tombstones (`tombstones` map from `/users/{uid}` or Drive `tasks_backup.json`) are merged into `dodado_task_tombstones` keeping the newest `deletedAt` per task ID (entries older than 30 days are pruned).
2. Any task where `tombstones[task.id] >= (task.updatedAt || task.createdAt || 0)` is suppressed so offline devices cannot resurrect deleted tasks on reconnect. Re-adding a task ID clears its tombstone.
3. For all surviving tasks, Last-Write-Wins compares timestamps:
   $$\text{Winner} = \begin{cases} \text{Local Task}, & \text{if } \text{updatedAt}_{\text{local}} \ge \text{updatedAt}_{\text{cloud}} \\ \text{Cloud Task}, & \text{if } \text{updatedAt}_{\text{cloud}} > \text{updatedAt}_{\text{local}} \end{cases}$$
4. `restoreFromCloud` performs a **safe tombstone-aware LWW merge** on Firestore tasks (preserving newer local unsynced edits while re-inflating cloud tasks, categories, daily stats, and preferences) and shows a 0-CLS skeleton state (`#tasks-skeleton`) while loading. Explicit JSON file import (`applyFullCloudPayload`) remains available for full snapshot replacement.

---

## 4. Real-Time Cloud Firestore Sync

### 4.1 Collection Structure
```
/databases/{database}/documents/
  └── users/
        └── {userId}/
              ├── (document data: customCategories, dailyStats, preferences, tombstones, updatedAt)
              └── tasks/
                    └── {taskId}/
                          ├── id: string
                          ├── title: string
                          ├── updatedAt: number
                          └── ... (full task payload)
```

### 4.2 Dual Real-Time Listeners (`onSnapshot`)
* **Task Collection Listener** (`this.firestoreUnsubscribe`): Subscribes to `/users/{uid}/tasks` with `{ includeMetadataChanges: true }`. Applies remote `added`, `modified`, and `removed` changes into `FrostStore`, triggers `@keyframes remoteSyncPulse` (`.remote-sync-highlight`) on updated task cards, and updates the honest sync pill (`Offline`, `Syncing...`, `Synced`) from snapshot metadata (`fromCache`, `hasPendingWrites`).
* **User Metadata Listener** (`this.firestoreUserUnsubscribe`): Subscribes to `/users/{uid}` so updates to `customCategories`, `dailyStats`, `preferences`, and `tombstones` propagate across devices in real time without manual refreshes.
* **Echo-Loop Prevention & Teardown**: Both listeners guard writes with `isApplyingRemoteSnapshot = true` and are cleanly unsubscribed on `signOut()` or account switch.

### 4.3 Fine-Grained Document Mutations
* `addTask(task)` → clears any prior tombstone, writes `users/{uid}/tasks/{taskId}.set(task, { merge: true })`
* `updateTask(id, diff)` → updates `updatedAt`, writes `users/{uid}/tasks/{taskId}.set(task, { merge: true })`
* `toggleTask(id)` → updates `updatedAt`, writes `users/{uid}/tasks/{taskId}.set(task, { merge: true })`
* `deleteTask(id)` / `clearCompletedTasks()` → records local tombstone (`dodado_task_tombstones`), merges `tombstones` into `users/{uid}`, and deletes `users/{uid}/tasks/{taskId}`

---

## 5. Security & Firestore Rules (`firestore.rules`)

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId}/{document=**} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
  }
}
```
* **Per-User Isolation**: Deploy `firestore.rules` in the Firebase Console (committing the file to GitHub does not deploy it). `request.auth.uid == userId` restricts every read/write to the signed-in user's own subtree.

---

## 6. Secondary / Fallback: Google Drive `appDataFolder`

For setups using pure Google Identity OAuth without Firebase:
* **Scope**: `https://www.googleapis.com/auth/drive.appdata`
* **File Name**: `tasks_backup.json` (hidden inside `appDataFolder`, keeping visible Google Drive clean)
* **Payload**: Includes `tasks`, `tombstones`, `customCategories`, `dailyStats`, and `preferences`.
* **Upload**: Creation uses multipart metadata + JSON; updates use `PATCH /upload/drive/v3/files/{fileId}?uploadType=media`.

---

## 7. Five-State UI & Error Recovery

Dodado implements all five operational UI states across the workspace:
1. **Empty State**: Human-friendly `#empty-state` card when all tasks are cleared or filtered.
2. **0-CLS Skeleton Loading**: `#tasks-skeleton` renders fixed-height shimmer cards during `restoreFromCloud` without layout shift.
3. **Optimistic Actions**: Task creation, toggles, edits, and deletions update the UI immediately and sync asynchronously.
4. **Degraded / Offline Mode**: `#offline-notice` and the top-bar sync pill (`Offline`) clearly communicate local-only persistence when disconnected.
5. **Inline Error Recovery**: `#sync-error-banner` surfaces Firestore/Drive sync errors with a one-click **Retry sync** action (`#sync-retry-btn`) and dismiss control without blocking local editing.

---

## 8. Gemini & AI Agent Integration Bridge

`AIAgentBridge` enables external agents (Gemini, ChatGPT, Claude) to push tasks into Dodado:
1. **URL Intent Protocol**: `?tasks=[{"title":"Lab 3","priority":"high"}]` or base64 `?tasks_b64=...`.
2. **Natural Language NLP Parser**: Paste unstructured notes, checklists, or AI output into `#ai-bridge-modal` to extract priorities, `#category` tags, and durations (`45m`, `1h`).
3. **`window.postMessage` Event Bus**: Accepts `{ type: 'DODADO_IMPORT_TASKS', tasks: [...] }`.
4. **Structured Gemini Tool Schema**: Copyable function-calling schema built into `#ai-bridge-modal`.

---

## 9. Manual Backup & Vault (JSON, Markdown, CSV) & Image Protection

* **JSON Backup & Restore** (`#account-export-data-btn` / `#account-import-data-btn`): Full offline-portable snapshot (`dodado-backup-YYYY-MM-DD.json`).
* **Markdown Export** (`#account-export-md-btn`): Clean Obsidian/GitHub checklist (`dodado-tasks-YYYY-MM-DD.md`).
* **CSV Export** (`#account-export-csv-btn`): RFC 4180 spreadsheet export (`dodado-tasks-YYYY-MM-DD.csv`).
* **Client-Side Image Downsampling**: `downsampleImageFile` scales attachments to `<= 640px` at 0.75 JPEG quality (~25–35KB Data URLs) to protect `localStorage` and Firestore's 1MB document ceiling.

---

## 10. Verification & Deployment Notes

Run the automated verification suite after any change:
```bash
node scratch/verify_all.js
node scratch/verify_release.js
node scratch/profile_stream.js
```
* **Service Worker Cache**: `sw.js` is bumped to `dodado-shell-v32` whenever cached shell files (`index.html`, `style.css`, `app.js`, `pwa.js`, `src/lib/stream_client.js`) change. Updates wait until existing tabs close so active focus timers are never interrupted.
* **Authorized OAuth Origins**: Ensure `localhost`, `127.0.0.1`, and your production GitHub Pages hostname are listed under Firebase Console → Authentication → Settings → Authorized domains.

---

## 11. Security & OWASP Hardening Checklist

Dodado enforces client-side and local-server defenses aligned with the OWASP Top 10:
* **DOM XSS & Injection Defense (A03)**: All dynamic task links pass through `sanitizeUrl()` (`http:`/`https:` only, blocking `javascript:` / `vbscript:` URIs), attachment thumbnails pass through `sanitizeImageDataUrl()` (raster `png`/`jpeg`/`webp`/`gif` base64 only, blocking SVG/HTML data URIs), `photoURL` requires `https:`, and custom categories, telemetry attributes, and user initials are HTML-escaped.
* **Cross-Origin `postMessage` & URL Intent Guard (A01 / A08)**: `initMessageListener()` strictly accepts same-origin and browser-extension origins (`chrome-extension://`, `moz-extension://`) with a 50-task batch ceiling. `checkURLIntents()` enforces a 32KB payload limit and 25-task cap.
* **Prototype Pollution Defense (A08)**: All parsed JSON imports (`applyFullCloudPayload`, URL intents, `postMessage`) pass through `stripUnsafeKeys()` to strip `__proto__`, `constructor`, and `prototype`.
* **Security Headers, CSP & Iframe Isolation (A05)**: `index.html` declares a scoped Content Security Policy (`object-src 'none'`, `base-uri 'self'`, `form-action 'self'`), `strict-origin-when-cross-origin` Referrer Policy, `rel="noopener noreferrer"` on external links, and `sandbox="allow-scripts allow-same-origin"` + `referrerpolicy="no-referrer"` on map iframes.
* **WebSocket DoS Protection (A04)**: `server/stream_engine.js` binds strictly to `127.0.0.1` and terminates sockets sending frames larger than `1 MB` (`1,048,576` bytes).
* **CSV Formula Injection & Import Bounds (OWASP CWE-1236 / A08)**: `exportCSV()` prefixes a leading single quote (`'`) on cells starting with `=`, `+`, `-`, `@`, `\t`, or `\r`; all `FileReader` imports enforce a `5 MB` file-size cap and route imported tasks through `stripUnsafeKeys()` and `normalizeTask()`.
* **WebSocket CSWSH & Connection Cap (OWASP A01 / A04)**: `server/stream_engine.js` validates HTTP `Origin` headers on upgrade (allowing localhost/127.0.0.1, `https://kushalarvindo.github.io`, or non-browser CLI clients only), caps concurrent sockets at `64`, and enforces a `1 MB` max frame size.
* **Firestore Rules Field Cap**: `firestore.rules` enforces `request.auth.uid == userId` plus a `<= 32` top-level key guard on writes.
* **Automated Security Suite**: Run `node scratch/verify_security.js` alongside `verify_all.js`, `verify_release.js`, and `profile_stream.js`.
