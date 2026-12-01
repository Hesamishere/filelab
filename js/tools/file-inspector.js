(() => {
  'use strict';
  const { esc, fmtSize, copyText, dropzone } = FileLab.utils;
  const extOf = n => { const i = n.lastIndexOf('.'); return i > 0 && i < n.length - 1 ? n.slice(i + 1).toLowerCase() : 'none'; };
  const describe = f => ({ name: f.name, ext: extOf(f.name), mime: f.type || 'Unknown', size: f.size, modified: f.lastModified ? new Date(f.lastModified) : null });
  const modText = d => d ? `${d.toLocaleString()} (${d.toISOString()})` : 'Unknown';
  const toText = i => [`Name: ${i.name}`, `Extension: ${i.ext}`, `MIME type: ${i.mime}`,
    `Size: ${fmtSize(i.size)} (${i.size.toLocaleString('en-US')} bytes)`, `Last modified: ${modText(i.modified)}`].join('\n');

  FileLab.register({
    id: 'file-inspector',
    mount(root, ctx) {
      root = root.appendChild(document.createElement('div')); // own container, so listeners never outlive this tool
      let items = [], uid = 0;
      root.innerHTML = `<div class="tl"><div data-slot></div><p class="tl-msg" role="status"></p>
        <div class="tl-actions" data-bar hidden><button class="btn small" data-act="copy-all">Copy all</button><button class="btn small" data-act="clear">Clear all</button></div>
        <div class="tl-list"></div></div>`;
      const q = s => root.querySelector(s);
      const say = (t, k = '') => { const m = q('.tl-msg'); m.textContent = t; m.className = 'tl-msg ' + k; };
      q('[data-slot]').replaceWith(dropzone({ multiple: true, label: 'Choose files to inspect', onFiles: add }));
      function add(files) {
        files.forEach(f => items.push({ id: ++uid, info: describe(f) }));
        say(`${files.length} file${files.length > 1 ? 's' : ''} added.`); render();
      }
      function render() {
        q('[data-bar]').hidden = !items.length;
        q('.tl-list').innerHTML = items.length ? items.map(({ id, info: i }) => `<div class="tl-item"><div class="tl-grow"><b>${esc(i.name)}</b>
          <dl class="tl-dl"><dt>Extension</dt><dd>${esc(i.ext)}</dd><dt>MIME type</dt><dd>${esc(i.mime)}</dd>
          <dt>Size</dt><dd>${fmtSize(i.size)} (${i.size.toLocaleString('en-US')} bytes)</dd><dt>Modified</dt><dd>${esc(modText(i.modified))}</dd></dl>
          <button class="btn small" data-act="copy" data-id="${id}">Copy info</button></div>
          <button class="btn small" data-act="remove" data-id="${id}" aria-label="Remove ${esc(i.name)}">Remove</button></div>`).join('')
          : '<p class="muted">No files yet. Add one or more files to see their details.</p>';
      }
      async function flash(btn, text) {
        const ok = await copyText(text), old = btn.textContent;
        if (!ok) return say('Copy failed. Your browser blocked clipboard access.', 'err');
        btn.textContent = 'Copied'; setTimeout(() => { btn.textContent = old; }, 1200);
      }
      root.addEventListener('click', e => {
        const b = e.target.closest('[data-act]'); if (!b) return;
        const it = items.find(x => x.id === +b.dataset.id);
        if (b.dataset.act === 'copy' && it) flash(b, toText(it.info));
        else if (b.dataset.act === 'remove') { items = items.filter(x => x !== it); render(); }
        else if (b.dataset.act === 'copy-all') flash(b, items.map(x => toText(x.info)).join('\n\n'));
        else if (b.dataset.act === 'clear') { items = []; say(''); render(); }
      });
      if (ctx.files.length) add(ctx.files); else render();
    }
  });
})();
