(() => {
  'use strict';
  const { esc, fmtSize, download, dropzone } = FileLab.utils;
  const TYPES = {
    jpeg: { mime: 'image/jpeg', ext: 'jpg' },
    png: { mime: 'image/png', ext: 'png' },
    webp: { mime: 'image/webp', ext: 'webp' }
  };
  const loadImage = file => new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not read this image.')); };
    img.src = url;
  });
  const canvasBlob = (canvas, type, quality) => new Promise((resolve, reject) =>
    canvas.toBlob(b => b ? resolve(b) : reject(new Error('Could not create the output image.')), type, quality)
  );
  const shell = (root, title, accept, onFile) => {
    root = root.appendChild(document.createElement('div'));
    root.innerHTML = `<div class="tl"><div data-slot></div><div class="tl-preview"></div><p class="tl-msg" role="status"></p><div class="tl-actions"><button class="btn primary" data-run disabled>${title}</button></div></div>`;
    const q = s => root.querySelector(s);
    q('[data-slot]').replaceWith(dropzone({ label: 'Choose an image', accept, onFiles: files => onFile(files[0]) }));
    return { root, q, say: (m, type='') => { q('.tl-msg').textContent=m; q('.tl-msg').className='tl-msg '+type; } };
  };
  const preview = (q, file, img) => {
    const url = URL.createObjectURL(file);
    q('.tl-preview').innerHTML = `<div class="tl-item"><img class="thumb" src="${url}" alt="Image preview"><div class="tl-grow"><b>${esc(file.name)}</b><div class="muted">${img.naturalWidth} × ${img.naturalHeight} · ${fmtSize(file.size)}</div></div></div>`;
    const el = q('.tl-preview img');
    if (el) el.addEventListener('load', () => URL.revokeObjectURL(url), { once: true });
  };
  const output = async (ctx, file, canvas, format, quality, suffix='') => {
    const spec = TYPES[format], blob = await canvasBlob(canvas, spec.mime, quality);
    const base = file.name.replace(/\.[^.]+$/, '') || 'image';
    download(blob, `${base}${suffix}.${spec.ext}`);
    ctx.say(`Done. Output: ${fmtSize(blob.size)}.`, 'ok');
  };

  FileLab.register({
    id: 'image-compressor',
    mount(root) {
      let file=null, img=null;
      const ctx=shell(root,'Compress image','image/png,image/jpeg,image/webp',async f=>{
        file=f; try { img=await loadImage(f); preview(ctx.q,f,img); ctx.q('[data-run]').disabled=false; ctx.say('Choose format and quality, then compress.'); } catch(e){ctx.say(e.message,'err');}
      });
      ctx.q('.tl').insertAdjacentHTML('beforeend',`<div class="tl-row"><label>Format <select data-format><option value="jpeg">JPG</option><option value="webp">WEBP</option><option value="png">PNG</option></select></label><label>Quality <input data-quality type="range" min=".2" max="1" step=".05" value=".8"><span data-qv>80%</span></label></div>`);
      ctx.q('[data-quality]').addEventListener('input',e=>ctx.q('[data-qv]').textContent=Math.round(+e.target.value*100)+'%');
      ctx.q('[data-run]').addEventListener('click',async()=>{if(!file||!img)return;ctx.q('[data-run]').disabled=true;try{const c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;c.getContext('2d').drawImage(img,0,0);await output(ctx,file,c,ctx.q('[data-format]').value,+ctx.q('[data-quality]').value,'-compressed');}catch(e){ctx.say(e.message,'err');}finally{ctx.q('[data-run]').disabled=false;}});
    }
  });

  FileLab.register({
    id: 'image-resizer',
    mount(root) {
      let file=null,img=null,ratio=1;
      const ctx=shell(root,'Resize & download','image/png,image/jpeg,image/webp',async f=>{file=f;try{img=await loadImage(f);ratio=img.naturalWidth/img.naturalHeight;ctx.q('[data-w]').value=img.naturalWidth;ctx.q('[data-h]').value=img.naturalHeight;preview(ctx.q,f,img);ctx.q('[data-run]').disabled=false;}catch(e){ctx.say(e.message,'err');}});
      ctx.q('.tl').insertAdjacentHTML('beforeend',`<div class="tl-row"><label>Width <input data-w type="number" min="1" max="12000" value="800"></label><label>Height <input data-h type="number" min="1" max="12000" value="600"></label><label><input data-lock type="checkbox" checked> Keep ratio</label><label>Format <select data-format><option value="png">PNG</option><option value="jpeg">JPG</option><option value="webp">WEBP</option></select></label></div>`);
      ctx.q('[data-w]').addEventListener('input',()=>{if(img&&ctx.q('[data-lock]').checked)ctx.q('[data-h]').value=Math.max(1,Math.round(+ctx.q('[data-w]').value/ratio));});
      ctx.q('[data-h]').addEventListener('input',()=>{if(img&&ctx.q('[data-lock]').checked)ctx.q('[data-w]').value=Math.max(1,Math.round(+ctx.q('[data-h]').value*ratio));});
      ctx.q('[data-run]').addEventListener('click',async()=>{const w=+ctx.q('[data-w]').value,h=+ctx.q('[data-h]').value;if(!file||!img||!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w>12000||h>12000)return ctx.say('Enter valid dimensions between 1 and 12000 pixels.','err');ctx.q('[data-run]').disabled=true;try{const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(img,0,0,w,h);await output(ctx,file,c,ctx.q('[data-format]').value,.92,'-resized');}catch(e){ctx.say(e.message,'err');}finally{ctx.q('[data-run]').disabled=false;}});
    }
  });

  FileLab.register({
    id: 'image-cropper',
    mount(root) {
      let file=null,img=null;
      const ctx=shell(root,'Crop & download','image/png,image/jpeg,image/webp',async f=>{file=f;try{img=await loadImage(f);preview(ctx.q,f,img);['x','y'].forEach(k=>ctx.q('[data-'+k+']').value=0);ctx.q('[data-cw]').value=img.naturalWidth;ctx.q('[data-ch]').value=img.naturalHeight;ctx.q('[data-run]').disabled=false;}catch(e){ctx.say(e.message,'err');}});
      ctx.q('.tl').insertAdjacentHTML('beforeend',`<div class="tl-row"><label>X <input data-x type="number" min="0" value="0"></label><label>Y <input data-y type="number" min="0" value="0"></label><label>Width <input data-cw type="number" min="1" value="1"></label><label>Height <input data-ch type="number" min="1" value="1"></label><label>Format <select data-format><option value="png">PNG</option><option value="jpeg">JPG</option><option value="webp">WEBP</option></select></label></div><p class="muted">Crop values are measured in source-image pixels.</p>`);
      ctx.q('[data-run]').addEventListener('click',async()=>{const x=+ctx.q('[data-x]').value,y=+ctx.q('[data-y]').value,w=+ctx.q('[data-cw]').value,h=+ctx.q('[data-ch]').value;if(!img||![x,y,w,h].every(Number.isInteger)||x<0||y<0||w<1||h<1||x+w>img.naturalWidth||y+h>img.naturalHeight)return ctx.say('Crop area must fit inside the original image.','err');ctx.q('[data-run]').disabled=true;try{const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(img,x,y,w,h,0,0,w,h);await output(ctx,file,c,ctx.q('[data-format]').value,.92,'-cropped');}catch(e){ctx.say(e.message,'err');}finally{ctx.q('[data-run]').disabled=false;}});
    }
  });
})();