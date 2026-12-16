export function adaptiveReview(card,rating,now=Date.now()){
 const day=86400000, old=Math.max(0,Number(card.interval)||0), ease=Math.min(3.5,Math.max(1.3,Number(card.ease)||2.5)), count=Math.max(0,Number(card.reviews)||0), elapsed=card.lastReview?Math.max(0,(now-card.lastReview)/day):0;
 const late=old?Math.min(old,Math.max(0,elapsed-old)):0;
 let interval=0, nextEase=ease, due=now+600000;
 if(rating==="again"){nextEase=Math.max(1.3,ease-.2);}
 else if(rating==="hard"){interval=Math.max(1,Math.round((old+late*.25)*1.2));nextEase=Math.max(1.3,ease-.15);}
 else if(rating==="good"){interval=old?Math.max(old+1,Math.round((old+late*.5)*ease)):1;}
 else if(rating==="easy"){interval=Math.max(4,Math.round((old+late)*ease*1.3));nextEase=Math.min(3.5,ease+.15);}
 else throw Error("Unknown rating");
 interval=Math.min(3650,interval);if(interval)due=now+interval*day;
 return {...card,interval,ease:nextEase,due,reviews:count+1,lastReview:now,lapses:(Number(card.lapses)||0)+(rating==="again"?1:0),lastRating:rating};
}

export function normalizeAdvanced(s,strict=false){
 const input=s.advanced??{};
 if(!input||typeof input!=="object"||Array.isArray(input)){if(strict)throw Error("Invalid advanced settings");return normalizeAdvanced({})}
 const array=(v,valid,name)=>{if(v===undefined)return [];if(!Array.isArray(v)){if(strict)throw Error("Invalid "+name);return []}return v.filter(x=>{let ok=valid(x);if(!ok&&strict)throw Error("Invalid "+name+" entry");return ok})};
 const reviewLog=array(input.reviewLog,x=>x&&typeof x.card==="string"&&Number.isFinite(x.time)&&["again","hard","good","easy"].includes(x.rating),"review log").slice(-5000);
 const focusLog=array(input.focusLog,x=>x&&Number.isFinite(x.time)&&Number.isFinite(x.minutes)&&x.minutes>=1&&x.minutes<=180,"focus log").slice(-1000);
 const goal=Number(input.goal),limit=Number(input.limit),retention=Number(input.retention);
 const images=array(input.images,x=>x&&typeof x.id==='string'&&safeImage(x.data),'image library');
 return {advanced:{reviewLog,focusLog,images,retention:Number.isFinite(retention)&&retention>=.7&&retention<=.97?retention:.9,goal:Number.isInteger(goal)&&goal>=1&&goal<=500?goal:30,limit:Number.isInteger(limit)&&limit>=1&&limit<=200?limit:50}};
}

export function safeImage(value){return typeof value==="string"&&value.length<=1000000&&/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value)}

export function validMask(m){return m&&["x","y","w","h"].every(k=>Number.isFinite(m[k]))&&m.x>=0&&m.y>=0&&m.w>=.01&&m.h>=.01&&m.x+m.w<=1.000001&&m.y+m.h<=1.000001}

export function makeMask(a,b){
 const clamp=v=>Math.min(1,Math.max(0,v));let x=clamp(Math.min(a.x,b.x)),y=clamp(Math.min(a.y,b.y)),w=clamp(Math.max(a.x,b.x))-x,h=clamp(Math.max(a.y,b.y))-y;
 return {x,y,w,h};
}

export function localDay(time){const d=new Date(time);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-")}

export function studyMetrics(state,now=Date.now(),days=14){
 const cards=state.cards||[],logs=state.advanced?.reviewLog||[],history=state.history||[],today=localDay(now);
 const rows=Array.from({length:days},(_,i)=>{const d=new Date(now);d.setDate(d.getDate()-days+1+i);return {date:localDay(d),reviews:0,correct:0,quizzes:0,focus:0}});
 const map=new Map(rows.map(r=>[r.date,r]));
 for(const e of logs){const r=map.get(localDay(e.time));if(r){r.reviews++;if(e.rating==="good"||e.rating==="easy")r.correct++}}
 for(const e of history){const r=map.get(localDay(e.date));if(r)r.quizzes++}
 for(const e of state.advanced?.focusLog||[]){const r=map.get(localDay(e.time));if(r)r.focus+=e.minutes}
 const reviewed=logs.filter(e=>localDay(e.time)===today).length;let streak=0,active=new Set([...logs.map(e=>localDay(e.time)),...history.map(e=>localDay(e.date)),...(state.advanced?.focusLog||[]).map(e=>localDay(e.time))]);let d=new Date(now);if(!active.has(today))d.setDate(d.getDate()-1);while(active.has(localDay(d))&&streak<3660){streak++;d.setDate(d.getDate()-1)}
 const subjects=(state.folders||[]).map(f=>{const ids=new Set([f.id]);let changed=true;while(changed){changed=false;for(const child of state.folders)if(ids.has(child.parent)&&!ids.has(child.id)){ids.add(child.id);changed=true}}const scoped=cards.filter(c=>ids.has(c.folder));return {id:f.id,name:f.name,total:scoped.length,due:scoped.filter(c=>!c.suspended&&c.due<=now).length,mature:scoped.filter(c=>c.interval>=21).length}});
 return {rows,reviewed,streak,due:cards.filter(c=>!c.suspended&&c.due<=now).length,newCards:cards.filter(c=>!c.reviews&&!c.suspended).length,mature:cards.filter(c=>c.interval>=21).length,subjects,recall:logs.length?Math.round(100*logs.filter(e=>e.rating==="good"||e.rating==="easy").length/logs.length):null};
}

export function prioritizeCards(cards,now=Date.now(),limit=50,mode="due"){
 return cards.filter(c=>!c.suspended&&(mode==="all"||mode==="weak"&&((c.lapses||0)>0||c.lastRating==="again"||c.lastRating==="hard")||mode==="due"&&c.due<=now)).slice().sort((a,b)=>mode==="weak"?(b.lapses||0)-(a.lapses||0)||a.due-b.due:a.due-b.due||Number(!!b.reviews)-Number(!!a.reviews)).slice(0,limit);
}
