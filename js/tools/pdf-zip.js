(() => {
  'use strict';
  const { esc, fmtSize, readBuffer, download, dropzone } = FileLab.utils;
  const make = (root, accept, multiple, label, onFiles) => {
    root = root.appendChild(document.createElement('div'));
    root.innerHTML = `<div class="tl"><div data-slot></div><div class="tl-list" data-list></div><p class="tl-msg" role="status"></p><div class="tl-actions"><button class="btn primary" data-run disabled>Process</button></div></div>`;
    const q = s => root.querySelector(s);
    q('[data-slot]').replaceWith(dropzone({ accept, multiple, label, onFiles }));
    const say = (m,k='') => { q('.tl-msg').textContent=m; q('.tl-msg').className='tl-msg '+k; };
    const setFiles = files => {
      q('[data-list]').innerHTML = files.map(f=>`<div class="tl-item"><div class="tl-grow"><b>${esc(f.name)}</b><div class="muted">${fmtSize(f.size)}</div></div></div>`).join('');
      q('[data-run]').disabled = !files.length;
    };
    return { root, q, say, setFiles };
  };
  const requirePdf = () => {
    if (!window.PDFLib) throw new Error('PDF engine could not load. Check your connection and reload FileLab.');
    return window.PDFLib;
  };
  const savePdf = (bytes, name) => download(new Blob([bytes], {type:'application/pdf'}), name);

  FileLab.register({
    id:'pdf-merger',
    mount(root) {
      let files=[];
      const c=make(root,'.pdf,application/pdf',true,'Choose two or more PDF files',f=>{files=f; c.setFiles(files); c.say(files.length<2?'Select at least two PDFs to merge.':'Ready to merge.'); c.q('[data-run]').disabled=files.length<2;});
      c.q('[data-run]').textContent='Merge PDFs';
      c.q('[data-run]').addEventListener('click',async()=>{try{c.q('[data-run]').disabled=true;c.say('Merging PDFs…');const {PDFDocument}=requirePdf();const out=await PDFDocument.create();for(const f of files){const src=await PDFDocument.load(await readBuffer(f));const pages=await out.copyPages(src,src.getPageIndices());pages.forEach(p=>out.addPage(p));}savePdf(await out.save(),'filelab-merged.pdf');c.say('Merged PDF is ready.','ok');}catch(e){c.say(e.message||'Could not merge these PDFs.','err');}finally{c.q('[data-run]').disabled=files.length<2;}});
    }
  });

  FileLab.register({
    id:'pdf-splitter',
    mount(root) {
      let file=null;
      const c=make(root,'.pdf,application/pdf',false,'Choose a PDF file',f=>{file=f[0];c.setFiles([file]);c.say('Enter page numbers or ranges below.');});
      c.q('.tl').insertAdjacentHTML('beforeend',`<label>Pages to extract <input data-pages type="text" value="1-3" placeholder="Example: 1-3, 5, 8-10"></label><p class="muted">Creates one PDF containing the selected pages, in the order entered.</p>`);
      c.q('[data-run]').textContent='Extract pages';
      c.q('[data-run]').addEventListener('click',async()=>{try{if(!file)return;c.q('[data-run]').disabled=true;const {PDFDocument}=requirePdf();const src=await PDFDocument.load(await readBuffer(file));const total=src.getPageCount();const raw=c.q('[data-pages]').value.split(',').map(s=>s.trim()).filter(Boolean);const nums=[];for(const part of raw){const m=part.match(/^(\d+)(?:\s*-\s*(\d+))?$/);if(!m)throw new Error('Use page numbers like 1, 3-5, 8.');const a=+m[1],b=+(m[2]||m[1]);if(a<1||b<a||b>total)throw new Error(`Page range must be between 1 and ${total}.`);for(let n=a;n<=b;n++)nums.push(n-1);}if(!nums.length)throw new Error('Enter at least one page.');const out=await PDFDocument.create();const pages=await out.copyPages(src,nums);pages.forEach(p=>out.addPage(p));savePdf(await out.save(),'filelab-extracted.pdf');c.say('Selected pages are ready.','ok');}catch(e){c.say(e.message||'Could not extract pages.','err');}finally{c.q('[data-run]').disabled=!file;}});
    }
  });

  FileLab.register({
    id:'pdf-organizer',
    mount(root) {
      let file=null;
      const c=make(root,'.pdf,application/pdf',false,'Choose a PDF file',f=>{file=f[0];c.setFiles([file]);c.say('Enter the new page order below.');});
      c.q('.tl').insertAdjacentHTML('beforeend',`<label>New page order <input data-order type="text" value="" placeholder="Blank = keep all pages; example: 3, 1, 2"></label><p class="muted">List every page number in the desired order. Repeating a number duplicates that page.</p>`);
      c.q('[data-run]').textContent='Reorder pages';
      c.q('[data-run]').addEventListener('click',async()=>{try{if(!file)return;c.q('[data-run]').disabled=true;const {PDFDocument}=requirePdf();const src=await PDFDocument.load(await readBuffer(file));const total=src.getPageCount();const orderText=c.q('[data-order]').value.trim();const nums=orderText?orderText.split(',').map(s=>s.trim()).filter(Boolean).map(Number):Array.from({length:total},(_,i)=>i+1);if(!nums.length||nums.some(n=>!Number.isInteger(n)||n<1||n>total))throw new Error(`Enter page numbers from 1 to ${total}.`);const out=await PDFDocument.create();const pages=await out.copyPages(src,nums.map(n=>n-1));pages.forEach(p=>out.addPage(p));savePdf(await out.save(),'filelab-reordered.pdf');c.say('Reordered PDF is ready.','ok');}catch(e){c.say(e.message||'Could not reorder this PDF.','err');}finally{c.q('[data-run]').disabled=!file;}});
    }
  });

  FileLab.register({
    id:'pdf-rotator',
    mount(root) {
      let file=null;
      const c=make(root,'.pdf,application/pdf',false,'Choose a PDF file',f=>{file=f[0];c.setFiles([file]);c.say('Choose a rotation angle.');});
      c.q('.tl').insertAdjacentHTML('beforeend',`<label>Rotate all pages <select data-deg><option value="90">90° clockwise</option><option value="180">180°</option><option value="270">270° clockwise</option></select></label>`);
      c.q('[data-run]').textContent='Rotate PDF';
      c.q('[data-run]').addEventListener('click',async()=>{try{if(!file)return;c.q('[data-run]').disabled=true;const {PDFDocument,degrees}=requirePdf();const doc=await PDFDocument.load(await readBuffer(file));const amount=+c.q('[data-deg]').value;doc.getPages().forEach(p=>p.setRotation(degrees((p.getRotation().angle+amount)%360)));savePdf(await doc.save(),'filelab-rotated.pdf');c.say('Rotated PDF is ready.','ok');}catch(e){c.say(e.message||'Could not rotate this PDF.','err');}finally{c.q('[data-run]').disabled=!file;}});
    }
  });

  FileLab.register({
    id:'zip-creator',
    mount(root) {
      let files=[];
      const c=make(root,'',true,'Choose files to add to a ZIP archive',f=>{files=f;c.setFiles(files);c.say('Ready to create your ZIP archive.');});
      c.q('[data-run]').textContent='Create ZIP';
      c.q('[data-run]').addEventListener('click',async()=>{try{if(!window.JSZip)throw new Error('ZIP engine could not load. Check your connection and reload FileLab.');c.q('[data-run]').disabled=true;c.say('Creating ZIP…');const zip=new JSZip();files.forEach((f,i)=>zip.file(`${String(i+1).padStart(3,'0')}-${f.name}`,f));const blob=await zip.generateAsync({type:'blob',compression:'DEFLATE',compressionOptions:{level:6}});download(blob,'filelab-archive.zip');c.say(`ZIP ready · ${fmtSize(blob.size)}.`,'ok');}catch(e){c.say(e.message||'Could not create ZIP.','err');}finally{c.q('[data-run]').disabled=!files.length;}});
    }
  });
})();