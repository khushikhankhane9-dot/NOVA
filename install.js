// Installing Nova as an app. Runs only on a real website address, not when the file is double-clicked.
{
  // Netlify's free plan shows a small badge in the bottom right corner. This leaves room for it.
  document.body.classList.toggle('badge', location.hostname.endsWith('.netlify.app'));
  let ask = null;
  const btn = $('installBtn'), web = location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname);
  const app = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (web && !app && self === top) {
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(e => console.warn('App mode unavailable', e));
    addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; btn.hidden = false; });
    addEventListener('appinstalled', () => { btn.hidden = true; toast('Nova is installed'); });
    if (ios) btn.hidden = false;
  }
  btn.onclick = async () => {
    if (ask) { ask.prompt(); const { outcome } = await ask.userChoice; ask = null; if (outcome === 'accepted') btn.hidden = true; return; }
    if (ios) openForm({ title: 'Add Nova to your Home Screen', save: 'OK', body: '<ol><li>Tap the <b>Share</b> button in your browser.</li><li>Choose <b>Add to Home Screen</b>.</li><li>Tap <b>Add</b>.</li></ol>', onSave: async () => {} });
  };
}
