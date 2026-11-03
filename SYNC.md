# Dodado Cloud Sync & Authentication Architecture (`SYNC.md`)

This document provides a comprehensive technical reference for the data persistence, authentication, and multi-tier synchronization pipeline in **Dodado**.

---

## 1. High-Level Architecture Overview

Dodado is designed as an **offline-first, zero-backend, multi-provider synchronizing web application**. Users can use the entire system locally without an account (Guest Mode) or authenticate via Google to sync their tasks, custom categories, timer progress, and preferences across devices in real time.

```
┌──────────────────────────────────────────────────────────────────────────┐
│                                CLIENT                                    │
│                                                                          │
│  ┌───────────────────────┐            ┌───────────────────────────────┐  │
│  │   UI / FrostApp DOM   │            │        AIAgentBridge          │  │
│  └───────────▲───────────┘            │  (Gemini / ChatGPT / Intents) │  │
│              │                        └───────────────┬───────────────┘  │
│              │                                        │                  │
│  ┌───────────▼───────────┐                            │                  │
│  │       FrostStore      │◄───────────────────────────┘                  │
│  │  (Tasks / Categories) │                                               │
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
               │  - users/{uid} (metadata)     │   │  - tasks_backup.json │
               │  - Real-time onSnapshot       │   │  - Zero-backend json │
               └───────────────────────────────┘   └──────────────────────┘
```

---

## 2. Authentication Flow

### Primary: Firebase Google Auth Popup
* **SDK**: Firebase Web SDK compat v10.12.2 (`firebase-app-compat.js`, `firebase-auth-compat.js`, `firebase-firestore-compat.js`).
* **Trigger**: "Continue with Google" button (`#google-signin-btn`).
* **Method**: `authService.signInWithPopup(googleProvider)`.
* **Parameters**: `provider.setCustomParameters({ prompt: 'select_account' })` ensures the browser opens the native Google account chooser rather than silently failing on cached credentials.
* **Result**: Returns authenticated `UserCredential` containing `uid`, `displayName`, `email`, and `photoURL`.

### Fallback: Google Identity Services (GIS)
* **SDK**: `https://accounts.google.com/gsi/client`.
* **Method**: `google.accounts.oauth2.initTokenClient` requesting scopes:
  * `openid email profile https://www.googleapis.com/auth/drive.appdata`
* **Handling**: Captures access token for direct REST interactions with Google Drive `appDataFolder`.

---

## 3. Storage & Conflict Resolution (Last-Write-Wins)

### 3.1 Local Storage Keys
| Key | Type | Description |
| :--- | :--- | :--- |
| `frostfocus_tasks` | `Array<Task>` | Primary local task store |
| `dodado_custom_categories` | `Array<Category>` | User-created custom task categories |
| `dodado_auth_state` | `Object` | Active session mode (`guest` \| `account`), user profile, and `lastSynced` |
| `dodado_account_backup_{uid}` | `Object` | Per-user local offline vault snapshot |
| `frostfocus_chrono_daily` | `Object` | Daily completed pomodoro minutes and session count |
| `frostfocus_customizer_prefs` | `Object` | Theme, typography, soundscape, tick, and clock needle preferences |

### 3.2 Data Normalization (`normalizeTask`)
Every task conforms to a strict, type-safe schema:
```typescript
interface Task {
  id: string;                      // Unique ID (e.g., 'task-1730000000-abcde')
  title: string;                   // Deliverable title (trimmed)
  description: string;             // Detailed description / notes
  category: string;                // 'academic' | 'work' | 'personal' | customId
  priority: 'critical' | 'high' | 'medium' | 'low';
  createdAt: number;               // Epoch millisecond timestamp
  updatedAt: number;               // Epoch millisecond timestamp (used for LWW sync)
  deadline: number;                // Epoch millisecond due date
  estimatedDurationSec: number;    // Estimated seconds
  estimatedMinutes: number;        // Estimated minutes (minimum 1)
  link: string;                    // Resource URL or YouTube video link
  location: string;                // Physical location context
  attachments: Array<Attachment>;  // Data URIs or file meta
  completed: boolean;              // Completion status
  pinned: boolean;                 // Pinned to top of matrix/grid
  subtasks: Array<{                // Checklist milestones
    id: string;
    text: string;
    completed: boolean;
  }>;
}
```

### 3.3 Merge Algorithm (Last-Write-Wins)
When transitioning from **Guest Mode** to **Signed-In Mode**:
1. All local guest tasks are retained in `localStorage`.
2. Dodado queries Cloud Firestore (`users/{uid}/tasks`) or downloads `tasks_backup.json` from Drive.
3. For each task ID:
   $$\text{Winner} = \begin{cases} \text{Local Task}, & \text{if } \text{updatedAt}_{\text{local}} \ge \text{updatedAt}_{\text{cloud}} \\ \text{Cloud Task}, & \text{if } \text{updatedAt}_{\text{cloud}} > \text{updatedAt}_{\text{local}} \end{cases}$$
4. Any new guest tasks not found in the cloud are immediately staged and committed to Firestore in a batch write.
5. Merged state is saved back to `localStorage` and re-rendered. **Offline work is never wiped upon login.**

---

## 4. Real-Time Cloud Firestore Sync

### 4.1 Collection Structure
```
/databases/{database}/documents/
  └── users/
        └── {userId}/
              ├── (document data: snapshot backup, dailyStats, preferences)
              └── tasks/
                    └── {taskId}/
                          ├── id: string
                          ├── title: string
                          ├── updatedAt: number
                          └── ... (full task payload)
```

### 4.2 Real-Time Listener (`onSnapshot`)
* Upon sign-in, `AuthManager.subscribeToFirestore(uid)` attaches an active snapshot listener to `/users/{uid}/tasks`.
* Remote mutations (e.g., ticking a task on a mobile device or another browser tab) are pushed into the local `FrostStore` instantly.
* Local writes toggle `isApplyingRemoteSnapshot = true` during event ingestion to prevent echo-loops and duplicate network dispatches.

### 4.3 Fine-Grained Document Mutations
* `addTask(task)` $\rightarrow$ `users/{uid}/tasks/{taskId}.set(task)`
* `updateTask(id, diff)` $\rightarrow$ `users/{uid}/tasks/{taskId}.set(task, { merge: true })`
* `toggleTask(id)` $\rightarrow$ `users/{uid}/tasks/{taskId}.set(task, { merge: true })`
* `deleteTask(id)` $\rightarrow$ `users/{uid}/tasks/{taskId}.delete()`

---

## 5. Security & Firestore Rules (`firestore.rules`)

To allow hosting on public GitHub Pages while protecting user data:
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
* **Per-User Isolation**: Even though Firebase Web API keys are visible in client-side code, **no user can read, query, update, or delete another user's documents**.
* `request.auth.uid == userId` strictly enforces that callers can only access `/users/{auth.uid}/*`.

---

## 6. Secondary / Fallback: Google Drive `appDataFolder`

For setups using pure Google Identity OAuth without Firebase:
* **Scope**: `https://www.googleapis.com/auth/drive.appdata`
* **File Name**: `tasks_backup.json`
* **Visibility**: Stored in the hidden application data folder; does **not** clutter the user's Google Drive drive root or recents.
* **Multipart Upload**: Creates or patches `tasks_backup.json` via `/upload/drive/v3/files?uploadType=multipart`.

---

## 7. Gemini & AI Agent Integration Bridge

Dodado includes a dedicated AI bridge (`AIAgentBridge`) that allows external agents (Gemini, ChatGPT, Claude) to add or sync tasks:

1. **URL Intent Protocol**:
   * Calling Dodado with a URL parameter automatically imports tasks:
     `https://kushalarvindo.github.io/Dodado/?tasks=[{"title":"Lab 3","priority":"high"}]`
   * Supports base64-encoded strings: `?tasks_b64=...`
2. **Natural Language NLP Parser**:
   * Paste any prompt or chat output from an AI into the **Gemini & AI Agent Bridge** modal (`#ai-bridge-modal`).
   * The regex NLP parser extracts priority flags (`critical`, `high`, `prio:1`), category tags (`#academic`, `#work`), and durations (`45m`, `1h`).
3. **`window.postMessage` Event Bus**:
   * Browser extensions and agent harnesses can dispatch task payloads directly via:
     ```javascript
     window.postMessage({ type: 'DODADO_IMPORT_TASKS', tasks: [...] }, '*');
     ```
4. **Structured Gemini Tool Schema**:
   * Built-in Function Calling / Tool Schema definition available directly in `#ai-bridge-modal` to copy-paste into Gemini Studio or API calls.

---

## 8. Manual Backup & Vault

* **JSON Export**: `#account-export-data-btn` generates an unencrypted, offline-portable `dodado-backup-YYYY-MM-DD.json` containing tasks, categories, stats, and settings.
* **JSON Restore**: `#account-import-data-btn` safely reads, validates, normalizes, and re-inflates saved JSON backup files.

---

## 9. Verification & Testing

Run the automated 24-suite verification test at any time:
```powershell
node scratch/verify_all.js
```
Expected output:
```text
=== VERIFICATION RESULT: ALL CHECKS PASSED 🎉 ===
```
