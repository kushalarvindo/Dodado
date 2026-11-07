(() => {
  'use strict';
  let installPrompt;
  document.getElementById('close-clock-sidebar-btn')?.addEventListener('click', () => {
    document.getElementById('clock-sidebar')?.classList.remove('drawer-open');
    document.getElementById('toggle-clock-sidebar-btn')?.focus();
  });
  const button = document.getElementById('install-app-btn');
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    installPrompt = event;
    button.hidden = false;
  });
  button.addEventListener('click', async () => {
    if (!installPrompt) return;
    button.disabled = true;
    try {
      await installPrompt.prompt();
      await installPrompt.userChoice;
    } catch (error) {
      console.warn('App installation was unavailable', error);
    } finally {
      installPrompt = null;
      button.hidden = true;
      button.disabled = false;
    }
  });
  window.addEventListener('appinstalled', () => {
    installPrompt = null;
    button.hidden = true;
  });
  const offlineNotice = document.getElementById('offline-notice');
  const updateConnection = () => { offlineNotice.hidden = navigator.onLine; };
  window.addEventListener('online', updateConnection);
  window.addEventListener('offline', updateConnection);
  updateConnection();
  if ('serviceWorker' in navigator && window.isSecureContext) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').then(registration => {
        const showUpdate = () => {
          document.getElementById('app-update-notice').hidden = false;
        };
        if (registration.waiting) showUpdate();
        registration.addEventListener('updatefound', () => {
          const worker = registration.installing;
          worker?.addEventListener('statechange', () => {
            if (worker.state === 'installed' && navigator.serviceWorker.controller) showUpdate();
          });
        });
      }).catch(error => console.warn('Offline app setup unavailable', error));
    });
  }
})();
