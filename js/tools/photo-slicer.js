(() => {
  'use strict';
  const { esc, fmtSize, download, dropzone } = FileLab.utils;

  const readImage = file => new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file), image = new Image();
    image.onload = () => { URL.revokeObjectURL(url); resolve(image); };
    image.onerror = () => { URL.revokeObjectURL(url); reject(new Error('This image could not be opened.')); };
    image.src = url;
  });
  const toBlob = canvas => new Promise((resolve, reject) =>
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Could not export an image tile.')), 'image/jpeg', .95)
  );
  const baseName = name => (name.replace(/\.[^.]+$/, '') || 'photo').replace(/[^\w-]+/g, '-').slice(0, 55);
  const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

  FileLab.register({
    id: 'photo-slicer',
    mount(root, { files = [] } = {}) {
      root = root.appendChild(document.createElement('div'));
      root.innerHTML = `
        <section class="ps-app">
          <header class="ps-intro">
            <div class="ps-kicker">TELEGRAM PROFILE TOOL</div>
            <h2>Photo Slicer</h2>
            <p>Turn one image into a perfectly aligned Telegram profile grid. Preview the result, then download the tiles in the correct posting order.</p>
          </header>

          <div class="ps-upload" data-upload></div>

          <section class="ps-panel">
            <div class="ps-panel-head"><div><span class="ps-step">01</span><strong>Grid settings</strong></div><span class="ps-live">LIVE PREVIEW</span></div>
            <div class="ps-settings-grid">
              <label class="ps-field"><span>Columns</span><select data-cols><option>2</option><option selected>3</option><option>4</option><option>5</option></select></label>
              <label class="ps-field"><span>Rows</span><select data-rows><option>1</option><option>2</option><option selected>3</option><option>4</option><option>5</option><option>6</option></select></label>
              <label class="ps-field ps-wide"><span>Image fitting</span><select data-fit><option value="crop" selected>Crop to square tiles (recommended)</option><option value="contain">Keep the full image (may create non-square tiles)</option></select></label>
              <label class="ps-field ps-wide"><span>Tile border</span><select data-border-mode><option value="none" selected>No border</option><option value="custom">Add a border to each tile</option></select></label>
              <div class="ps-border-options ps-wide" data-border-options hidden>
                <label class="ps-field"><span>Thickness <b data-border-value>3 px</b></span><input data-border type="range" min="1" max="20" value="3"></label>
                <label class="ps-field"><span>Border color</span><input data-border-color type="color" value="#111111"></label>
              </div>
            </div>
            <p class="ps-note">Telegram adds its own spacing between profile posts. “No border” keeps that spacing separate from your image.</p>
          </section>

          <section class="ps-panel">
            <div class="ps-panel-head"><div><span class="ps-step">02</span><strong>Telegram profile preview</strong></div><span class="ps-muted">SIMULATED VIEW</span></div>
            <div class="ps-profile-shell">
              <div class="ps-profile-bar"><span></span><span></span><span></span></div>
              <div class="ps-profile-grid" data-profile-preview><div class="ps-placeholder">Upload an image to see the profile grid.</div></div>
            </div>
            <p class="ps-note">The newest post appears first in Telegram. The numbered tiles show the order to publish: start at 1 and finish at the highest number.</p>
          </section>

          <section class="ps-panel">
            <div class="ps-panel-head"><div><span class="ps-step">03</span><strong>Image crop & tile layout</strong></div><span class="ps-muted">SOURCE VIEW</span></div>
            <div class="ps-source-preview" data-source-preview><div class="ps-placeholder">Your image and crop area will appear here.</div></div>
            <div class="ps-meta" data-summary></div>
          </section>

          <div class="ps-status" data-status role="status" aria-live="polite">Choose an image to get started.</div>
          <section class="ps-download-panel">
            <div><strong>Ready to publish?</strong><p data-download-summary>Upload an image to generate your tiles.</p></div>
            <div class="ps-download-actions">
              <button class="btn primary" data-zip disabled>Download ZIP</button>
              <button class="btn" data-pieces disabled>Download tiles</button>
            </div>
          </section>
          <div class="ps-file-list" data-files-list></div>
        </section>`;

      const q = selector => root.querySelector(selector);
      let file = null, image = null, tiles = [], sourceUrl = null, buildToken = 0;
      const status = (message, kind = '') => {
        q('[data-status]').textContent = message;
        q('[data-status]').className = 'ps-status' + (kind ? ' ' + kind : '');
      };
      const clearTiles = () => {
        tiles.forEach(tile => { if (tile.previewUrl) URL.revokeObjectURL(tile.previewUrl); });
        tiles = [];
        q('[data-files-list]').innerHTML = '';
        q('[data-zip]').disabled = q('[data-pieces]').disabled = true;
      };
      const publishNumber = (x, y, cols, rows) => cols * rows - (y * cols + x);

      function cropRect(img, cols, rows, fit) {
        if (fit === 'contain') return { sx: 0, sy: 0, sw: img.naturalWidth, sh: img.naturalHeight };
        const target = cols / rows, source = img.naturalWidth / img.naturalHeight;
        if (source > target) {
          const sw = img.naturalHeight * target;
          return { sx: (img.naturalWidth - sw) / 2, sy: 0, sw, sh: img.naturalHeight };
        }
        const sh = img.naturalWidth / target;
        return { sx: 0, sy: (img.naturalHeight - sh) / 2, sw: img.naturalWidth, sh };
      }

      function renderSourcePreview(cols, rows, crop) {
        const host = q('[data-source-preview]');
        host.innerHTML = '';
        const frame = document.createElement('div');
        frame.className = 'ps-source-frame';
        frame.style.aspectRatio = `${crop.sw} / ${crop.sh}`;
        frame.style.backgroundImage = `url("${sourceUrl}")`;
        frame.style.backgroundSize = `${image.naturalWidth * 100 / crop.sw}% ${image.naturalHeight * 100 / crop.sh}%`;
        frame.style.backgroundPosition = `${crop.sx * 100 / (image.naturalWidth - crop.sw || 1)}% ${crop.sy * 100 / (image.naturalHeight - crop.sh || 1)}%`;
        const overlay = document.createElement('div');
        overlay.className = 'ps-source-lines';
        overlay.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
        overlay.style.gridTemplateRows = `repeat(${rows}, 1fr)`;
        for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
          const cell = document.createElement('span');
          cell.textContent = publishNumber(x, y, cols, rows);
          overlay.append(cell);
        }
        frame.append(overlay);
        host.append(frame);
      }

      async function build() {
        if (!image || !file) return;
        const token = ++buildToken;
        clearTiles();
        const cols = +q('[data-cols]').value, rows = +q('[data-rows]').value;
        const fit = q('[data-fit]').value;
        const borderMode = q('[data-border-mode]').value;
        const borderWidth = borderMode === 'custom' ? +q('[data-border]').value : 0;
        const borderColor = q('[data-border-color]').value;
        const crop = cropRect(image, cols, rows, fit);
        renderSourcePreview(cols, rows, crop);
        q('[data-border-options]').hidden = borderMode !== 'custom';
        q('[data-border-value]').textContent = `${borderWidth} px`;
        q('[data-summary]').textContent = `${cols * rows} tiles · source ${image.naturalWidth} × ${image.naturalHeight}px · tile order is bottom-right to top-left`;
        q('[data-download-summary]').textContent = `${cols * rows} image tiles · ${fit === 'crop' ? 'square tile crop' : 'full image preserved'}`;
        status('Generating image tiles…');

        try {
          const profile = q('[data-profile-preview]');
          profile.innerHTML = '';
          profile.style.gridTemplateColumns = `repeat(${cols}, minmax(0, 1fr))`;
          const tileW = crop.sw / cols, tileH = crop.sh / rows;
          for (let y = 0; y < rows; y++) {
            for (let x = 0; x < cols; x++) {
              if (token !== buildToken) return;
              const sx = crop.sx + x * tileW, sy = crop.sy + y * tileH;
              const canvas = document.createElement('canvas');
              canvas.width = Math.max(1, Math.round(tileW));
              canvas.height = Math.max(1, Math.round(tileH));
              const ctx = canvas.getContext('2d');
              ctx.drawImage(image, sx, sy, tileW, tileH, 0, 0, canvas.width, canvas.height);
              if (borderWidth > 0) {
                ctx.strokeStyle = borderColor;
                ctx.lineWidth = Math.min(borderWidth, canvas.width, canvas.height);
                ctx.strokeRect(borderWidth / 2, borderWidth / 2, canvas.width - borderWidth, canvas.height - borderWidth);
              }
              const blob = await toBlob(canvas);
              if (token !== buildToken) return;
              const number = publishNumber(x, y, cols, rows);
              const tile = { x, y, number, blob, name: `${baseName(file.name)}-${String(number).padStart(2, '0')}.jpg` };
              tiles.push(tile);
              const cell = document.createElement('div');
              cell.className = 'ps-profile-tile';
              const thumb = document.createElement('img');
              tile.previewUrl = URL.createObjectURL(blob);
              thumb.src = tile.previewUrl;
              thumb.alt = `Tile ${number}`;
              const tag = document.createElement('span');
              tag.textContent = number;
              tag.className = 'ps-tile-number';
              cell.append(thumb, tag);
              profile.append(cell);
            }
          }
          if (token !== buildToken) { clearTiles(); return; }
          tiles.sort((a, b) => a.number - b.number);
          q('[data-files-list]').innerHTML = tiles.map(tile =>
            `<div class="ps-file-row"><span class="ps-file-number">${tile.number}</span><span>${esc(tile.name)}</span><small>${fmtSize(tile.blob.size)}</small></div>`
          ).join('');
          q('[data-zip]').disabled = q('[data-pieces]').disabled = false;
          status('Your grid is ready. Publish tiles in numbered order.', 'success');
        } catch (error) {
          if (token === buildToken) {
            clearTiles();
            status(error.message || 'Something went wrong while generating tiles.', 'error');
          }
        }
      }

      async function chooseImage(next) {
        if (!next || !next.type || !next.type.startsWith('image/')) return status('Please choose an image file.', 'error');
        buildToken++;
        clearTiles();
        file = next;
        image = null;
        if (sourceUrl) URL.revokeObjectURL(sourceUrl);
        sourceUrl = URL.createObjectURL(next);
        try {
          image = await readImage(next);
          if (!image.naturalWidth || !image.naturalHeight) throw new Error('Invalid image dimensions.');
          status('Image loaded. Adjust your grid settings.');
          await build();
        } catch (error) { status(error.message, 'error'); }
      }

      q('[data-upload]').replaceWith(dropzone({
        label: 'Choose image · JPG, PNG or WebP',
        accept: 'image/jpeg,image/png,image/webp,image/gif',
        onFiles: list => chooseImage(list[0])
      }));

      ['[data-cols]', '[data-rows]', '[data-fit]', '[data-border-mode]', '[data-border]', '[data-border-color]'].forEach(selector => {
        q(selector).addEventListener('input', build);
        q(selector).addEventListener('change', build);
      });

      q('[data-zip]').addEventListener('click', async () => {
        if (!tiles.length || !window.JSZip) return status('ZIP support is unavailable. Please reload and try again.', 'error');
        const button = q('[data-zip]');
        button.disabled = true;
        try {
          const zip = new JSZip();
          tiles.forEach(tile => zip.file(tile.name, tile.blob));
          const blob = await zip.generateAsync({ type: 'blob' });
          download(blob, `${baseName(file.name)}-telegram-grid.zip`);
          status(`ZIP created with ${tiles.length} tiles. Publish from 1 upward.`, 'success');
        } catch (error) { status(error.message || 'Could not create ZIP.', 'error'); }
        finally { button.disabled = false; }
      });

      q('[data-pieces]').addEventListener('click', () => {
        tiles.forEach(tile => download(tile.blob, tile.name));
        status(`Started downloading ${tiles.length} tiles in posting order.`, 'success');
      });

      const firstImage = files.find(item => item && item.type && item.type.startsWith('image/'));
      if (firstImage) chooseImage(firstImage);
      return () => {
        buildToken++;
        clearTiles();
        if (sourceUrl) URL.revokeObjectURL(sourceUrl);
      };
    }
  });
})();