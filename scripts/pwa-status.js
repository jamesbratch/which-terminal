// scripts/pwa-status.js
//
// The "Works Offline" badge starts hidden (via the `hidden` attribute in the HTML) and is
// only shown once a service worker controls the page, i.e. once the site's files have
// actually been cached. Before that, offline use isn't possible, so the claim would be false.

if ('serviceWorker' in navigator) {
  // Register from every page (not just the hub pages), so a first visit to e.g. /about
  // also sets up offline support. Registering an already-registered worker is a no-op.
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js')
      .catch((err) => console.error('SW registration failed:', err));
  });
}

document.addEventListener('DOMContentLoaded', () => {
  const statusBadge = document.getElementById('pwa-status-badge');
  if (!statusBadge) return;
  const statusText = statusBadge.querySelector('.status-text');

  function isControlled() {
    return 'serviceWorker' in navigator && !!navigator.serviceWorker.controller;
  }

  function updateStatus() {
    if (!isControlled()) {
      statusBadge.hidden = true;
      return;
    }
    statusBadge.hidden = false;
    if (navigator.onLine) {
      statusBadge.classList.remove('is-offline');
      statusBadge.classList.add('online');
      if (statusText) statusText.textContent = '✓ Works Offline';
    } else {
      statusBadge.classList.remove('online');
      statusBadge.classList.add('is-offline');
      if (statusText) statusText.textContent = '⚡ Offline Mode Active';
    }
  }

  updateStatus();
  window.addEventListener('online', updateStatus);
  window.addEventListener('offline', updateStatus);
  if ('serviceWorker' in navigator) {
    // Fires when a newly installed worker claims this page (first visit).
    navigator.serviceWorker.addEventListener('controllerchange', updateStatus);
  }
});
