// src/scripts/pwa-status.ts — loaded on every page by BaseLayout.
// 1. Registers the service worker (any page can be the entry point).
// 2. Shows the "Works Offline" badge ONLY once a service worker controls the page.
// 3. Toggles body.is-offline so the departures board swaps to its offline placeholder.

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((err) => console.error('SW registration failed:', err));
  });
}

function updateStatus() {
  document.body.classList.toggle('is-offline', !navigator.onLine);

  const badge = document.getElementById('pwa-status-badge');
  if (!badge) return;
  const text = badge.querySelector('.status-text');
  const icon = badge.querySelector('.status-icon');
  const controlled = 'serviceWorker' in navigator && !!navigator.serviceWorker.controller;
  if (!controlled) {
    badge.hidden = true;
    return;
  }
  badge.hidden = false;
  badge.classList.toggle('is-offline', !navigator.onLine);
  badge.classList.toggle('online', navigator.onLine);
  if (text) text.textContent = navigator.onLine ? 'Works Offline' : 'Offline Mode Active';
  if (icon) icon.textContent = navigator.onLine ? '✓' : '⚡';
}

updateStatus();
window.addEventListener('online', updateStatus);
window.addEventListener('offline', updateStatus);
if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('controllerchange', updateStatus);
