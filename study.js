import {parseCards,sourceCards} from './study-engine.js';
import {prioritizeCards} from './advanced-engine.js';
import {scheduleCard,intervalLabel,fsrsReady,loadFSRS} from './fsrs.js';
import {occlusionMarkup} from './advanced.js';
export function createStudy(api){
 const {getState,save,go,render,modal,close,btn,esc,field,select,folderOpts,path,descendants,toast,uid,buildQuestions,shuffle}=api;
 let activeNote=null,scope=null,session=null;
 const S=()=>getState(),rateCard=(card,rating)=>scheduleCard(card,rating,now(),S().advanced.retention), notes=()=>S().notes, cards=()=>S().cards, exams=()=>S().exams;
 const nfind=id=>notes().find(n=>n.id===id), cfind=id=>cards().find(c=>c.id===id);
 const dateLabel=t=>new Date(t).toLocaleDateString(), now=()=>Date.now();
 const localDate=()=>{let d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-")};
 const folderName=id=>path(id).map(f=>f.name).join(" / ")||"Workspace";
 const due=()=>cards().filter(c=>!c.suspended&&c.due<=now());
 const stats=()=>({notes:notes().length,cards:cards().length,due:due().length});
 const cardButton=(action,label,id="",cls="secondary")=>btn("study-"+action,label,id,cls);
 const empty=(title,desc)=>`<div class="empty"><h3>${title}</h3><p>${desc}</p></div>`;
 const noteLinks=body=>[...String(body).matchAll(/\[\[([^\]]+)\]\]/g)].map(m=>m[1].trim().toLowerCase());
 const byTitle=t=>notes().find(n=>n.title.toLowerCase()===t.trim().toLowerCase());
 function noteText(text){
  let out="",last=0;
  for(const m of String(text).matchAll(/\[\[([^\]]+)\]\]/g)){
   out+=esc(text.slice(last,m.index));const n=byTitle(m[1]);out+=n?cardButton("open-note",esc(n.title),n.id,"study-link"):`<span class="study-unlinked">${esc(m[0])}</span>`;last=m.index+m[0].length;
  }
  return out+esc(text.slice(last));
 }
 function noteCard(n){return `<article class="deck"><span class="tag">NOTE</span><h3>${esc(n.title)}</h3><small>${esc(folderName(n.folder))} · ${cards().filter(c=>c.note===n.id).length} cards</small><p class="muted study-excerpt">${esc(n.body.slice(0,160))}</p><div class="actions">${cardButton("open-note","Open note",n.id,"primary")}${cardButton("edit-note","Edit",n.id)}</div></article>`}
 function notesView(){
  const filter=scope?descendants(scope):null,list=notes().filter(n=>!filter||filter.has(n.folder));
  return `<div class="eyebrow">Knowledge base</div><h1>Linked notes</h1><p class="muted">Organize clinical concepts, connect topics, and turn your notes into active recall.</p><div class="actions study-actions">${cardButton("new-note","＋ New note",scope||"","primary")}${scope?cardButton("all-notes","All notes"):""}</div>${scope?`<p class="muted">${esc(folderName(scope))}</p>`:""}<div class="field"><label for="study-search">Search notes</label><input id="study-search" placeholder="Search note titles or text"></div><div class="grid" id="study-note-list">${list.length?list.map(noteCard).join(""):empty("No notes yet","Create a note or capture an excerpt from imported material.")}</div>`;
 }
 function noteView(){
  let n=nfind(activeNote);if(!n)return notesView();
  const backlinks=notes().filter(x=>x.id!==n.id&&noteLinks(x.body).includes(n.title.toLowerCase()));
  const lines=n.body.split(/\r?\n/).filter(l=>l.trim()).map(l=>{const depth=Math.min(8,Math.floor((l.match(/^[ \t]*/)?.[0].replace(/\t/g,"  ").length||0)/2));const content=l.trim().replace(/^[-*]\s+/,"");return `<div class="outline-line" style="--depth:${depth}"><span aria-hidden="true">•</span><div>${noteText(content)}</div></div>`}).join("");
  return `<div class="eyebrow">Study note · ${esc(folderName(n.folder))}</div><h1>${esc(n.title)}</h1><div class="actions study-actions">${cardButton("edit-note","Edit note",n.id,"primary")}${cardButton("sync-note","Create flashcards",n.id)}${cardButton("note-quiz","Create MCQ set",n.id)}${cardButton("note-review","Review cards",n.id)}${cardButton("delete-note","Delete",n.id,"danger")}</div><div class="study-split"><section class="panel"><h2>Outline</h2>${lines||'<p class="muted">Empty note.</p>'}</section><section class="panel"><h2>Backlinks</h2>${backlinks.length?backlinks.map(x=>`<p>${cardButton("open-note",esc(x.title),x.id,"study-link")}</p>`).join(""):'<p class="muted">No incoming references.</p>'}<div class="section-head"><h2>Flashcards</h2></div><p>${cards().filter(c=>c.note===n.id).length} linked cards</p>${n.source?`<p class="muted">Source: ${esc(n.source.title)}${n.source.page?" · Page "+esc(n.source.page):""}</p>`:""}</section></div>`;
 }
 function addCards(list,meta={}){
  let count=0;
  for(const c of list){
   if(!c.front.trim()||!c.back.trim())continue;
   if(cards().some(x=>x.front===c.front&&x.back===c.back&&x.note===(meta.note||null)&&x.deck===(meta.deck||null)))continue;
   cards().push({id:uid(),front:c.front,back:c.back,kind:c.kind||"Basic",page:Number.isInteger(c.page)?c.page:null,folder:meta.folder||null,note:meta.note||null,deck:meta.deck||null,due:now(),interval:0,ease:2.5,reviews:0});count++;
  }
  return count;
 }
 function noteModal(n=null,initial={}){
  const value=n||{title:initial.title||"",body:initial.body||"",folder:initial.folder||null,source:initial.source||null};
  modal(n?"Edit note":"New study note",field("title","Note title",value.title)+select("folder","Subject",folderOpts(value.folder))+`<div class="field"><label for="note-body">Outline / notes</label><textarea id="note-body" name="body" class="note-editor" placeholder="Use indentation for nested concepts">${esc(value.body)}</textarea><small>One concept per line. Use two spaces to indent. Link notes with [[Note title]]. Cards: Question &gt;&gt; Answer, Term &lt;&lt;&gt;&gt; Definition, or {{hidden text}}.</small></div><label class="study-check"><input type="checkbox" name="makecards" checked> Create new flashcards from note syntax</label>`,data=>{
   const title=String(data.get("title")).trim(),body=String(data.get("body")),folder=data.get("folder")||null;
   if(!title)throw Error("Enter a note title.");
   if(notes().some(x=>x.id!==n?.id&&x.title.toLowerCase()===title.toLowerCase()))throw Error("Use a unique note title.");
   const previousTitle=n?.title||title;let saved=n||{id:uid(),source:value.source,created:now()};Object.assign(saved,{title,body,folder,updated:now()});if(!n)notes().push(saved);
   for(const c of cards())if(c.note===saved.id)c.folder=folder;
   if(n&&previousTitle.toLowerCase()!==title.toLowerCase())for(const other of notes())other.body=other.body.replace(/\[\[([^\]]+)\]\]/g,(full,link)=>link.trim().toLowerCase()===previousTitle.toLowerCase()?"[["+title+"]]":full);
   const count=data.has("makecards")?addCards(parseCards(body),{note:saved.id,folder}):0;save();close();activeNote=saved.id;go("note");toast(count?`Note saved · ${count} new cards`:"Note saved");
  });
 }
 function cardModal(c=null){
  modal(c?"Edit flashcard":"New flashcard",field("front","Prompt",c?.front||"")+`<div class="field"><label>Answer</label><textarea name="back" required>${esc(c?.back||"")}</textarea></div>`+select("folder","Subject",folderOpts(c?.folder)),data=>{
   const front=String(data.get("front")).trim(),back=String(data.get("back")).trim(),folder=data.get("folder")||null;
   if(!front||!back)throw Error("Enter a prompt and answer.");
   if(c)Object.assign(c,{front,back,folder});else addCards([{front,back,kind:"Basic"}],{folder});
   save();close();render();toast("Flashcard saved");
  });
 }
 function cardsView(){
  const d=due(),list=cards().slice().sort((a,b)=>a.due-b.due);
  return `<div class="eyebrow">Active recall</div><h1>Flashcards</h1><p class="muted">Recall first, reveal the answer, then rate how well you remembered. FSRS-6 is used when loaded; otherwise the previous adaptive scheduler remains available.</p><div class="stats study-stats">${[["Due now",d.length],["Total cards",list.length],["Reviewed",list.filter(c=>c.reviews).length],["New",list.filter(c=>!c.reviews).length]].map(([k,v])=>`<div class="stat"><small>${k}</small><strong>${v}</strong></div>`).join("")}</div><div class="actions study-actions">${cardButton("due","Review due cards","","primary")}${cardButton("all-cards","Practice all")}${cardButton("weak","Review weak cards")}${cardButton("new-card","＋ New card")}${btn("nav","Image occlusion","images")}${btn("adv-settings","Review settings")}</div><div class="field"><label for="study-card-search">Find cards</label><input id="study-card-search" placeholder="Search flashcards"></div><section class="panel" id="study-card-list">${cardRows(list)}</section>`;
 }
 function cardRows(list){
  return list.length?list.map(c=>`<div class="question"><div class="row"><small>${esc(c.kind)}${c.page?" · p."+esc(c.page):""} · ${esc(folderName(c.folder))} · ${c.suspended?"Suspended":c.due<=now()?"Due now":"Due "+dateLabel(c.due)}</small><div class="actions">${cardButton("edit-card","Edit",c.id)}${cardButton("suspend",c.suspended?"Resume":"Suspend",c.id)}${cardButton("delete-card","Delete",c.id,"danger")}</div></div><h3>${esc(c.front)}</h3><p class="muted">${esc(c.back)}</p>${c.kind==="Image occlusion"?occlusionMarkup(c,S(),true):""}<small>${c.reviews||0} reviews · ${c.lapses||0} lapses</small></div>`).join(""):empty("No flashcards","Create a card, use note syntax, or convert a question bank.");
 }
 function startReview(list,title,scheduled=true){
  if(scheduled&&!fsrsReady())loadFSRS().then(ok=>{if(ok&&document.querySelector('.recall-card'))render()});list=list.filter(c=>!c.suspended);if(!list.length){toast("No cards available for this review.");return}
  session={ids:(scheduled?list.slice(0,S().advanced.limit):shuffle(list).slice(0,S().advanced.limit)).map(c=>c.id),index:0,reveal:false,done:0,title,scheduled};go("review");
 }
 function reviewView(){
  if(!session)return cardsView();
  let c=cfind(session.ids[session.index]);
  while(!c&&session.index<session.ids.length){session.index++;c=cfind(session.ids[session.index])}
  if(!c)return `<section class="panel recall-card"><div class="eyebrow">Review complete</div><h1>${session.done} cards reviewed</h1><p class="muted">${session.scheduled?"Review dates have been saved.":"Practice session finished without changing review dates."}</p>${cardButton("cards","Back to flashcards","","primary")}</section>`;
  return `<div class="quiz"><div class="row"><div><div class="eyebrow">${session.scheduled?(fsrsReady()?"FSRS-6 spaced repetition":"Adaptive offline fallback · FSRS loading/unavailable"):"Free practice"}</div><h2>${esc(session.title)}</h2></div><strong>${session.index+1} / ${session.ids.length}</strong></div><div class="progress"><i style="width:${session.index/session.ids.length*100}%"></i></div><section class="panel recall-card"><span class="tag">${esc(c.kind)}</span><h1>${esc(c.front)}</h1>${c.kind==="Image occlusion"?occlusionMarkup(c,S(),session.reveal):""}${session.reveal?`<div class="recall-answer">${esc(c.back)}</div><p class="muted">How well did you remember?</p><div class="rating-grid">${["again","hard","good","easy"].map(r=>cardButton("rate",r[0].toUpperCase()+r.slice(1)+(session.scheduled?" · "+intervalLabel(rateCard(c,r)):""),r,r==="good"?"primary":"secondary")).join("")}</div>`:cardButton("reveal","Show answer","","primary")}</section><p class="muted">Subject: ${esc(folderName(c.folder))} · Space: reveal · 1–4: rate</p></div>`;
 }
 function examModal(e=null){
  modal(e?"Edit exam":"Plan an exam",field("title","Exam title",e?.title||"")+field("date","Exam date",e?.date||localDate(),"date")+select("folder","Subject (includes subfolders)",folderOpts(e?.folder)),data=>{
   const title=String(data.get("title")).trim(),date=String(data.get("date")),folder=data.get("folder")||null;
   if(!title||!date||date<localDate())throw Error("Enter a title and an exam date today or later.");
   if(e)Object.assign(e,{title,date,folder});else exams().push({id:uid(),title,date,folder});save();close();render();toast("Exam plan saved");
  });
 }
 function examView(){
  return `<div class="eyebrow">Study planning</div><h1>Exam planner</h1><p class="muted">Set an exam date and estimate the daily review target for a subject.</p><div class="actions study-actions">${cardButton("new-exam","＋ Schedule exam","","primary")}</div><div class="grid">${exams().length?exams().map(e=>{
   const days=Math.max(0,Math.ceil((Date.parse(e.date+"T00:00:00")-Date.parse(localDate()+"T00:00:00"))/86400000));
   const set=e.folder?descendants(e.folder):null,list=cards().filter(c=>!set||set.has(c.folder));const total=list.length,dueCount=list.filter(c=>c.due<=now()).length;
   const target=Math.ceil(total/Math.max(1,days));return `<article class="deck"><span class="tag">${days?days+" days left":e.date<localDate()?"Past exam":"Today"}</span><h2>${esc(e.title)}</h2><p>${esc(e.date)} · ${esc(folderName(e.folder))}</p><div class="study-metrics"><span><strong>${total}</strong> cards</span><span><strong>${dueCount}</strong> due</span><span><strong>${target}</strong> / day</span></div><small>Estimated first-pass goal; existing review dates are not changed.</small><div class="actions">${cardButton("exam-review","Study subject",e.id,"primary")}${cardButton("edit-exam","Edit",e.id)}${cardButton("delete-exam","Delete",e.id,"danger")}</div></article>`}).join(""):empty("No exams scheduled","Add an exam to estimate a daily flashcard target.")}</div>`;
 }
 function sourceModal(d){
  const pages=d.pages||[];
  if(!pages.length){toast("No extracted pages available.");return}
  let index=0;
  function show(){
   const p=pages[index];
   modal("Read & annotate",`<div class="row"><small>${esc(d.title)} · Page ${esc(p.page)} (${index+1}/${pages.length})</small><div class="actions">${index>0?cardButton("source-prev","Previous",d.id):""}${index<pages.length-1?cardButton("source-next","Next",d.id):""}</div></div><div class="source study-reader">${esc(p.text)}</div><div class="field"><label>Capture an excerpt or annotation</label><textarea name="body" id="study-excerpt" placeholder="Paste an important passage or add your own notes"></textarea></div><small>Text extracted from the PDF, not a visual PDF annotation layer. Select text above and copy it into the annotation field.</small>`,data=>{const body=String(data.get("body")).trim();if(!body)throw Error("Enter an excerpt or annotation.");close();noteModal(null,{title:d.title+" · p."+p.page,body,folder:d.folder,source:{title:d.title,page:p.page,deck:d.id}})},"Create linked note");
  }
  sourceSession={prev:()=>{if(index>0)index--;show()},next:()=>{if(index<pages.length-1)index++;show()}};show();
 }
 let sourceSession=null;
 function handle(action,id,ctx={}){
  if(!action.startsWith("study-"))return false;
  switch(action.slice(6)){
   case "notes":scope=id||null;go("notes");break;
   case "all-notes":scope=null;go("notes");break;
   case "new-note":noteModal(null,{folder:id||null});break;
   case "open-note":activeNote=id;go("note");break;
   case "edit-note":{const n=nfind(id);if(n)noteModal(n);break}
   case "sync-note":{const n=nfind(id);if(n){let count=addCards(parseCards(n.body),{note:n.id,folder:n.folder});save();render();toast(count+" new flashcards created")}break}
   case "note-quiz":{const n=nfind(id);if(n){const facts=parseCards(n.body).filter(c=>c.kind==="Basic");const pages=[{page:1,text:n.body+"\n"+facts.map(c=>c.front+": "+c.back).join("\n")}],questions=buildQuestions(pages,"auto",50);if(!questions.length){toast("No MCQs generated. Try definition-based notes or explicit questions.");break}const d={id:uid(),title:n.title+" · Quiz",folder:n.folder,type:"NOTE",created:new Date().toISOString(),pages,questions};S().decks.push(d);save();go("deck",d.id);toast("Quiz created; review answers before studying.")}break}
   case "delete-note":if(confirm("Delete this note? Existing flashcards will be kept.")){S().notes=notes().filter(n=>n.id!==id);for(const c of cards())if(c.note===id)c.note=null;save();go("notes")}break;
   case "cards":go("cards");break;
   case "new-card":cardModal();break;
   case "edit-card":{let c=cfind(id);if(c)cardModal(c);break}
   case "delete-card":if(confirm("Delete this flashcard?")){S().cards=cards().filter(c=>c.id!==id);S().advanced.images=S().advanced.images.filter(i=>cards().some(c=>c.imageId===i.id));save();render()}break;
   case "suspend":{const c=cfind(id);if(c){c.suspended=!c.suspended;save();render()}break}
   case "deck-cards":{let d=S().decks.find(x=>x.id===id);if(d){let n=addCards([...d.questions.filter(q=>q.correct>=0).map(q=>({front:q.prompt,back:q.options[q.correct],kind:"MCQ recall",page:q.page})),...sourceCards(d.pages)],{deck:d.id,folder:d.folder});save();render();toast(n+" new flashcards created")}break}
   case "read-source":{let d=S().decks.find(x=>x.id===id);if(d)sourceModal(d);break}
   case "source-prev":sourceSession?.prev();break;
   case "source-next":sourceSession?.next();break;
   case "due":startReview(prioritizeCards(cards(),now(),S().advanced.limit,"due"),"Due flashcards");break;
   case "weak":startReview(prioritizeCards(cards(),now(),S().advanced.limit,"weak"),"Weak flashcards",false);break;
   case "image-review":startReview(cards().filter(c=>c.kind==="Image occlusion"),"Image flashcards",false);break;
   case "all-cards":startReview(cards(),"All flashcards",false);break;
   case "note-review":startReview(cards().filter(c=>c.note===id),"Note flashcards");break;
   case "reveal":if(session){session.reveal=true;render()}break;
   case "rate":if(session?.reveal&&["again","hard","good","easy"].includes(id)){const c=cfind(session.ids[session.index]);if(c&&session.scheduled){Object.assign(c,rateCard(c,id));S().advanced.reviewLog.push({card:c.id,time:now(),rating:id});S().advanced.reviewLog=S().advanced.reviewLog.slice(-5000)}session.index++;session.done++;session.reveal=false;save();render()}break;
   case "new-exam":examModal();break;
   case "edit-exam":{let e=exams().find(x=>x.id===id);if(e)examModal(e);break}
   case "delete-exam":if(confirm("Delete exam plan?")){S().exams=exams().filter(e=>e.id!==id);save();render()}break;
   case "exam-review":{const e=exams().find(x=>x.id===id);if(e){const set=e.folder?descendants(e.folder):null;startReview(cards().filter(c=>!set||set.has(c.folder)),e.title)}break}
  }
  return true;
 }
 function key(e){if(!session||e.altKey||e.ctrlKey||e.metaKey||e.repeat||["INPUT","TEXTAREA","SELECT","BUTTON"].includes(e.target?.tagName)||document.querySelector("dialog[open]"))return;if(e.code==="Space"&&!session.reveal&&session.index<session.ids.length){e.preventDefault();handle("study-reveal","")}else if(session.reveal&&["1","2","3","4"].includes(e.key)){e.preventDefault();handle("study-rate",["again","hard","good","easy"][Number(e.key)-1])}}
 function input(e){
  const term=e.target.value?.toLowerCase()||"";
  if(e.target.id==="study-search"){const set=scope?descendants(scope):null;const list=notes().filter(n=>(!set||set.has(n.folder))&&(n.title+" "+n.body).toLowerCase().includes(term));document.querySelector("#study-note-list").innerHTML=list.length?list.map(noteCard).join(""):empty("No matching notes","Try another search.")}
  if(e.target.id==="study-card-search")document.querySelector("#study-card-list").innerHTML=cardRows(cards().filter(c=>(c.front+" "+c.back).toLowerCase().includes(term)));
 }
 return {views:{notes:notesView,note:noteView,cards:cardsView,review:reviewView,exams:examView},handle,input,key,stats,reset(){scope=null;activeNote=null;session=null}};
}
