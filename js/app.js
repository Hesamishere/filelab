(() => {
  'use strict';

  /* ---------- Data ---------- */
  const P = {
    logo: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/>',
    home: '<path d="M3 11 12 3l9 8v10h-6v-6H9v6H3z"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>',
    pdf: '<path d="M6 3h8l5 5v13H6z"/><path d="M14 3v5h5M9 14h6M9 17h4"/>',
    file: '<path d="M4 6a2 2 0 0 1 2-2h4l2 3h6a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/>',
    upload: '<path d="M12 16V4M7 9l5-5 5 5M4 16v4h16v-4"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-5-5"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5"/>',
    moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>',
    chevron: '<path d="m15 6-6 6 6 6"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    swap: '<path d="M7 7h12l-3-3M17 17H5l3 3"/>',
    compress: '<path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7"/>',
    resize: '<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>',
    crop: '<path d="M6 2v14a2 2 0 0 0 2 2h14M2 6h14a2 2 0 0 1 2 2v14"/>',
    merge: '<path d="M12 3 3 8l9 5 9-5-9-5zM3 13l9 5 9-5"/>',
    split: '<path d="M12 3v18M5 8l-3 4 3 4M19 8l3 4-3 4"/>',
    organize: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
    rotate: '<path d="M21 12a9 9 0 1 1-3-6.7M21 4v5h-5"/>',
    inspect: '<circle cx="11" cy="11" r="7"/><path d="m21 21-5-5M11 8v3l2 1"/>',
    code: '<path d="m8 7-5 5 5 5M16 7l5 5-5 5"/>',
    zip: '<path d="M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10"/>',
    hash: '<path d="M5 9h14M5 15h14M10 4 8 20M16 4l-2 16"/>'
  };
  const icon = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || ''}</svg>`;

  const CATS = { all: 'All', image: 'Image', pdf: 'PDF', file: 'File' };
  const TOOLS = [
    { id: 'image-converter', name: 'Image Converter', cat: 'image', icon: 'swap', desc: 'Convert images between PNG, JPG and WebP.' },
    { id: 'image-compressor', name: 'Image Compressor', cat: 'image', icon: 'compress', desc: 'Reduce image file size with adjustable quality.' },
    { id: 'image-resizer', name: 'Image Resizer', cat: 'image', icon: 'resize', desc: 'Change image dimensions by pixels or percentage.' },
    { id: 'image-cropper', name: 'Image Cropper', cat: 'image', icon: 'crop', desc: 'Trim an image to the area you choose.' },
    { id: 'photo-slicer', name: 'Photo Slicer for Telegram Stories', cat: 'image', icon: 'split', desc: 'Split one large photo into numbered tiles for a seamless Telegram profile grid.' },
    { id: 'pdf-merger', name: 'PDF Merger', cat: 'pdf', icon: 'merge', desc: 'Combine several PDFs into one document.' },
    { id: 'pdf-splitter', name: 'PDF Splitter', cat: 'pdf', icon: 'split', desc: 'Split a PDF by page range into separate files.' },
    { id: 'pdf-organizer', name: 'PDF Organizer', cat: 'pdf', icon: 'organize', desc: 'Reorder, remove or extract pages in a PDF.' },
    { id: 'pdf-rotator', name: 'PDF Rotator', cat: 'pdf', icon: 'rotate', desc: 'Rotate single pages or a whole PDF.' },
    { id: 'file-inspector', name: 'File Inspector', cat: 'file', icon: 'inspect', desc: 'View a file’s type, size and metadata.' },
    { id: 'zip-creator', name: 'ZIP Creator', cat: 'file', icon: 'zip', desc: 'Bundle multiple files into one ZIP archive.' },
    { id: 'hash-generator', name: 'Hash Generator', cat: 'file', icon: 'hash', desc: 'Generate a SHA-256 hash for text or files.' }
  ];

  /* ---------- Helpers ---------- */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const store = {
    get(k, d) { try { const v = localStorage.getItem('filelab.' + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem('filelab.' + k, JSON.stringify(v)); } catch { /* storage unavailable */ } }
  };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtSize = b => {
    if (b < 1024) return b + ' B';
    const u = ['KB', 'MB', 'GB', 'TB']; let i = -1;
    do { b /= 1024; i++; } while (b >= 1024 && i < u.length - 1);
    return b.toFixed(b >= 10 ? 0 : 1) + ' ' + u[i];
  };
  const fileType = f => f.type || (f.name.includes('.') ? f.name.split('.').pop().toUpperCase() + ' file' : 'Unknown type');
  const toolById = id => TOOLS.find(t => t.id === id);

  /* ---------- State ---------- */
  const state = { cat: 'all', query: '', files: [], recents: store.get('recents', []).filter(toolById) };

  /* ---------- Icons ---------- */
  $$('[data-icon]').forEach(el => { el.innerHTML = icon(el.dataset.icon); });

  /* ---------- Theme ---------- */
  function applyTheme(t) {
    document.documentElement.dataset.theme = t;
    const b = $('#themeBtn');
    b.innerHTML = icon(t === 'dark' ? 'sun' : 'moon');
    b.setAttribute('aria-label', t === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
  }
  applyTheme(document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');
  $('#themeBtn').addEventListener('click', () => {
    const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    applyTheme(t);
    try { localStorage.setItem('filelab.theme', t); } catch { /* ignore */ }
  });

  /* ---------- Sidebar ---------- */
  const app = $('#app');
  const setCollapsed = c => {
    app.classList.toggle('collapsed', c);
    $('#collapseBtn').setAttribute('aria-expanded', String(!c));
    store.set('sidebar', c);
  };
  setCollapsed(store.get('sidebar', false));
  $('#collapseBtn').addEventListener('click', () => setCollapsed(!app.classList.contains('collapsed')));
  const setMenu = o => app.classList.toggle('menu-open', o);
  $('#menuBtn').addEventListener('click', () => setMenu(true));
  $('#scrim').addEventListener('click', () => setMenu(false));
  const go = sel => $(sel).scrollIntoView({ behavior: 'smooth' });
  const setNavActive = key => $$('.nav-item').forEach(n => n.classList.toggle('active', n.dataset.nav === key));
  $('#nav').addEventListener('click', e => {
    const b = e.target.closest('.nav-item'); if (!b) return;
    const k = b.dataset.nav;
    if (k.startsWith('#')) go(k); else { setCategory(k); go('#tools'); }
    setNavActive(k); setMenu(false);
  });

  /* ---------- Tools grid ---------- */
  const isReady = id => !!(window.FileLab && window.FileLab.tools[id]);
  function toolCard(t, compact) {
    return `<button class="card glass" data-tool="${t.id}">
      <span class="tool-icon">${icon(t.icon)}</span>
      ${compact ? `<h3>${t.name}</h3>` : `<h3>${t.name}</h3><p>${t.desc}</p><span class="meta"><span>${CATS[t.cat]} tools</span>${isReady(t.id) ? '<span class="badge ready">Ready</span>' : '<span class="badge">Coming soon</span>'}</span>`}
    </button>`;
  }
  function renderChips() {
    $('#chips').innerHTML = Object.entries(CATS).map(([k, v]) => {
      const n = k === 'all' ? TOOLS.length : TOOLS.filter(t => t.cat === k).length;
      return `<button class="chip" data-cat="${k}" aria-pressed="${state.cat === k}">${v} (${n})</button>`;
    }).join('');
  }
  function renderTools() {
    const q = state.query.trim().toLowerCase();
    const list = TOOLS.filter(t => (state.cat === 'all' || t.cat === state.cat) && (!q || t.name.toLowerCase().includes(q)));
    $('#grid').innerHTML = list.map(t => toolCard(t)).join('');
    $('#count').textContent = `${list.length} of ${TOOLS.length} tools shown`;
    $('#noResults').hidden = list.length > 0;
    $('#noQuery').textContent = state.query;
    renderChips();
  }
  function setCategory(c) { state.cat = c; setNavActive(c); renderTools(); }
  $('#chips').addEventListener('click', e => { const b = e.target.closest('.chip'); if (b) setCategory(b.dataset.cat); });
  $('#search').addEventListener('input', e => { state.query = e.target.value; renderTools(); });
  $('#resetBtn').addEventListener('click', () => { state.query = ''; $('#search').value = ''; setCategory('all'); });
  document.addEventListener('keydown', e => {
    if (e.key === '/' && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); $('#search').focus(); }
  });
  $('#browseBtn').addEventListener('click', () => go('#tools'));

  /* ---------- Recents ---------- */
  function renderRecents() {
    $('#recentList').innerHTML = state.recents.length
      ? state.recents.map(id => toolCard(toolById(id), true)).join('')
      : '<p class="muted">Tools you open will appear here.</p>';
    $('#clearRecent').hidden = !state.recents.length;
  }
  $('#clearRecent').addEventListener('click', () => { state.recents = []; store.set('recents', []); renderRecents(); });

  /* ---------- Tool dialog ---------- */
  const dlg = $('#toolDialog');
  let destroyTool = null;
  const cleanupTool = () => { if (destroyTool) { destroyTool(); destroyTool = null; } $('#dlgBody').innerHTML = ''; };
  function openTool(id) {
    const t = toolById(id); if (!t) return;
    state.recents = [id, ...state.recents.filter(r => r !== id)].slice(0, 6);
    store.set('recents', state.recents); renderRecents();
    $('#dlgIcon').innerHTML = icon(t.icon);
    $('#dlgTitle').textContent = t.name;
    $('#dlgDesc').textContent = t.desc;
    const mod = isReady(id) ? window.FileLab.tools[id] : null;
    cleanupTool();
    dlg.classList.toggle('wide', !!mod);
    $('#dlgSoonBox').hidden = !!mod; $('#dlgBody').hidden = !mod; $('#dlgPick').hidden = !!mod;
    if (mod) {
      try { destroyTool = mod.mount($('#dlgBody'), { files: state.files.slice() }) || null; }
      catch (err) { $('#dlgBody').textContent = 'This tool failed to load. Reload the page and try again.'; }
    } else updateDialogFile();
    typeof dlg.showModal === 'function' ? dlg.showModal() : dlg.setAttribute('open', '');
  }
  function updateDialogFile() {
    const n = state.files.length;
    $('#dlgFile').textContent = n
      ? `${n} file${n > 1 ? 's' : ''} selected. They will be available to this tool once it launches.`
      : 'No files selected yet.';
  }
  const toolClick = e => { const c = e.target.closest('[data-tool]'); if (c) openTool(c.dataset.tool); };
  $('#grid').addEventListener('click', toolClick);
  $('#recentList').addEventListener('click', toolClick);
  $('#dlgClose').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', e => { if (e.target === dlg && !dlg.classList.contains('wide')) dlg.close(); });
  dlg.addEventListener('close', () => { if (!dlg.open) cleanupTool(); }); // the close event is queued; skip it if the dialog was already reopened
  $('#dlgPick').addEventListener('click', () => { dlg.close(); $('#fileInput').click(); });

  /* ---------- Files ---------- */
  const drop = $('#drop'), input = $('#fileInput');
  function renderFiles() {
    const n = state.files.length;
    $('#files').hidden = !n;
    $('#filesTitle').textContent = `${n} file${n === 1 ? '' : 's'} selected`;
    $('#fileList').innerHTML = state.files.map((f, i) => `<li class="glass">
      <span class="tool-icon">${icon(f.type.startsWith('image/') ? 'image' : f.type === 'application/pdf' ? 'pdf' : 'file')}</span>
      <span class="fname"><b title="${esc(f.name)}">${esc(f.name)}</b><span>${esc(fileType(f))} · ${fmtSize(f.size)}</span></span>
      <button class="icon-btn" data-remove="${i}" aria-label="Remove ${esc(f.name)}">${icon('close')}</button></li>`).join('');
    updateDialogFile();
  }
  function addFiles(list) {
    const incoming = [...list].filter(f => f.name);
    if (!incoming.length) return;
    state.files.push(...incoming);
    renderFiles(); go('#upload');
  }
  drop.addEventListener('click', () => input.click());
  drop.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } });
  input.addEventListener('change', () => { addFiles(input.files); input.value = ''; });
  ['dragenter', 'dragover'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('over'); }));
  drop.addEventListener('drop', e => addFiles(e.dataTransfer.files));
  // Stop the browser from navigating away when a file is dropped outside the zone.
  ['dragover', 'drop'].forEach(ev => window.addEventListener(ev, e => e.preventDefault()));
  $('#fileList').addEventListener('click', e => {
    const b = e.target.closest('[data-remove]'); if (!b) return;
    state.files.splice(+b.dataset.remove, 1); renderFiles();
  });
  $('#clearFiles').addEventListener('click', () => { state.files = []; renderFiles(); });
  $('#heroPick').addEventListener('click', () => input.click());

  /* ---------- Telegram Mini App ---------- */
  function initTelegramMiniApp() {
    const tg = window.Telegram && window.Telegram.WebApp;
    if (!tg) return;

    document.documentElement.classList.add('telegram-mini-app');

    const applyTelegramTheme = () => {
      const p = tg.themeParams || {};
      const style = document.documentElement.style;
      const setColor = (name, value) => {
        if (typeof value === 'string' && window.CSS && CSS.supports('color', value)) {
          style.setProperty(name, value);
        }
      };
      setColor('--bg', p.bg_color);
      setColor('--text', p.text_color);
      setColor('--muted', p.hint_color);
      setColor('--a', p.button_color || p.link_color);
      setColor('--b', p.link_color || p.button_color);
      setColor('--glass', p.secondary_bg_color);
      if (p.text_color && window.CSS && CSS.supports('color', `color-mix(in srgb, ${p.text_color} 16%, transparent)`)) {
        style.setProperty('--glass-b', `color-mix(in srgb, ${p.text_color} 16%, transparent)`);
        style.setProperty('--hover', `color-mix(in srgb, ${p.text_color} 9%, transparent)`);
      }
      try {
        if (p.bg_color && typeof tg.setBackgroundColor === 'function') tg.setBackgroundColor(p.bg_color);
        if ((p.header_bg_color || p.bg_color) && typeof tg.setHeaderColor === 'function') {
          tg.setHeaderColor(p.header_bg_color || p.bg_color);
        }
      } catch { /* Older Telegram clients may not support these methods. */ }
    };

    const syncViewport = () => {
      const height = Number(tg.viewportStableHeight || tg.viewportHeight);
      if (Number.isFinite(height) && height > 0) {
        document.documentElement.style.setProperty('--tg-viewport-stable-height', `${height}px`);
      }
    };

    applyTelegramTheme();
    syncViewport();
    if (typeof tg.onEvent === 'function') {
      tg.onEvent('themeChanged', applyTelegramTheme);
      tg.onEvent('viewportChanged', syncViewport);
    }

    // initDataUnsafe is used only for a non-sensitive greeting, never for authentication.
    const firstName = tg.initDataUnsafe && tg.initDataUnsafe.user && tg.initDataUnsafe.user.first_name;
    const greeting = $('#telegramGreeting');
    if (greeting && typeof firstName === 'string' && firstName.trim()) {
      greeting.textContent = `Welcome, ${firstName.trim()}`;
      greeting.hidden = false;
    }

    try { if (typeof tg.expand === 'function') tg.expand(); } catch { /* Ignore unsupported clients. */ }
    try { if (typeof tg.ready === 'function') tg.ready(); } catch { /* Ignore unsupported clients. */ }
  }

  /* ---------- Init ---------- */
  renderTools(); renderRecents(); renderFiles();
  initTelegramMiniApp();
})();
