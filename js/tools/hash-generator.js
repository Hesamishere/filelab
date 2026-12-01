(() => {
  'use strict';
  const { esc, fmtSize, copyText, readBuffer, dropzone } = FileLab.utils;
  const LIMIT = 256 * 1024 * 1024; // Web Crypto cannot stream, so the whole file is held in memory
  const toHex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');

  FileLab.register({
    id: 'hash-generator',
    mount(root, ctx) {
      root = root.appendChild(document.createElement('div')); // own container, so listeners never outlive this tool
      const subtle = window.crypto && window.crypto.subtle;
      let mode = ctx.files.length ? 'file' : 'text', file = ctx.files[0] || null, token = 0, hash = '', timer;
      root.innerHTML = `<div class="tl">
        <div class="chips" role="group" aria-label="Input type"><button class="chip" data-mode="text">Text</button><button class="chip" data-mode="file">File</button></div>
        <div data-panel="text"><textarea rows="5" placeholder="Type or paste text to hash (UTF-8)" aria-label="Text to hash"></textarea></div>
        <div data-panel="file"><div data-slot></div><p class="muted" data-fileinfo></p></div>
        <div><span class="muted">SHA-256</span><code class="hash-out" aria-live="polite"></code></div>
        <p class="tl-msg" role="status"></p>
        <div class="tl-actions"><button class="btn primary" data-act="copy" disabled>Copy hash</button><button class="btn" data-act="clear">Clear</button></div></div>`;
      const q = s => root.querySelector(s), out = q('.hash-out'), ta = q('textarea');
      const say = (t, k = '') => { const m = q('.tl-msg'); m.textContent = t; m.className = 'tl-msg ' + k; };
      q('[data-slot]').replaceWith(dropzone({ label: 'Choose a file to hash', onFiles: f => { file = f[0]; refresh(); } }));
      const show = h => { hash = h; out.textContent = h || '—'; q('[data-act=copy]').disabled = !h; };

      async function run(getBuffer) {
        const my = ++token; show(''); say('Hashing…');
        try {
          const digest = await subtle.digest('SHA-256', await getBuffer());
          if (my !== token) return; show(toHex(digest)); say('Done.', 'ok');
        } catch (e) {
          if (my === token) say(e instanceof RangeError ? 'Not enough memory to hash this file.' : 'Could not read or hash this input. If the file is open elsewhere or was moved, select it again.', 'err');
        }
      }
      function refresh() {
        token++; clearTimeout(timer);
        root.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
        q('[data-panel=text]').hidden = mode !== 'text'; q('[data-panel=file]').hidden = mode !== 'file';
        q('[data-fileinfo]').textContent = file ? `${file.name} · ${fmtSize(file.size)}` : '';
        show('');
        if (!subtle) return say('SHA-256 needs the Web Crypto API, which browsers only provide in secure contexts (https, localhost or a local file). Open FileLab from one of those.', 'err');
        if (mode === 'text') {
          if (!ta.value) return say('Type or paste text to see its hash.');
          run(() => new TextEncoder().encode(ta.value));
        } else if (!file) say('Choose a file to see its hash.');
        else if (file.size > LIMIT) say(`This file is ${fmtSize(file.size)}. Files over ${fmtSize(LIMIT)} are too large to hash in the browser here.`, 'err');
        else run(() => readBuffer(file));
      }
      root.addEventListener('click', async e => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.mode) { mode = b.dataset.mode; refresh(); }
        else if (b.dataset.act === 'copy' && hash) say((await copyText(hash)) ? 'Hash copied.' : 'Copy failed. Select the hash and copy it manually.', 'ok');
        else if (b.dataset.act === 'clear') { ta.value = ''; file = null; token++; show(''); say(''); refresh(); }
      });
      ta.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(refresh, 200); });
      refresh();
      return () => { token++; clearTimeout(timer); };
    }
  });
})();
