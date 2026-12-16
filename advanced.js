import {safeImage,validMask,makeMask,studyMetrics} from './advanced-engine.js';
export function occlusionMarkup(card,state,reveal=false){
 const data=state.advanced?.images?.find(i=>i.id===card.imageId)?.data;
 if(!safeImage(data)||!validMask(card.mask))return '<p class="muted">Image unavailable. The text answer remains usable.</p>';
 const m=card.mask,style=`left:${m.x*100}%;top:${m.y*100}%;width:${m.w*100}%;height:${m.h*100}%`;
 return `<div class="occlusion-image"><img src="${data}" alt="Study diagram"><span class="occlusion-mask ${reveal?"revealed":""}" style="${style}" aria-label="${reveal?"Revealed area":"Hidden area"}"></span></div>`;
}
export function createAdvanced(api){
 const {getState,save,go,render,modal,close,btn,esc,field,select,folderOpts,toast,uid}=api;
 const S=()=>getState(),A=()=>S().advanced;
 const button=(a,l,id="",cls="secondary")=>btn("adv-"+a,l,id,cls);
 let imageDraft=null,masks=[],drawing=null,focus=null,timer=null;
 const $=s=>document.querySelector(s);
 const row=(a,b)=>`<div class="row"><span>${a}</span><strong>${b}</strong></div>`;
 function analytics(){
  const m=studyMetrics(S()),goal=A().goal,percent=Math.min(100,Math.round(m.reviewed/goal*100)),max=Math.max(1,...m.rows.map(r=>r.reviews)),history=S().history;
  const quizAverage=history.length?Math.round(history.reduce((sum,h)=>sum+h.percent,0)/history.length)+"%":"—";
  const stat=[["Due now",m.due],["Day streak",m.streak],["Mature cards",m.mature],["Good / Easy",m.recall===null?"—":m.recall+"%"],["Average quiz",quizAverage],["Focus minutes (14d)",m.rows.reduce((a,r)=>a+r.focus,0)]];
  return `<div class="eyebrow">Learning intelligence</div><h1>Study analytics</h1><p class="muted">Track your learning activity and focus on subjects that need another review.</p><div class="stats study-stats advanced-stats">${stat.map(([k,v])=>`<div class="stat"><small>${k}</small><strong>${v}</strong></div>`).join("")}</div><div class="study-split"><section class="panel"><h2>Review activity · last 14 days</h2><div class="activity-chart">${m.rows.map(r=>`<div class="activity-column" title="${esc(r.date)}: ${r.reviews} reviews, ${r.quizzes} quizzes"><strong>${r.reviews||""}</strong><div class="activity-track"><i style="height:${100*r.reviews/max}%"></i></div><small>${esc(r.date.slice(5))}</small></div>`).join("")}</div><p class="muted">Only scheduled flashcard ratings recorded since v4 are counted. Good / Easy is a self-rated recall indicator, not measured mastery.</p></section><section class="panel"><h2>Daily review goal</h2><p class="goal-number">${m.reviewed} / ${goal}</p><div class="progress"><i style="width:${percent}%"></i></div><div class="actions">${button("settings","Edit goal")}${btn("study-due","Review due","","primary")}</div><div class="section-head"><h2>Focus timer</h2></div><div id="focus-clock" class="focus-clock">${focusText()}</div><div class="actions">${focus?button("focus-stop","Cancel focus"):button("focus-start","Start focus","","primary")}</div></section></div><div class="section-head"><h2>Subject breakdown</h2></div><section class="panel table-wrap">${m.subjects.length?`<table><thead><tr><th>Subject</th><th>Cards</th><th>Due</th><th>21+ day interval</th></tr></thead><tbody>${m.subjects.map(r=>`<tr><td>${esc(r.name)}</td><td>${r.total}</td><td>${r.due}</td><td>${r.mature}</td></tr>`).join("")}</tbody></table><small>Parent subjects include their subfolders.</small>`:"<p class='muted'>Create subjects and flashcards to see the breakdown.</p>"}</section>`;
 }
 function focusText(){if(!focus)return "25:00";const seconds=Math.max(0,Math.ceil((focus.end-Date.now())/1000));return `${String(Math.floor(seconds/60)).padStart(2,"0")}:${String(seconds%60).padStart(2,"0")}`}
 function updateFocus(){
  if(!focus)return;const el=$("#focus-clock");if(el)el.textContent=focusText();
  if(Date.now()>=focus.end){A().focusLog.push({time:Date.now(),minutes:focus.minutes});A().focusLog=A().focusLog.slice(-1000);focus=null;clearInterval(timer);timer=null;save();toast("Focus session complete.");if($("#focus-clock"))render()}
 }
 function focusModal(){modal("Focus session",field("minutes","Minutes (1–180)",25,"number"),data=>{const minutes=Number(data.get("minutes"));if(!Number.isInteger(minutes)||minutes<1||minutes>180)throw Error("Enter 1–180 minutes.");focus={minutes,end:Date.now()+minutes*60000};clearInterval(timer);timer=setInterval(updateFocus,500);close();render();toast("Focus timer started.");},"Start timer")}
 function settings(){modal("Study preferences",field("goal","Daily scheduled review goal",A().goal,"number")+field("limit","Maximum cards per review session",A().limit,"number")+field("retention","FSRS desired retention (70–97%)",Math.round(A().retention*100),"number"),data=>{const goal=Number(data.get("goal")),limit=Number(data.get("limit")),retention=Number(data.get("retention"));if(!Number.isInteger(goal)||goal<1||goal>500||!Number.isInteger(limit)||limit<1||limit>200||!Number.isInteger(retention)||retention<70||retention>97)throw Error("Goal: 1–500. Session limit: 1–200. Retention: 70–97%.");Object.assign(A(),{goal,limit,retention:retention/100});save();close();render();toast("Study preferences saved.")})}
 function compressedImage(file){
  return new Promise((resolve,reject)=>{
   if(!file||!["image/png","image/jpeg","image/webp"].includes(file.type)||file.size>20000000){reject(Error("Choose a JPG, PNG or WebP image up to 20 MB."));return}
   const url=URL.createObjectURL(file),img=new Image();
   img.onerror=()=>{URL.revokeObjectURL(url);reject(Error("Could not decode this image."))};
   img.onload=()=>{try{const canvas=document.createElement("canvas"),scale=Math.min(1,1400/Math.max(img.width,img.height));canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));const ctx=canvas.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);let data=canvas.toDataURL("image/jpeg",.78);if(!safeImage(data))data=canvas.toDataURL("image/jpeg",.48);if(!safeImage(data))throw Error("Image is too large. Resize it and try again.");resolve(data)}catch(e){reject(e)}finally{URL.revokeObjectURL(url)}};img.src=url;
  });
 }
 function imageView(){
  return `<div class="eyebrow">Visual memory</div><h1>Image occlusion</h1><p class="muted">Upload an anatomy diagram, histology image, or labeled medical illustration. Hide each structure to create recall cards.</p><div class="actions study-actions">${button("image-new","＋ Create image cards","","primary")}${btn("study-image-review","Review image cards")}</div><section class="panel"><h2>Saved image cards</h2>${S().cards.filter(c=>c.kind==="Image occlusion").length?S().cards.filter(c=>c.kind==="Image occlusion").map(c=>`<div class="question"><div class="row"><strong>${esc(c.front)}</strong><small>${esc(c.back)}</small></div>${occlusionMarkup(c,S(),true)}</div>`).join(""):"<p class='muted'>No image cards yet.</p>"}</section>`;
 }
 function drawMasks(){
  const layer=$("#mask-layer"),list=$("#mask-list");if(!layer||!list)return;
  layer.innerHTML=masks.map((m,i)=>`<span class="occlusion-mask" style="left:${m.x*100}%;top:${m.y*100}%;width:${m.w*100}%;height:${m.h*100}%">${i+1}</span>`).join("");
  list.innerHTML=masks.map((m,i)=>`<div class="row"><label for="mask-label-${i}">Area ${i+1}</label><input id="mask-label-${i}" name="mask-${i}" placeholder="Name the hidden structure" required value="${esc(m.label||"")}">${button("mask-remove","Remove",i,"danger")}</div>`).join("");
 }
 function preserveLabels(){masks.forEach((m,i)=>{const input=$("#mask-label-"+i);if(input)m.label=input.value})}
 function imageModal(){
  imageDraft=null;masks=[];drawing=null;
  modal("Create image occlusion cards",field("title","Diagram title","")+select("folder","Subject",folderOpts(null))+`<div class="field"><label for="occlusion-file">Diagram (JPG, PNG, WebP)</label><input id="occlusion-file" type="file" accept="image/jpeg,image/png,image/webp"></div><p class="muted">Drag a rectangle over a label. Each rectangle becomes a separate flashcard. Add the answer for each hidden region below. Use diagrams you are allowed to store, without patient-identifying data.</p><div id="mask-stage" class="mask-stage" hidden><img id="mask-image" alt="Diagram for masking"><div id="mask-layer" class="mask-layer"></div><div id="mask-draft" class="occlusion-mask" hidden></div></div><div id="mask-list" class="mask-list"></div><div class="actions">${button("mask-clear","Clear rectangles")}</div>`,data=>{
   const title=String(data.get("title")||"").trim(),folder=data.get("folder")||null;if(!title||!imageDraft||!masks.length)throw Error("Add a title, image, and at least one rectangle.");
   preserveLabels();if(masks.some(m=>!m.label?.trim()))throw Error("Name every hidden structure.");
   const asset={id:uid(),data:imageDraft};const created=masks.map(m=>({id:uid(),front:title+" — identify the hidden area",back:m.label.trim(),kind:"Image occlusion",imageId:asset.id,mask:{x:m.x,y:m.y,w:m.w,h:m.h},folder,note:null,deck:null,due:Date.now(),interval:0,ease:2.5,reviews:0}));
   A().images.push(asset);S().cards.push(...created);
   if(!save()){A().images=A().images.filter(i=>i.id!==asset.id);const ids=new Set(created.map(c=>c.id));S().cards=S().cards.filter(c=>!ids.has(c.id));throw Error("Not enough local storage. Export a backup or remove unused images and try again.")}
   close();imageDraft=null;masks=[];render();toast(created.length+" image flashcards created.");
  },"Save image cards");
  const stage=$("#mask-stage"),img=$("#mask-image"),draft=$("#mask-draft"),fileInput=$("#occlusion-file");
  fileInput.addEventListener("change",async()=>{try{const file=fileInput.files[0];if(!file)return;const data=await compressedImage(file);if(!img.isConnected)return;imageDraft=data;masks=[];img.src=data;stage.hidden=false;drawMasks()}catch(e){toast(e.message)}});
  const point=e=>{const rect=stage.getBoundingClientRect();return {x:(e.clientX-rect.left)/rect.width,y:(e.clientY-rect.top)/rect.height}};
  const paint=m=>{Object.assign(draft.style,{left:m.x*100+"%",top:m.y*100+"%",width:m.w*100+"%",height:m.h*100+"%"});draft.hidden=false};
  stage.addEventListener("pointerdown",e=>{if(!imageDraft||e.button!==0||masks.length>=20)return;e.preventDefault();preserveLabels();drawing=point(e);stage.setPointerCapture(e.pointerId);paint(makeMask(drawing,drawing))});
  stage.addEventListener("pointermove",e=>{if(drawing)paint(makeMask(drawing,point(e)))});
  stage.addEventListener("pointerup",e=>{if(!drawing)return;const m=makeMask(drawing,point(e));drawing=null;draft.hidden=true;if(validMask(m)){masks.push({...m,label:""});drawMasks()}});
  stage.addEventListener("pointercancel",()=>{drawing=null;draft.hidden=true});
 }
 function handle(a,id){
  if(!a.startsWith("adv-"))return false;
  switch(a.slice(4)){
   case "settings":settings();break;
   case "focus-start":focusModal();break;
   case "focus-stop":if(confirm("Cancel this focus session?")){focus=null;clearInterval(timer);timer=null;render()}break;
   case "image-new":imageModal();break;
   case "mask-clear":masks=[];drawMasks();break;
   case "mask-remove":preserveLabels();masks.splice(Number(id),1);drawMasks();break;
  }
  return true;
 }
 return {views:{analytics,images:imageView},handle,reset(){focus=null;clearInterval(timer);timer=null;imageDraft=null;masks=[]}};
}
