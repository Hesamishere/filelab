/* FileLab core: tool registry + small shared utilities. Tool modules depend only on this. */
(() => {
  'use strict';
  const tools = {};
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtSize = b => {
    if (b < 1024) return b + ' B';
    const u = ['KB', 'MB', 'GB', 'TB']; let i = -1;
    do { b /= 1024; i++; } while (b >= 1024 && i < u.length - 1);
    return b.toFixed(b >= 10 ? 0 : 1) + ' ' + u[i];
  };
  async function copyText(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(text); return true; }
    } catch { /* fall through to legacy path */ }
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.cssText = 'position:fixed;opacity:0';
    document.body.appendChild(ta); ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { /* ignore */ }
    ta.remove();
    return ok;
  }
  const readBuffer = file => file.arrayBuffer ? file.arrayBuffer() : new Promise((res, rej) => {
    const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsArrayBuffer(file);
  });
  function download(blob, name) {
    const url = URL.createObjectURL(blob);
    const inTelegram = !!(window.Telegram && window.Telegram.WebApp && window.Telegram.WebApp.initData);
    const release = () => setTimeout(() => URL.revokeObjectURL(url), 60000);
    const fallback = () => {
      // Telegram's native downloadFile API requires a public HTTPS URL.
      // FileLab outputs are local Blob URLs, so open the local result instead.
      let opened = null;
      try { opened = window.open(url, '_blank', 'noopener'); } catch { /* WebView may block popups. */ }
      if (!opened) {
        const a = document.createElement('a');
        a.href = url; a.download = name; a.target = '_blank'; a.rel = 'noopener';
        document.body.appendChild(a); a.click(); a.remove();
      }
      release();
    };

    if (inTelegram && typeof navigator.share === 'function' && typeof navigator.canShare === 'function') {
      try {
        const file = new File([blob], name, { type: blob.type || 'application/octet-stream' });
        if (navigator.canShare({ files: [file] })) {
          // Call share immediately from the user's click so the WebView keeps user activation.
          navigator.share({ files: [file], title: name }).catch(err => {
            if (!err || err.name !== 'AbortError') fallback();
            else release();
          });
          return;
        }
      } catch { /* Use the WebView fallback below. */ }
    }

    if (inTelegram) fallback();
    else {
      const a = document.createElement('a');
      a.href = url; a.download = name;
      document.body.appendChild(a); a.click(); a.remove();
      release();
    }
  }
  function dropzone({ accept = '', multiple = false, label, onFiles }) {
    const el = document.createElement('div');
    el.className = 'tl-drop'; el.tabIndex = 0; el.setAttribute('role', 'button');
    el.innerHTML = `<strong>${esc(label)}</strong><span class="muted">or drag and drop here</span>`;
    const input = Object.assign(document.createElement('input'), { type: 'file', hidden: true, accept, multiple });
    el.append(input);
    const take = list => { const f = [...list]; if (f.length) onFiles(multiple ? f : f.slice(0, 1)); };
    el.addEventListener('click', e => { if (e.target !== input) input.click(); });
    el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } });
    input.addEventListener('change', () => { take(input.files); input.value = ''; });
    ['dragenter', 'dragover'].forEach(n => el.addEventListener(n, e => { e.preventDefault(); el.classList.add('over'); }));
    ['dragleave', 'drop'].forEach(n => el.addEventListener(n, e => { e.preventDefault(); el.classList.remove('over'); }));
    el.addEventListener('drop', e => take(e.dataTransfer.files));
    return el;
  }
  /** mod = { id, mount(rootElement, { files }) -> optional cleanup function } */
  const register = mod => { tools[mod.id] = mod; };
  window.FileLab = { tools, register, utils: { esc, fmtSize, copyText, readBuffer, download, dropzone } };
})();
