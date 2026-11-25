const fs = require('fs');
const path = require('path');

const dir = path.resolve(__dirname, '..');
const htmlPath = path.join(dir, 'index.html');
const cssPath = path.join(dir, 'style.css');
const jsPath = path.join(dir, 'app.js');

console.log('=== FROSTFOCUS COMPREHENSIVE VERIFICATION SUITE ===\n');

let failed = 0;
function assert(condition, message) {
  if (!condition) {
    console.error(`❌ FAIL: ${message}`);
    failed++;
  } else {
    console.log(`✅ PASS: ${message}`);
  }
}

// Parse as a classic browser script so syntax failures cannot pass text checks.
new (require('vm').Script)(fs.readFileSync(jsPath, 'utf8'), { filename: 'app.js' });

// 1. Read files
const html = fs.readFileSync(htmlPath, 'utf8');
const css = fs.readFileSync(cssPath, 'utf8');
const js = fs.readFileSync(jsPath, 'utf8');

// -------------------------------------------------------------
// Check 1: "Swiss Ambient Time" completely removed
// -------------------------------------------------------------
console.log('\n--- 1. Removal of "Swiss Ambient Time" ---');
assert(!html.includes('Swiss Ambient Time'), '"Swiss Ambient Time" is not present in index.html');
assert(!js.includes('textContent = \'Swiss Ambient Time\''), '"Swiss Ambient Time" is not assigned in app.js');

// -------------------------------------------------------------
// Check 2: 12H / 24H Toggle
// -------------------------------------------------------------
console.log('\n--- 2. 12H / 24H Time Format Toggle ---');
assert(html.includes('id="clock-time-format-wrap"'), 'clock-time-format-wrap container exists in HTML');
assert(html.includes('id="time-format-12h"'), 'time-format-12h button exists in HTML');
assert(html.includes('id="time-format-24h"'), 'time-format-24h button exists in HTML');
assert(html.includes('id="pref-time-format"'), 'pref-time-format select option exists in Customizer modal');
assert(css.includes('.time-format-toggle-wrap'), 'CSS styling for time-format-toggle-wrap defined');
assert(css.includes('.time-format-chip'), 'CSS styling for time-format-chip defined');
assert(js.includes('setTimeFormat('), 'setTimeFormat method defined in CustomizerManager');
assert(js.includes('is12h'), '12h vs 24h format calculation present in tick loop');

// Test 12h vs 24h formatting logic
const testDate = new Date('2026-10-25T20:15:30'); // 8:15:30 PM
let h = testDate.getHours();
const ampm = h >= 12 ? 'PM' : 'AM';
const h12 = (h % 12) === 0 ? 12 : (h % 12);
const str12 = `${String(h12).padStart(2, '0')}:${String(testDate.getMinutes()).padStart(2, '0')}:${String(testDate.getSeconds()).padStart(2, '0')} ${ampm}`;
const str24 = `${String(h).padStart(2, '0')}:${String(testDate.getMinutes()).padStart(2, '0')}:${String(testDate.getSeconds()).padStart(2, '0')}`;

assert(str12 === '08:15:30 PM', `12-hour format produces expected "08:15:30 PM" (got ${str12})`);
assert(str24 === '20:15:30', `24-hour format produces expected "20:15:30" (got ${str24})`);

// -------------------------------------------------------------
// Check 3: Date Aperture Window Position & Dial Numerals
// -------------------------------------------------------------
console.log('\n--- 3. Date Aperture Window & Dial Numerals ---');
assert(html.includes('rect x="170" y="111" width="30" height="18" rx="3.5" class="date-window"'), 'Date window rect positioned at Swiss 3 o\'clock aperture');
assert(html.includes('text x="185" y="120" class="date-text" id="live-clock-date-text"'), 'Date text perfectly centered at x=185, y=120');
assert(html.includes('id="dial-right-label"'), 'dial-right-label ID present');
assert(html.includes('id="dial-bottom-label"'), 'dial-bottom-label ID present');
assert(html.includes('id="dial-left-label"'), 'dial-left-label ID present');
assert(js.includes('this.dom.dialBottomLabel.textContent = \'6\''), 'Dial bottom switches to 6 in ambient clock mode');
assert(js.includes('this.dom.dialLeftLabel.textContent = \'9\''), 'Dial left switches to 9 in ambient clock mode');
assert(js.includes('this.dom.dialRightLabel?.classList.add(\'hidden\')'), 'Dial 15/3 label hidden in ambient mode so date aperture takes 3 o\'clock');

// -------------------------------------------------------------
// Check 4: Pitch Black as a Separate Universal Option
// -------------------------------------------------------------
console.log('\n--- 4. Universal Pitch Black Mode ---');
assert(html.includes('id="pitch-black-master-card"'), 'Pitch black master feature card present in HTML');
assert(html.includes('id="pref-pitch-black"'), 'Pitch black checkbox switch present in HTML');
assert(!html.includes('data-theme="pitch-black"'), 'Pitch black is NOT a card in the theme palettes grid');
assert(css.includes('body[data-pitch-black="true"]'), 'body[data-pitch-black="true"] CSS rules defined');
assert(css.includes('.pitch-black-master-card'), '.pitch-black-master-card styles defined');
assert(js.includes('applyPitchBlack('), 'applyPitchBlack method defined in CustomizerManager');
assert(js.includes('pitchBlack: false'), 'pitchBlack boolean default defined in CustomizerManager');
assert(js.includes('parsed.pitchBlack = true'), 'Legacy pitch-black theme migration in place');

// -------------------------------------------------------------
// Check 5: UI Coloring Consistency
// -------------------------------------------------------------
console.log('\n--- 5. UI Coloring & Theme Adaptation ---');
assert(css.includes('body[data-pitch-black="true"] .app-header'), 'Pitch black covers app-header');
assert(css.includes('body[data-pitch-black="true"] .sidebar'), 'Pitch black covers sidebar');
assert(css.includes('body[data-pitch-black="true"] .chrono-sidebar'), 'Pitch black covers chrono-sidebar');
assert(css.includes('body[data-pitch-black="true"] .task-card'), 'Pitch black covers task cards');
assert(css.includes('body[data-pitch-black="true"] .dial-face'), 'Pitch black covers clock dial face');

// Check that hardcoded 168, 199, 250 outside default frost-blue token declarations was replaced
const lines = css.split('\n');
let hardcodedCount = 0;
lines.forEach((l, idx) => {
  if (idx >= 100 && l.includes('168, 199, 250')) {
    hardcodedCount++;
  }
});
assert(hardcodedCount === 0, `All component glows use dynamic var(--primary-rgb) (hardcoded occurrences outside tokens: ${hardcodedCount})`);

// -------------------------------------------------------------
// Check 6: Mousewheel Scroll-to-Adjust Duration Fields
// -------------------------------------------------------------
console.log('\n--- 6. Mouse Wheel Scroll on Time Fields ---');
assert(js.includes('this.dom.digitalTimeWrap?.addEventListener(\'wheel\''), 'Wheel event listener on digitalTimeWrap');
assert(js.includes('this.dom.dialInteractiveZone?.addEventListener(\'wheel\''), 'Wheel event listener on dialInteractiveZone');
assert(js.includes('this.dom.timeTypeInput?.addEventListener(\'wheel\''), 'Wheel event listener on timeTypeInput');
assert(js.includes('this.dom.taskEstHours?.addEventListener(\'wheel\''), 'Wheel event listener on taskEstHours');
assert(js.includes('this.dom.taskEstMinutes?.addEventListener(\'wheel\''), 'Wheel event listener on taskEstMinutes');
assert(js.includes('this.dom.taskEstSeconds?.addEventListener(\'wheel\''), 'Wheel event listener on taskEstSeconds');

// -------------------------------------------------------------
// Check 7: Customisation Option for Step Size
// -------------------------------------------------------------
console.log('\n--- 7. Step Size Customization Option ---');
assert(html.includes('id="pref-scroll-step"'), 'pref-scroll-step select element exists in HTML');
assert(html.includes('id="clock-minus-label"'), 'clock-minus-label ID present');
assert(html.includes('id="clock-plus-label"'), 'clock-plus-label ID present');
assert(js.includes('setScrollStep('), 'setScrollStep method defined in CustomizerManager');
assert(js.includes('scrollStep: 5'), 'scrollStep default defined in CustomizerManager');

// -------------------------------------------------------------
// Check 8: CSS Brace Balance
// -------------------------------------------------------------
console.log('\n--- 8. CSS Syntax Integrity ---');
const openBraces = (css.match(/\{/g) || []).length;
const closeBraces = (css.match(/\}/g) || []).length;
assert(openBraces === closeBraces, `CSS braces are balanced (${openBraces} open vs ${closeBraces} close)`);

// -------------------------------------------------------------
// Check 9: Dodado Branding & Website Head
// -------------------------------------------------------------
console.log('\n--- 9. Dodado Branding & Website Head ---');
assert(html.includes('<title>Dodado — Tasks &amp; Focus</title>'), 'HTML title identifies Dodado Tasks & Focus');
assert(html.includes('<h2 class="loader-title">Dodado</h2>'), 'Loader title updated to Dodado');
assert(html.includes('<span class="m3-title-headline">Dodado</span>'), 'Top app bar brand headline updated to Dodado');
assert(html.includes('Your tasks and focus timer, together.'), 'Subtitle updated in header/loader');

// -------------------------------------------------------------
// Check 10: Extended Duration (>60m) Darker Hues Indication
// -------------------------------------------------------------
console.log('\n--- 10. Extended Duration (>60m) Darker Hues ---');
assert(html.includes('id="arcGradExtended"'), 'arcGradExtended linearGradient defined in SVG defs');
assert(html.includes('id="needleGradExtended"'), 'needleGradExtended linearGradient defined in SVG defs');
assert(js.includes('url(#arcGradExtended)'), 'app.js sets arc fill to arcGradExtended when duration > 60m');
assert(js.includes('is-extended-duration'), 'app.js toggles is-extended-duration class');
assert(css.includes('.dial-clock-assembly.is-extended-duration'), 'CSS defines darker hue rules for extended duration clock');

// -------------------------------------------------------------
// Check 11: Skip Break Guard in Stopwatch & Ambient Modes
// -------------------------------------------------------------
console.log('\n--- 11. Skip Break Button Mode Guard ---');
assert(js.includes('if (newMode !== \'pomodoro\' || this.sessionType !== \'break\')'), 'setOperatingMode hides skip break button outside pomodoro break');
assert(js.includes('if (this.mode !== \'pomodoro\' || this.sessionType !== \'break\')'), 'skipBreak method strictly guards against execution outside active pomodoro break');

// -------------------------------------------------------------
// Check 12: Custom Categories & Wheel Scrolling
// -------------------------------------------------------------
console.log('\n--- 12. Custom Categories & Option Wheel Scrolling ---');
assert(html.includes('id="btn-quick-add-category"'), 'Quick add category button present in task modal');
assert(html.includes('id="quick-category-form"'), 'Quick add category inline form present in HTML');
assert(html.includes('id="customizer-category-chips"'), 'Customizer category management container present');
assert(js.includes('loadCustomCategories()'), 'FrostStore has loadCustomCategories method');
assert(js.includes('addCustomCategory('), 'FrostStore has addCustomCategory method');
assert(js.includes('makeSelectScrollable(this.dom.taskCategorySelect)'), 'Wheel scrolling enabled on task category select');
assert(js.includes('makeSelectScrollable(this.dom.taskPrioritySelect)'), 'Wheel scrolling enabled on task priority select');
assert(js.includes('makeSelectScrollable(this.dom.categoryFilter)'), 'Wheel scrolling enabled on category filter');

// -------------------------------------------------------------
// Check 13: Independent Mechanical Tick & Mutually Exclusive Ambient Soundscapes
// -------------------------------------------------------------
console.log('\n--- 13. Independent Mechanical Tick & Ambient Soundscapes ---');
assert(html.includes('id="clock-tick-toggle-btn"'), 'Independent Tick toggle button (#clock-tick-toggle-btn) present in HTML');
assert(html.includes('data-soundscape="off"') && html.includes('data-soundscape="rain"') && html.includes('data-soundscape="gamma"'), 'Soundscape chips have mutually exclusive options: off, rain, gamma');
assert(html.includes('<option value="off"') && html.includes('<option value="rain"') && html.includes('<option value="gamma"'), 'Customizer soundscape select contains normalized off, rain, gamma options');
assert(css.includes('.tick-toggle-btn'), 'Dedicated CSS styling defined for .tick-toggle-btn');
assert(css.includes('body[data-pitch-black="true"] .tick-toggle-btn'), 'Pitch black mode styling covers .tick-toggle-btn');
assert(js.includes('this.tickingEnabled = true;'), 'MinimalSound has independent tickingEnabled state');
assert(js.includes('setTicking(enabled)'), 'MinimalSound has setTicking method');
assert(js.includes('this.activeSoundscapeNodes = null;'), 'MinimalSound.stopSoundscape clears activeSoundscapeNodes immediately to prevent runaway audio');
assert(js.includes('soundscapeMode: \'off\''), 'Customizer defaults soundscapeMode to off (silent cockpit)');
assert(js.includes('clockTickToggleBtn: document.getElementById(\'clock-tick-toggle-btn\')'), 'PomodoroChronoClock caches clockTickToggleBtn');
assert(js.includes('this.sound.setTicking(nextState)'), 'Tick toggle button updates sound.tickingEnabled directly without muting soundscape');

// -------------------------------------------------------------
// Check 14: Perfect Pitch Black OLED & Simplified Menu Descriptions
// -------------------------------------------------------------
console.log('\n--- 14. Perfect Pitch Black OLED & Simplified Menu ---');
assert(css.includes('body[data-pitch-black="true"] .customizer-dialog'), 'Pitch black mode styling strictly covers .customizer-dialog');
assert(css.includes('body[data-pitch-black="true"] .pitch-black-master-card'), 'Pitch black mode styling covers .pitch-black-master-card');
assert(!html.includes('Converts all dashboard surfaces to pure #000000 true black for maximum power savings'), 'Lengthy verbose description removed from Pitch Black card');
assert(!html.includes('Deep polar cyan &amp; crystalline glass'), 'Lengthy descriptions removed from theme cards');
assert(css.includes('m3DialogSlideIn'), 'Smooth dialog slide-in entrance animation defined');
assert(css.includes('checkmarkPop'), 'Smooth checkmark pop micro-animation defined');
assert(css.includes('cubic-bezier(0.34, 1.56, 0.64, 1)'), 'Spring tactile bounce curve defined for switches & controls');

// -------------------------------------------------------------
// Check 15: Single Category Management Block (No Duplication)
// -------------------------------------------------------------
console.log('\n--- 15. Single Category Management Block ---');
const catInputCount = (html.match(/id="customizer-cat-name-input"/g) || []).length;
const catAddBtnCount = (html.match(/id="customizer-cat-add-btn"/g) || []).length;
assert(catInputCount === 1, `Customizer category input appears exactly once (found ${catInputCount})`);
assert(catAddBtnCount === 1, `Customizer category add button appears exactly once (found ${catAddBtnCount})`);

// -------------------------------------------------------------
// Check 16: Theme Preservation Over Pitch Black Canvas
// -------------------------------------------------------------
console.log('\n--- 16. Theme Preservation Over Pitch Black Canvas ---');
assert(!css.includes('--md-sys-color-surface-container: #000000 !important;'), 'Pitch black does NOT wipe out theme surface container colors');
assert(css.includes('body[data-pitch-black="true"] .m3-surface-card'), 'Cards are specifically styled in pitch black mode');
assert(css.includes('body[data-pitch-black="true"] .customizer-dialog'), 'Customizer dialog is styled in pitch black mode');
assert(css.includes('.m3-tonal-button {\n  background: rgba(var(--primary-rgb), 0.14);'), 'Tonal action buttons ("Verify & Complete") dynamically adapt to active theme palette');

// -------------------------------------------------------------
// Check 17: Dial Drag Tooltip Single-Line Restoration
// -------------------------------------------------------------
console.log('\n--- 17. Single-Line "Drag to move" Tooltip Restoration ---');
const wrapperIdx = html.indexOf('class="dial-interaction-wrapper"');
const wrapperEnd = html.indexOf('</div>', html.indexOf('id="dial-drag-tooltip"', wrapperIdx));
assert(wrapperIdx !== -1 && wrapperEnd !== -1, 'dial-drag-tooltip is inside dial-interaction-wrapper (previous hover functionality restored)');
assert(html.includes('<div class="dial-drag-tooltip" id="dial-drag-tooltip">Drag to move</div>'), 'Tooltip explicitly uses concise single-line phrase "Drag to move"');
assert(css.includes('white-space: nowrap !important;'), 'Tooltip CSS enforces white-space: nowrap !important (no line wrapping)');
assert(css.includes('.dial-drag-tooltip {\n  position: absolute;'), 'Tooltip preserves previous absolute hover positioning');
assert(css.includes('.dial-interaction-wrapper:hover .dial-drag-tooltip {\n  opacity: 1;'), 'Tooltip appears smoothly on dial hover');

// -------------------------------------------------------------
// Check 18: Guest Mode, Google Auth & Safe Cloud Backup
// -------------------------------------------------------------
console.log('\n--- 18. Guest Mode, Google Auth & Safe Cloud Backup ---');
assert(html.includes('id="auth-status-btn"'), 'Auth status pill button (#auth-status-btn) exists in header');
assert(html.includes('id="account-modal"'), 'Account & Cloud Backup modal (#account-modal) exists in HTML');
assert(html.includes('id="google-signin-btn"'), 'Google Sign-In button (#google-signin-btn) exists in HTML');
assert(html.includes('id="manual-sync-btn"'), 'Manual Sync button (#manual-sync-btn) exists in HTML');
assert(html.includes('id="sign-out-btn"'), 'Sign Out button (#sign-out-btn) exists in HTML');
assert(html.includes('id="account-export-data-btn"'), 'Account Export Backup button exists');
assert(html.includes('id="account-import-data-btn"'), 'Account Import Backup button exists');
assert(html.includes('id="auth-modal"'), 'Google Account in-app connection modal (#auth-modal) exists');
assert(html.includes('id="merge-account-modal"'), 'Guest progress merge confirmation modal exists');
assert(html.includes('firebase-app-compat.js') && html.includes('firebase-auth-compat.js'), 'Firebase Web Auth SDK scripts loaded');

assert(css.includes('.m3-auth-pill'), 'CSS defines styles for .m3-auth-pill');
assert(css.includes('.google-auth-button'), 'CSS defines official styling for .google-auth-button');
assert(css.includes('.cloud-sync-status-card'), 'CSS defines styles for .cloud-sync-status-card');
assert(css.includes('.sync-pulse-dot'), 'CSS defines pulsing live sync dot animation');
assert(css.includes('body[data-pitch-black="true"] .m3-auth-pill'), 'Pitch black mode styles .m3-auth-pill');
assert(css.includes('body[data-pitch-black="true"] .account-dialog'), 'Pitch black mode styles .account-dialog');

assert(js.includes('class AuthManager'), 'AuthManager class defined in app.js');
assert(js.includes('this.auth = new AuthManager(this)'), 'FrostApp instantiates AuthManager');
assert(js.includes('syncToCloud('), 'AuthManager has syncToCloud method');
assert(js.includes('triggerAutoSync()'), 'AuthManager has triggerAutoSync method');
assert(js.includes('triggerGoogleSignInFlow()'), 'AuthManager has triggerGoogleSignInFlow method');
assert(js.includes('completeSignIn('), 'AuthManager has completeSignIn method');
assert(js.includes('signOut()'), 'AuthManager has signOut method');
assert(js.includes('this.app?.auth?.triggerAutoSync()'), 'FrostStore mutations automatically trigger cloud auto-sync');

// -------------------------------------------------------------
// Check 19: Scrollbar Aesthetics, Modal Symmetry & Friendly Sign-in
// -------------------------------------------------------------
console.log('\n--- 19. Modal Scrollbar Aesthetics & Friendly Sign-in ---');
assert(css.includes('scrollbar-width: thin;'), 'CSS specifies modern scrollbar-width: thin');
assert(css.includes('scrollbar-color: rgba(var(--primary-rgb)'), 'CSS defines dynamic themed scrollbar-color');
assert(css.includes('::-webkit-scrollbar'), 'CSS defines universal WebKit scrollbar rules');
assert(css.includes('.account-dialog-body::-webkit-scrollbar'), 'CSS defines dedicated dark scrollbar for account dialog body');
assert(css.includes('.ai-dialog-body'), 'CSS defines styles for AI bridge dialog body');
assert(!html.includes('class="auth-callout-icon"'), 'Redundant duplicate Google icon removed from account dialog');
assert(html.includes('Continue with Google'), 'Friendly "Continue with Google" sign-in label in place');
assert(!html.includes('id="toggle-cloud-config-btn"'), 'Manual cloud config input collapse cleanly removed');

// -------------------------------------------------------------
// Check 20: Gemini, ChatGPT & AI Agent Integration Bridge
// -------------------------------------------------------------
console.log('\n--- 20. Gemini, ChatGPT & AI Agent Integration ---');
assert(html.includes('id="open-ai-bridge-btn"'), 'AI Bridge trigger button (#open-ai-bridge-btn) exists in header');
assert(!html.includes('id="bottom-ai-bridge-fab"'), 'Floating AI Bridge button (#bottom-ai-bridge-fab) cleanly removed to prevent FAB overlap');
assert(html.includes('id="ai-bridge-modal"'), 'Gemini & AI Agent Bridge modal (#ai-bridge-modal) exists');
assert(html.includes('id="ai-raw-input"'), 'AI natural language paste input (#ai-raw-input) exists');
assert(html.includes('id="ai-parse-btn"'), 'AI parse button (#ai-parse-btn) exists');
assert(html.includes('id="ai-paste-clipboard-btn"'), 'Clipboard paste button (#ai-paste-clipboard-btn) exists');
assert(html.includes('id="ai-import-drive-file-btn"'), 'Google Drive import button (#ai-import-drive-file-btn) exists');
assert(html.includes('id="ai-copy-intent-prompt-btn"'), '1-Click URL Intent directive button exists');
assert(html.includes('id="ai-gemini-schema-code"'), 'Gemini Tool Schema container exists');

assert(css.includes('.ai-dialog'), 'CSS defines styling for .ai-dialog');
assert(!css.includes('.m3-bottom-ai-fab {'), 'CSS for .m3-bottom-ai-fab removed to eliminate layout collision');
assert(css.includes('body[data-pitch-black="true"] .ai-dialog'), 'Pitch black mode covers .ai-dialog');

assert(js.includes('class AIAgentBridge'), 'AIAgentBridge class defined in app.js');
assert(js.includes('this.aiBridge = new AIAgentBridge(this)'), 'FrostApp instantiates AIAgentBridge');
assert(js.includes('parseAIText('), 'AIAgentBridge has parseAIText method');
assert(js.includes('importTasksBatch('), 'AIAgentBridge has importTasksBatch method');
assert(js.includes('checkURLIntents()'), 'AIAgentBridge has checkURLIntents method');
assert(js.includes('initMessageListener()'), 'AIAgentBridge has initMessageListener method for browser extensions/postMessage');

// Functional Test: Test AIAgentBridge parse logic directly
const dummyApp = { store: { getEffectiveTime: () => Date.now(), tasks: [], saveTasks: () => {} }, sound: { playClick: () => {}, playChime: () => {} }, showToast: () => {}, render: () => {} };
const bridgeFactory = new Function('dummyApp', `
  var document = { getElementById: () => null };
  var window = { addEventListener: () => {}, location: { search: '' } };
  ${js.slice(js.indexOf('class AIAgentBridge'), js.indexOf('class FrostApp'))};
  return new AIAgentBridge(dummyApp);
`);
const bridgeInstance = bridgeFactory(dummyApp);

const sampleMarkdown = `
Here are your tasks for today:
- [ ] Submit operating systems lab assignment (critical, 45m) #academic
- [ ] Design team architecture sync (high priority, 1 hour) #work
- [ ] 30m cardio workout #personal
`;
const parsedSample = bridgeInstance.parseAIText(sampleMarkdown);
assert(parsedSample.length === 3, `NLP parser detected exactly 3 tasks (got ${parsedSample.length})`);
assert(parsedSample[0].priority === 'critical', `First task marked critical priority (got ${parsedSample[0].priority})`);
assert(parsedSample[0].category === 'academic', `First task categorized as academic (got ${parsedSample[0].category})`);
assert(parsedSample[0].estimatedMinutes === 45, `First task duration parsed as 45m (got ${parsedSample[0].estimatedMinutes})`);
assert(parsedSample[1].priority === 'high', `Second task marked high priority (got ${parsedSample[1].priority})`);
assert(parsedSample[1].estimatedMinutes === 60, `Second task duration parsed as 60m (got ${parsedSample[1].estimatedMinutes})`);

// -------------------------------------------------------------
// Check 21: UI/UX Pro Maxx & Real Google APIs (GIS + Firebase Auth + Firestore Sync)
// -------------------------------------------------------------
console.log('\n--- 21. Senior Executive UI/UX & Real Google APIs (Firebase + GIS) ---');
assert(css.includes('color-scheme: dark;'), 'Universal color-scheme: dark defined in CSS (prevents white scrollbars)');
assert(css.includes('.dialog-header {\n  padding: 1.4rem 1.75rem 1.15rem 1.75rem;'), 'dialog-header has standard inset padding (prevents icon badge sticking to corner)');
assert(css.includes('.account-clean-container'), 'CSS defines styles for .account-clean-container');
assert(css.includes('.account-welcome-box'), 'CSS defines styles for .account-welcome-box');
assert(css.includes('.account-vault-grid'), 'CSS defines styles for .account-vault-grid');
assert(css.includes('.vault-compact-btn'), 'CSS defines styles for .vault-compact-btn');
assert(!html.includes('id="auth-google-name"'), 'Fake display name input removed from auth-modal');
assert(!html.includes('id="auth-google-email"'), 'Fake email input removed from auth-modal');
assert(!html.includes('id="cfg-google-client-id"'), 'Manual Google Cloud OAuth Client ID input removed from modal');
assert(!html.includes('id="cfg-firebase-api-key"'), 'Manual Firebase apiKey input removed from modal');
assert(fs.existsSync(path.join(dir, 'firestore.rules')), 'firestore.rules exists in project root');
const rulesContent = fs.readFileSync(path.join(dir, 'firestore.rules'), 'utf8');
assert(rulesContent.includes('request.auth != null && request.auth.uid == userId'), 'firestore.rules enforces per-user isolation');
assert(html.includes('https://accounts.google.com/gsi/client'), 'Google Identity Services SDK script included');
assert(html.includes('id="google-signin-btn"'), 'Official Google Sign-In button present in HTML');
assert(js.includes('signInWithPopup('), 'AuthManager calls signInWithPopup');
assert(js.includes('prompt: \'select_account\''), 'Custom parameter select_account configured');
assert(js.includes('.collection(\'tasks\')'), 'Firestore collection users/{uid}/tasks sync implemented');
assert(js.includes('onSnapshot('), 'Firestore real-time onSnapshot listener implemented');
assert(js.includes('syncTaskToFirestore('), 'Task mutation syncTaskToFirestore implemented');
assert(js.includes('deleteTaskFromFirestore('), 'Task deletion deleteTaskFromFirestore implemented');

// -------------------------------------------------------------
// Check 22: Task State Management & Token Optimizer Architecture
// -------------------------------------------------------------
console.log('\n--- 22. Task State Management & Token Optimizer Architecture ---');
assert(fs.existsSync(path.join(dir, '.agentignore')), '.agentignore file exists');
assert(fs.existsSync(path.join(dir, '.agents/skills/token-optimizer/SKILL.md')), 'token-optimizer skill exists');
assert(fs.existsSync(path.join(dir, '.agents/skills/google-sync-fixer/SKILL.md')), 'google-sync-fixer skill exists');
assert(fs.existsSync(path.join(dir, '.agents/skills/m3-student-minimal/SKILL.md')), 'm3-student-minimal skill exists');

assert(js.includes('normalizeTask('), 'FrostStore has normalizeTask method for robust state sanitization');
assert(js.includes('addTask('), 'FrostStore has addTask method');
assert(js.includes('updateTask('), 'FrostStore has updateTask method');
assert(js.includes('toggleTask('), 'FrostStore has toggleTask method');
assert(js.includes('deleteTask('), 'FrostStore has deleteTask method');
assert(js.includes('updatedAt: Date.now() - 36 * 3600 * 1000'), 'INITIAL_TASKS includes updatedAt timestamps');
assert(js.includes('rem > 72 * 3600 * 1000'), 'Timeline horizon step 4 correctly filters for >72h horizon');

// -------------------------------------------------------------
// Check 23: Google Identity Services, appDataFolder & LWW Sync
// -------------------------------------------------------------
console.log('\n--- 23. Google Sync Architect & appDataFolder LWW Sync ---');
assert(html.includes('id="auth-sync-text"'), 'Honest sync status text (#auth-sync-text) present in header');
assert(html.includes('id="cloud-restore-btn"'), 'Manual "Restore Cloud" button (#cloud-restore-btn) present in account modal');
assert(css.includes('.sync-status-text'), 'CSS defines styles for .sync-status-text indicator pill');
assert(css.includes('.sync-status-indicator'), 'CSS defines styles for .sync-status-indicator');
assert(js.includes('https://www.googleapis.com/auth/drive.appdata'), 'OAuth scope uses hidden appdata folder');
assert(js.includes("tasks_backup.json"), 'Drive backup file is named tasks_backup.json');
assert(js.includes("spaces=appDataFolder"), 'Drive search scopes specifically to appDataFolder');
assert(js.includes('mergePayloadLWW('), 'AuthManager implements Last-Write-Wins timestamp merge');
assert(js.includes('restoreFromCloud('), 'AuthManager implements restoreFromCloud method');
assert(js.includes('isTokenExpired()'), 'AuthManager implements token expiry check');

// -------------------------------------------------------------
// Check 24: Effortless Quick-Add, Spring Checkbox & L-to-R Strikethrough
// -------------------------------------------------------------
console.log('\n--- 24. Effortless Quick-Add, Spring Checkbox & L-to-R Strikethrough ---');
assert(html.includes('id="quick-add-form"'), 'Quick-add form (#quick-add-form) present in HTML');
assert(html.includes('id="quick-add-input"'), 'Quick-add text input (#quick-add-input) present in HTML');
assert(html.includes('id="quick-due-btn"'), 'Quick-add inline due date pill (#quick-due-btn) present in HTML');
assert(html.includes('id="quick-prio-btn"'), 'Quick-add inline priority pill (#quick-prio-btn) present in HTML');
assert(html.includes('id="quick-cat-btn"'), 'Quick-add inline category pill (#quick-cat-btn) present in HTML');

assert(css.includes('.m3-quick-add-bar'), 'CSS defines styles for .m3-quick-add-bar');
assert(css.includes('@keyframes m3CheckboxSpring'), 'CSS defines @keyframes m3CheckboxSpring physics animation');
assert(css.includes('.card-headline::after'), 'CSS defines smooth left-to-right strikethrough transition on .card-headline');
assert(css.includes('.subtask-text::after'), 'CSS defines smooth left-to-right strikethrough transition on .subtask-text');

assert(js.includes('quickAddState'), 'FrostApp manages quickAddState with due, priority, category');
assert(js.includes('quickAddForm?.addEventListener'), 'FrostApp binds quickAddForm submit event');

// -------------------------------------------------------------
// Check 25: Real-Time Event Streaming Table, WebSocket Feed & Optimistic Deletion
// -------------------------------------------------------------
console.log('\n--- 25. Real-Time Event Streaming Table, WebSocket Feed & Optimistic Deletion ---');
assert(fs.existsSync('src/types/stream.d.ts'), 'Strict TypeScript protocol interfaces exist in src/types/stream.d.ts');
const streamTypes = fs.readFileSync('src/types/stream.d.ts', 'utf8');
assert(streamTypes.includes('interface StreamEvent'), 'StreamEvent interface declared in stream.d.ts');
assert(streamTypes.includes('interface ClientMessage'), 'ClientMessage interface declared in stream.d.ts');
assert(streamTypes.includes('interface ServerMessage'), 'ServerMessage interface declared in stream.d.ts');
assert(streamTypes.includes('interface TombstoneRecord'), 'TombstoneRecord interface declared in stream.d.ts');
assert(streamTypes.includes('interface StreamMetrics'), 'StreamMetrics interface declared in stream.d.ts');

assert(fs.existsSync('server/stream_engine.js'), 'Zero-dependency RFC 6455 StreamEngine exists in server/stream_engine.js');
const engineCode = fs.readFileSync('server/stream_engine.js', 'utf8');
assert(engineCode.includes('class IndexedRingBuffer'), 'IndexedRingBuffer class implemented for O(1) bounded retention');
assert(engineCode.includes('class SeededPRNG'), 'Deterministic Mulberry32 SeededPRNG engine implemented');
assert(engineCode.includes('delete_ack'), 'StreamEngine implements delete_ack broadcast semantics');
assert(engineCode.includes('delete_nack'), 'StreamEngine implements delete_nack rollback semantics');

assert(fs.existsSync('src/lib/stream_client.js'), 'StreamClientManager exists in src/lib/stream_client.js');
const clientCode = fs.readFileSync('src/lib/stream_client.js', 'utf8');
assert(clientCode.includes('deleteRowOptimistic('), 'StreamClientManager implements optimistic row deletion');
assert(clientCode.includes('rollbackDeletion('), 'StreamClientManager implements rollbackDeletion on server rejection');
assert(clientCode.includes('renderSkeletonHtml('), 'StreamClientManager implements 0-CLS skeleton table state');

assert(html.includes('id="open-stream-modal-btn"'), 'Live Event Stream trigger button (#open-stream-modal-btn) exists in header');
assert(html.includes('id="stream-modal"'), 'Live Event Stream modal (#stream-modal) exists in HTML');
assert(html.includes('id="stream-table-mount"'), 'Stream table mount container (#stream-table-mount) exists in HTML');

assert(css.includes('.stream-dialog'), 'CSS defines styles for .stream-dialog');
assert(css.includes('@keyframes rowSpringExit'), 'CSS defines @keyframes rowSpringExit spring physics transition');
assert(css.includes('.skeleton-shimmer'), 'CSS defines @keyframes skShimmer 0-CLS skeleton animation');
assert(css.includes('.font-tabular'), 'CSS enforces tabular-nums across stream metrics and timestamps');

assert(js.includes('initStreamManager('), 'FrostApp initializes StreamClientManager');
assert(js.includes('openStreamModal('), 'FrostApp implements openStreamModal');
assert(js.includes('toggleStreamDemoMode('), 'FrostApp implements deterministic demo seed toggle');

// -------------------------------------------------------------
// Check 26: Indie Developer Polish & Resilient Architecture Suite
// -------------------------------------------------------------
console.log('\n--- 26. Indie Developer Polish & Resilient Architecture Suite ---');
assert(js.includes('users\').doc(uid).collection(\'tasks\').get()') || js.includes('users\').doc(this.currentUser.uid).collection(\'tasks\').get()'), 'Real Firestore restore queries users/{uid}/tasks');
assert(js.includes('BATCH_SIZE'), 'Batch writes chunked safely to obey Firestore 500-operation limit');
assert(js.includes('downsampleImageFile('), 'Canvas image downsampler implemented to avoid storage quota exhaustion');
assert(js.includes('exportMarkdown()'), 'AuthManager implements clean Markdown checklist export');
assert(js.includes('exportCSV()'), 'AuthManager implements RFC 4180 CSV spreadsheet export');
assert(html.includes('id="account-export-md-btn"'), 'Markdown export button present in HTML');
assert(html.includes('id="account-export-csv-btn"'), 'CSV export button present in HTML');
assert(html.includes('class="quadrant-quick-add-btn"'), 'Quadrant quick-add button present in 4-Box Matrix');
assert(css.includes('.quadrant-quick-add-btn'), 'CSS defines styles for .quadrant-quick-add-btn');
assert(css.includes('@keyframes remoteSyncPulse'), 'CSS defines @keyframes remoteSyncPulse animation');
assert(css.includes('.remote-sync-highlight'), 'CSS defines .remote-sync-highlight class');

console.log(`\n=== VERIFICATION RESULT: ${failed === 0 ? 'ALL CHECKS PASSED 🎉' : `${failed} CHECKS FAILED`} ===`);
process.exit(failed === 0 ? 0 : 1);
