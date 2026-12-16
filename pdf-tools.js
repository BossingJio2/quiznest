import {makeMask,validMask} from './advanced-engine.js';
const CDN='https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/';
let pdfPromise,ocrPromise;
export function loadPDF(){if(!pdfPromise)pdfPromise=import(CDN+'build/pdf.min.mjs').then(m=>{m.GlobalWorkerOptions.workerSrc=CDN+'build/pdf.worker.min.mjs';return m}).catch(e=>{pdfPromise=null;throw e});return pdfPromise}
export async function openPDF(file){const m=await loadPDF();return m.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false,cMapUrl:CDN+'cmaps/',cMapPacked:true,standardFontDataUrl:CDN+'standard_fonts/'}).promise}
function loadOCR(){if(!ocrPromise)ocrPromise=new Promise((resolve,reject)=>{if(globalThis.Tesseract){resolve(globalThis.Tesseract);return}const script=document.createElement('script');script.src='https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/tesseract.min.js';script.onload=()=>globalThis.Tesseract?resolve(globalThis.Tesseract):reject(Error('OCR library unavailable'));script.onerror=()=>reject(Error('Could not load OCR library'));document.head.append(script)}).catch(e=>{ocrPromise=null;throw e});return ocrPromise}
export function needsOCR(text){return (String(text).match(/[\p{L}\p{N}]/gu)||[]).length<30}
export async function extractPDF(file,onProgress=()=>{},mode='auto',language='eng'){
 const pdf=await openPDF(file);let worker=null,pages=[],currentPage=0;
 try{for(let n=1;n<=pdf.numPages;n++){
  currentPage=n;onProgress('Extracting page '+n+' of '+pdf.numPages+'…');const page=await pdf.getPage(n),content=await page.getTextContent();let text='',lastY=null;
  for(const item of content.items){if(typeof item.str!=='string')continue;const y=item.transform?.[5];if(lastY!==null&&Math.abs(y-lastY)>3&&!text.endsWith('\n'))text+='\n';text+=item.str+(item.hasEOL?'\n':' ');lastY=y}
  let method='text',confidence=null;
  if(mode==='force'||(mode==='auto'&&needsOCR(text))){
   onProgress('OCR page '+n+' of '+pdf.numPages+'…');
   if(!worker){const t=await loadOCR();worker=await t.createWorker(language,1,{logger:m=>{if(m.status==='recognizing text')onProgress('OCR page '+currentPage+' of '+pdf.numPages+' · '+Math.round(m.progress*100)+'%')}})}
   const natural=page.getViewport({scale:1}),viewport=page.getViewport({scale:Math.min(2.5,2400/Math.max(natural.width,natural.height))}),canvas=document.createElement('canvas');canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
   await page.render({canvasContext:canvas.getContext('2d'),viewport}).promise;
   const result=await worker.recognize(canvas);text=result.data.text;confidence=result.data.confidence;method='ocr';canvas.width=canvas.height=0;
  }
  pages.push({page:n,text:text.trim(),method,confidence});page.cleanup();
 }return pages}finally{try{if(worker)await worker.terminate()}finally{await pdf.destroy()}}
}
export async function fingerprint(file){const hash=await crypto.subtle.digest('SHA-256',await file.arrayBuffer());return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')}
function db(){return new Promise((resolve,reject)=>{const r=indexedDB.open('cliniq-pdf-library',1);r.onupgradeneeded=()=>r.result.createObjectStore('pdfs');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
async function transaction(mode,fn){const d=await db();try{return await new Promise((resolve,reject)=>{const tx=d.transaction('pdfs',mode),req=fn(tx.objectStore('pdfs'));tx.oncomplete=()=>resolve(req.result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||Error('PDF storage aborted'))})}finally{d.close()}}
export const putPDF=(id,file)=>transaction('readwrite',s=>s.put(file,id));
export const getPDF=id=>transaction('readonly',s=>s.get(id));
export const deletePDF=id=>transaction('readwrite',s=>s.delete(id));
export function validAnnotation(a){return a&&typeof a.id==='string'&&Number.isInteger(a.page)&&a.page>0&&typeof a.label==='string'&&a.label.length<=2000&&validMask(a)}
export function createPDFViewer(api){
 const {getState,save,go,render,btn,esc,toast,uid}=api;let deckId=null,doc=null,pageNo=1,seq=0,selection=null,start=null;
 const $=s=>document.querySelector(s), deck=()=>getState().decks.find(d=>d.id===deckId);
 const b=(a,l,id='',cls='secondary')=>btn('pdf-'+a,l,id,cls);
 function view(){const d=deck();if(!d)return '<p>No PDF selected.</p>';return `<div class="eyebrow">Visual PDF workspace</div><h1>${esc(d.title)}</h1><p class="muted">Open the original PDF, drag a rectangle over a passage or diagram, then save an annotation or linked note.</p><div class="actions study-actions">${btn('deck','Back to material',d.id)}${b('load','Open saved PDF','','primary')}<label class="secondary pdf-attach">Attach original PDF<input id="pdf-attach" type="file" accept=".pdf,application/pdf"></label></div><p id="pdf-status" role="status" class="muted"></p><div class="study-split"><section class="panel"><div class="row">${b('prev','Previous')}${b('next','Next')}<span id="pdf-page-label">Page ${pageNo}</span></div><div id="pdf-canvas-wrap" class="pdf-canvas-wrap" hidden><canvas id="pdf-canvas"></canvas><div id="pdf-marks"></div><div id="pdf-draft" hidden></div></div></section><section class="panel"><h2>Page annotations</h2><div class="field"><label for="pdf-label">Annotation / selected text</label><textarea id="pdf-label" maxlength="2000" placeholder="Describe the selected region"></textarea></div><div class="actions">${b('save','Save highlight','','primary')}${b('note','Save linked note')}</div><div id="pdf-list"></div></section></div>`}
 function status(message){const el=$('#pdf-status');if(el)el.textContent=message}
 function showMarks(){const d=deck(),layer=$('#pdf-marks'),list=$('#pdf-list');if(!d||!layer||!list)return;const entries=(d.annotations||[]).filter(a=>a.page===pageNo&&validAnnotation(a));layer.innerHTML=entries.map(a=>`<span class="pdf-highlight" style="left:${a.x*100}%;top:${a.y*100}%;width:${a.w*100}%;height:${a.h*100}%"></span>`).join('');list.innerHTML=entries.map(a=>`<div class="question"><p>${esc(a.label)}</p>${b('remove','Delete',a.id,'danger')}</div>`).join('')||'<p class="muted">No highlights on this page.</p>'}
 async function display(){
  const token=++seq,canvas=$('#pdf-canvas'),wrap=$('#pdf-canvas-wrap');if(!doc||!canvas)return;
  selection=null;start=null;status('Rendering page…');
  const p=await doc.getPage(pageNo);if(token!==seq||!canvas.isConnected)return;
  const base=p.getViewport({scale:1}),v=p.getViewport({scale:Math.min(2,1600/Math.max(base.width,base.height))});
  const scratch=document.createElement('canvas');scratch.width=Math.ceil(v.width);scratch.height=Math.ceil(v.height);
  await p.render({canvasContext:scratch.getContext('2d'),viewport:v}).promise;
  if(token!==seq||!canvas.isConnected)return;
  canvas.width=scratch.width;canvas.height=scratch.height;canvas.getContext('2d').drawImage(scratch,0,0);wrap.hidden=false;
  $('#pdf-page-label').textContent='Page '+pageNo+' / '+doc.numPages;$('#pdf-draft').hidden=true;status('Drag over the page to highlight a region.');showMarks();
  const pos=e=>{const r=wrap.getBoundingClientRect();return {x:(e.clientX-r.left)/r.width,y:(e.clientY-r.top)/r.height}};
  const paint=m=>{const el=$('#pdf-draft');Object.assign(el.style,{left:m.x*100+'%',top:m.y*100+'%',width:m.w*100+'%',height:m.h*100+'%'});el.hidden=false};
  wrap.onpointerdown=e=>{if(e.button!==0)return;e.preventDefault();start=pos(e);wrap.setPointerCapture(e.pointerId);paint(makeMask(start,start))};
  wrap.onpointermove=e=>{if(start)paint(makeMask(start,pos(e)))};
  wrap.onpointerup=e=>{if(!start)return;const m=makeMask(start,pos(e));start=null;selection=validMask(m)?m:null;if(!selection)$('#pdf-draft').hidden=true};
  wrap.onpointercancel=()=>{start=null;selection=null;$('#pdf-draft').hidden=true};
 }
 async function load(file=null){const d=deck();if(!d)return;const target=deckId;try{status('Opening PDF…');if(!file)file=await getPDF(d.id);if(!file)throw Error('Original PDF is not stored on this device. Attach it above.');if(file.size>50*1024*1024)throw Error('PDF exceeds 50 MB.');const hash=await fingerprint(file);if(d.pdfHash&&hash!==d.pdfHash)throw Error('This file differs from the original PDF.');if(!d.pdfHash&&!confirm('Attach this PDF to the selected material? Ensure it is the same document.'))return;
  const opened=await openPDF(file);if(target!==deckId||!$('#pdf-canvas')){await opened.destroy();return}if(doc)await doc.destroy();doc=opened;await putPDF(d.id,file);d.pdfHash=hash;save();pageNo=Math.min(pageNo,doc.numPages);await display()}catch(e){status(e.message||String(e))}}
 function handle(action,id){if(!action.startsWith('pdf-'))return false;const d=deck();switch(action.slice(4)){
  case 'open':{if(doc){doc.destroy().catch(()=>{});doc=null}deckId=id;pageNo=1;selection=null;go('pdf');if($('#pdf-canvas'))load();break}
  case 'load':load();break;
  case 'prev':if(doc&&pageNo>1){pageNo--;display().catch(e=>status(e.message))}break;
  case 'next':if(doc&&pageNo<doc.numPages){pageNo++;display().catch(e=>status(e.message))}break;
  case 'save':case 'note':{const label=$('#pdf-label')?.value.trim();if(!d||!selection||!label){toast('Draw a region and enter an annotation first.');break}const a={id:uid(),page:pageNo,label,...selection};d.annotations??=[];d.annotations.push(a);if(action==='pdf-note')getState().notes.push({id:uid(),title:d.title+' · p.'+pageNo+' · '+a.id.slice(0,6),body:label,folder:d.folder,source:{title:d.title,page:pageNo,deck:d.id},created:Date.now(),updated:Date.now()});save();selection=null;$('#pdf-draft').hidden=true;$('#pdf-label').value='';showMarks();toast('Annotation saved.');break}
  case 'remove':if(d&&confirm('Delete this highlight?')){d.annotations=(d.annotations||[]).filter(a=>a.id!==id);save();showMarks()}break;
 }return true}
 function change(e){if(e.target.id==='pdf-attach'&&e.target.files[0])load(e.target.files[0])}
 function reset(){seq++;if(doc){doc.destroy().catch(()=>{});doc=null}deckId=null;selection=null}
 return {views:{pdf:view},handle,change,reset};
}
