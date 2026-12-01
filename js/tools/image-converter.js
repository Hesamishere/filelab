(() => {
  'use strict';
  const { esc, fmtSize, download, dropzone } = FileLab.utils;
  const FORMATS = { png: { mime: 'image/png', ext: 'png', label: 'PNG' }, jpeg: { mime: 'image/jpeg', ext: 'jpg', label: 'JPEG' }, webp: { mime: 'image/webp', ext: 'webp', label: 'WEBP' } };
  const OK_MIME = ['image/png', 'image/jpeg', 'image/webp', 'image/bmp', 'image/x-ms-bmp'];
  const OK_EXT = ['png', 'jpg', 'jpeg', 'webp', 'bmp'];
  const extOf = n => (n.lastIndexOf('.') > 0 ? n.slice(n.lastIndexOf('.') + 1).toLowerCase() : '');
  const supported = f => OK_MIME.includes(f.type) || (!f.type && OK_EXT.includes(extOf(f.name)));
  const typeLabel = f => (f.type || extOf(f.name) || 'image').replace('image/', '').replace('x-ms-', '').toUpperCase();
  const baseName = n => n.replace(/\.[^.]+$/, '') || 'image';
  const loadImg = url => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('decode')); i.src = url; });
  const wait = () => new Promise(r => setTimeout(r));

  FileLab.register({
    id: 'image-converter',
    mount(root, ctx) {
      root = root.appendChild(document.createElement('div')); // own container, so listeners never outlive this tool
      let items = [], uid = 0, fmt = 'png', quality = 0.92, busy = false, alive = true;
      root.innerHTML = `<div class="tl"><div data-slot></div>
        <div class="tl-row"><label>Output format <select data-fmt>${Object.entries(FORMATS).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('')}</select></label>
          <label data-q hidden>Quality <input type="range" min="0.1" max="1" step="0.01" value="0.92"> <span data-qv>92%</span></label></div>
        <p class="tl-msg" role="status"></p>
        <div class="tl-actions"><button class="btn primary" data-act="convert" disabled>Convert</button>
          <button class="btn" data-act="dlall" hidden>Download all</button><button class="btn" data-act="clear" hidden>Clear all</button></div>
        <div class="tl-list"></div></div>`;
      const q = s => root.querySelector(s);
      const say = (t, k = '') => { const m = q('.tl-msg'); m.textContent = t; m.className = 'tl-msg ' + k; };
      q('[data-slot]').replaceWith(dropzone({ multiple: true, accept: '.png,.jpg,.jpeg,.webp,.bmp,image/png,image/jpeg,image/webp,image/bmp', label: 'Choose PNG, JPG, WEBP or BMP images', onFiles: add }));
      const dropOut = it => { if (it.out) URL.revokeObjectURL(it.out.url); it.out = null; it.convErr = null; };
      const dropAll = () => items.forEach(dropOut);

      function add(files) {
        const bad = [];
        files.forEach(f => {
          if (!supported(f)) return bad.push(f.name);
          const it = { id: ++uid, file: f, url: URL.createObjectURL(f), status: 'loading' };
          items.push(it);
          loadImg(it.url).then(img => {
            it.img = img; it.w = img.naturalWidth; it.h = img.naturalHeight;
            if (!it.w || !it.h) throw new Error('empty'); it.status = 'ready';
          }).catch(() => { it.status = 'error'; it.error = 'This browser could not decode the image. The file may be corrupt or use an unsupported variant.'; })
            .finally(() => { if (alive) render(); });
        });
        say(bad.length ? `Skipped unsupported file${bad.length > 1 ? 's' : ''}: ${bad.join(', ')}. Use PNG, JPG, WEBP or BMP.` : '', bad.length ? 'err' : '');
        render();
      }
      async function convertAll() {
        if (busy) return; busy = true; render();
        const F = FORMATS[fmt]; let ok = 0, fail = 0;
        for (const it of items) {
          if (it.status !== 'ready') continue;
          dropOut(it);
          try {
            const c = document.createElement('canvas'); c.width = it.w; c.height = it.h; // same size keeps the aspect ratio
            const g = c.getContext('2d'); if (!g) throw new Error('Canvas is not available in this browser.');
            if (fmt === 'jpeg') { g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); } // JPEG has no transparency
            g.drawImage(it.img, 0, 0, c.width, c.height);
            const blob = await new Promise(r => c.toBlob(r, F.mime, fmt === 'png' ? undefined : quality));
            if (!blob) throw new Error('Conversion failed. The image may be too large for this browser.');
            if (blob.type !== F.mime) throw new Error(`This browser cannot encode ${F.label}. Try another output format.`);
            it.out = { blob, url: URL.createObjectURL(blob), size: blob.size, label: F.label, ext: F.ext }; ok++;
          } catch (e) { it.convErr = e.message || 'Conversion failed.'; fail++; }
          await wait();
          if (!alive) return;
        }
        busy = false;
        say(`${ok} converted${fail ? `, ${fail} failed` : ''}.`, fail ? 'err' : 'ok'); render();
      }
      const outName = it => { const b = baseName(it.file.name); return extOf(it.file.name) === it.out.ext || (it.out.ext === 'jpg' && extOf(it.file.name) === 'jpeg') ? `${b}-converted.${it.out.ext}` : `${b}.${it.out.ext}`; };
      function row(it) {
        let body = '';
        if (it.status === 'loading') body = '<div class="muted">Reading image…</div>';
        if (it.status === 'error') body = `<div class="tl-msg err">${esc(it.error)}</div>`;
        if (it.convErr) body += `<div class="tl-msg err">${esc(it.convErr)}</div>`;
        if (it.out) {
          const d = Math.round((it.out.size / it.file.size - 1) * 100);
          body += `<dl class="tl-dl"><dt>Original</dt><dd>${fmtSize(it.file.size)}</dd><dt>Converted</dt><dd>${fmtSize(it.out.size)} (${d > 0 ? '+' : ''}${d}%) as ${it.out.label}</dd></dl>
            <button class="btn small primary" data-act="dl" data-id="${it.id}">Download ${esc(outName(it))}</button>`;
        }
        return `<div class="tl-item"><div class="thumbs"><img class="thumb" src="${it.url}" alt="Preview of ${esc(it.file.name)}">${it.out ? `<img class="thumb" src="${it.out.url}" alt="Converted preview">` : ''}</div>
          <div class="tl-grow"><b>${esc(it.file.name)}</b><div class="muted">${typeLabel(it.file)}${it.w ? ` · ${it.w}×${it.h}` : ''} · ${fmtSize(it.file.size)}</div>${body}</div>
          <button class="btn small" data-act="remove" data-id="${it.id}" aria-label="Remove ${esc(it.file.name)}">Remove</button></div>`;
      }
      function render() {
        q('.tl-list').innerHTML = items.length ? items.map(row).join('') : '<p class="muted">No images yet. Add PNG, JPG, WEBP or BMP files to begin.</p>';
        const n = items.filter(i => i.status === 'ready').length;
        const b = q('[data-act=convert]');
        b.disabled = busy || !n; b.textContent = busy ? 'Converting…' : `Convert ${n > 1 ? n + ' images' : 'image'} to ${FORMATS[fmt].label}`;
        q('[data-act=dlall]').hidden = items.filter(i => i.out).length < 2;
        q('[data-act=clear]').hidden = !items.length;
        q('[data-q]').hidden = fmt === 'png';
      }
      root.addEventListener('click', e => {
        const b = e.target.closest('[data-act]'); if (!b) return;
        const it = items.find(x => x.id === +b.dataset.id), a = b.dataset.act;
        if (a === 'convert') convertAll();
        else if (a === 'dl' && it && it.out) download(it.out.blob, outName(it));
        else if (a === 'dlall') items.filter(i => i.out).forEach((i, n) => setTimeout(() => download(i.out.blob, outName(i)), n * 300));
        else if (a === 'remove' && it) { dropOut(it); URL.revokeObjectURL(it.url); items = items.filter(x => x !== it); render(); }
        else if (a === 'clear') { dropAll(); items.forEach(i => URL.revokeObjectURL(i.url)); items = []; say(''); render(); }
      });
      q('[data-fmt]').addEventListener('change', e => { fmt = e.target.value; dropAll(); say(''); render(); });
      const range = q('input[type=range]');
      range.addEventListener('input', () => { q('[data-qv]').textContent = Math.round(range.value * 100) + '%'; });
      range.addEventListener('change', () => { quality = +range.value; dropAll(); render(); });
      add(ctx.files.filter(supported)); render();
      return () => { alive = false; items.forEach(i => { dropOut(i); URL.revokeObjectURL(i.url); }); items = []; };
    }
  });
})();
