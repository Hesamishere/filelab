(() => {
  'use strict';
  const { esc, fmtSize, download, dropzone } = FileLab.utils;

  const loadImage = file => new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not read this image.')); };
    img.src = url;
  });
  const canvasBlob = canvas => new Promise((resolve, reject) =>
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Could not create an image tile.')), 'image/jpeg', .94)
  );
  const safeName = name => (name.replace(/\.[^.]+$/, '') || 'photo').replace(/[^\w-]+/g, '-').slice(0, 60);

  FileLab.register({
    id: 'photo-slicer',
    mount(root, { files = [] } = {}) {
      root = root.appendChild(document.createElement('div'));
      root.innerHTML = `
        <div class="tl photo-slicer">
          <div data-upload></div>
          <div class="tl-row ps-controls">
            <label>Columns <select data-cols><option>2</option><option selected>3</option><option>4</option><option>5</option></select></label>
            <label>Rows <select data-rows><option>1</option><option>2</option><option selected>3</option><option>4</option><option>5</option><option>6</option></select></label>
            <label>Order <select data-order><option value="row">Left to right</option><option value="column">Top to bottom</option></select></label>
            <label>Border mode <select data-border-mode><option value="native" selected>Telegram Native</option><option value="custom">Custom Border</option></select></label>
            <label>Border thickness <input data-border type="range" min="1" max="20" value="3" disabled></label>
            <label>Border color <input data-border-color type="color" value="#000000" disabled></label>
          </div>
          <p class="muted">Each tile keeps its exact place in the original image. Publish in the numbered order.</p>
          <div class="ps-preview" data-preview><div class="ps-empty">Your image preview will appear here.</div></div>
          <div class="ps-telegram-wrap">
            <div class="ps-telegram-heading"><strong>Telegram Grid Preview</strong><span class="muted">Approximate profile view</span></div>
            <div class="ps-telegram-grid" data-telegram-preview><div class="ps-empty">Upload a photo to preview your profile grid.</div></div>
            <p class="muted ps-hint">Shows the tiles in profile order with simulated Telegram spacing. Telegram may crop thumbnails differently depending on its app version and layout.</p>
          </div>
          <div class="ps-summary muted" data-summary></div>
          <p class="tl-msg" role="status" aria-live="polite"></p>
          <div class="tl-actions">
            <button class="btn primary" data-zip disabled>Download all as ZIP</button>
            <button class="btn" data-pieces disabled>Download tiles individually</button>
          </div>
          <div class="ps-files" data-files></div>
        </div>`;
      const q = s => root.querySelector(s);
      let file = null, img = null, tiles = [], objectUrl = null;
      const say = (message, type = '') => { q('.tl-msg').textContent = message; q('.tl-msg').className = 'tl-msg ' + type; };
      const clearTiles = () => {
        tiles.forEach(t => { if (t.previewUrl) URL.revokeObjectURL(t.previewUrl); });
        tiles = [];
        q('[data-files]').innerHTML = '';
        q('[data-telegram-preview]').innerHTML = '<div class="ps-empty">Preparing Telegram grid preview…</div>';
        q('[data-zip]').disabled = q('[data-pieces]').disabled = true;
      };
      const numberFor = (x, y, cols, rows, order) => cols * rows - (order === 'column' ? x * rows + y : y * cols + x);
      async function build() {
        if (!img || !file) return;
        clearTiles();
        const cols = +q('[data-cols]').value, rows = +q('[data-rows]').value;
        const order = q('[data-order]').value;
        const customBorder = q('[data-border-mode]').value === 'custom';
        const borderWidth = customBorder ? +q('[data-border]').value : 0;
        const borderColor = q('[data-border-color]').value;
        const preview = q('[data-preview]');
        preview.innerHTML = '';
        const grid = document.createElement('div');
        grid.className = 'ps-grid';
        grid.style.gridTemplateColumns = `repeat(${cols}, minmax(0, 1fr))`;
        grid.style.gridTemplateRows = `repeat(${rows}, minmax(0, 1fr))`;
        grid.style.aspectRatio = `${img.naturalWidth} / ${img.naturalHeight}`;
        grid.style.backgroundImage = `url("${objectUrl}")`;
        grid.style.backgroundSize = '100% 100%';
        for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
          const cell = document.createElement('span');
          cell.textContent = numberFor(x, y, cols, rows, order);
          cell.className = 'ps-cell';
          cell.style.borderWidth = `${borderWidth}px`;
          cell.style.borderColor = borderColor;
          grid.append(cell);
        }
        preview.append(grid);
        q('[data-summary]').textContent = `${cols * rows} tiles · original ${img.naturalWidth} × ${img.naturalHeight}px · numbered in publishing order`;
        say('Preparing image tiles…');
        try {
          const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
          for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
            const sx = Math.round(x * img.naturalWidth / cols);
            const sy = Math.round(y * img.naturalHeight / rows);
            const ex = Math.round((x + 1) * img.naturalWidth / cols);
            const ey = Math.round((y + 1) * img.naturalHeight / rows);
            canvas.width = ex - sx; canvas.height = ey - sy;
            ctx.drawImage(img, sx, sy, ex - sx, ey - sy, 0, 0, canvas.width, canvas.height);
            if (borderWidth > 0) {
              ctx.strokeStyle = borderColor;
              ctx.lineWidth = borderWidth;
              ctx.strokeRect(0, 0, canvas.width, canvas.height);
            }
            const blob = await canvasBlob(canvas);
            tiles.push({ x, y, number: numberFor(x, y, cols, rows, order), blob,
              name: `${safeName(file.name)}-${String(numberFor(x, y, cols, rows, order)).padStart(2, '0')}.jpg` });
          }
          tiles.sort((a, b) => a.number - b.number);
          const telegramGrid = q('[data-telegram-preview]');
          telegramGrid.innerHTML = '';
          telegramGrid.style.gridTemplateColumns = `repeat(${cols}, minmax(0, 1fr))`;
          tiles.slice().sort((a, b) => a.y - b.y || a.x - b.x).forEach(tile => {
            tile.previewUrl = URL.createObjectURL(tile.blob);
            const cell = document.createElement('div');
            cell.className = 'ps-telegram-cell';
            const image = document.createElement('img');
            image.src = tile.previewUrl;
            image.alt = `Tile ${tile.number}`;
            image.loading = 'lazy';
            const number = document.createElement('span');
            number.className = 'ps-telegram-number';
            number.textContent = tile.number;
            cell.append(image, number);
            telegramGrid.append(cell);
          });
          q('[data-files]').innerHTML = tiles.map(t => `<div class="ps-file"><span class="ps-number">${t.number}</span><span>${esc(t.name)}</span><small>${fmtSize(t.blob.size)}</small></div>`).join('');
          q('[data-zip]').disabled = q('[data-pieces]').disabled = false;
          say('Tiles are ready. Download the ZIP or save them one by one.', 'ok');
        } catch (error) {
          clearTiles(); say(error.message || 'Could not split this image.', 'err');
        }
      }
      async function chooseImage(next) {
        clearTiles(); file = next; img = null;
        if (objectUrl) URL.revokeObjectURL(objectUrl);
        objectUrl = URL.createObjectURL(next);
        try {
          img = await loadImage(next);
          if (!img.naturalWidth || !img.naturalHeight) throw new Error('Invalid image dimensions.');
          say('Image loaded. Adjust the grid if needed.');
          await build();
        } catch (error) { say(error.message, 'err'); }
      }
      q('[data-upload]').replaceWith(dropzone({
        label: 'Choose a photo to split', accept: 'image/*',
        onFiles: list => chooseImage(list[0])
      }));
      const updateBorderControls = () => {
        const custom = q('[data-border-mode]').value === 'custom';
        q('[data-border]').disabled = !custom;
        q('[data-border-color]').disabled = !custom;
        build();
      };
      q('[data-border-mode]').addEventListener('change', updateBorderControls);
      ['[data-cols]', '[data-rows]', '[data-order]', '[data-border]', '[data-border-color]'].forEach(sel => {
        q(sel).addEventListener('input', build);
        q(sel).addEventListener('change', build);
      });
      q('[data-zip]').addEventListener('click', async () => {
        if (!tiles.length || !window.JSZip) return say('ZIP support is unavailable. Reload the page and try again.', 'err');
        const button = q('[data-zip]'); button.disabled = true;
        try {
          const zip = new JSZip();
          tiles.forEach(tile => zip.file(tile.name, tile.blob));
          const blob = await zip.generateAsync({ type: 'blob' });
          download(blob, `${safeName(file.name)}-telegram-tiles.zip`);
          say(`ZIP ready · ${tiles.length} numbered images.`, 'ok');
        } catch (error) { say(error.message || 'Could not create ZIP.', 'err'); }
        finally { button.disabled = false; }
      });
      q('[data-pieces]').addEventListener('click', () => {
        tiles.forEach(tile => download(tile.blob, tile.name));
        say(`Started saving ${tiles.length} image tiles in publishing order.`, 'ok');
      });
      const firstImage = files.find(f => f && f.type && f.type.startsWith('image/'));
      if (firstImage) chooseImage(firstImage);
      return () => { clearTiles(); if (objectUrl) URL.revokeObjectURL(objectUrl); };
    }
  });
})();