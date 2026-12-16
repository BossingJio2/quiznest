export function parseCards(body){
 const out=[];
 for(const raw of String(body).split(/\r?\n/)){
  const line=raw.trim().replace(/^[-*]\s+/,"");
  const m=line.match(/^(.+?)\s*(<<>>|<->|>>|::)\s*(.+)$/);
  if(m){out.push({front:m[1].trim(),back:m[3].trim(),kind:"Basic"});if(m[2]==="<<>>"||m[2]==="<->")out.push({front:m[3].trim(),back:m[1].trim(),kind:"Reverse"});continue}
  for(const match of line.matchAll(/\{\{([^{}]+)\}\}/g)){
   out.push({front:line.slice(0,match.index).replace(/\{\{([^{}]+)\}\}/g,"$1")+"[…]"+line.slice(match.index+match[0].length).replace(/\{\{([^{}]+)\}\}/g,"$1"),back:match[1],kind:"Cloze"});
  }
 }
 return out.filter(c=>c.front&&c.back);
}

export function rateCard(card,rating,now=Date.now()){
 const day=86400000, old=Math.max(0,Number(card.interval)||0), ease=Math.max(1.3,Number(card.ease)||2.5);
 let interval,nextEase=ease,due;
 if(rating==="again"){interval=0;nextEase=Math.max(1.3,ease-.2);due=now+600000}
 else if(rating==="hard"){interval=Math.max(1,Math.round(old*1.2));nextEase=Math.max(1.3,ease-.15);due=now+interval*day}
 else if(rating==="easy"){interval=Math.max(4,Math.round(old*ease*1.3));nextEase=ease+.15;due=now+interval*day}
 else{interval=old?Math.max(old+1,Math.round(old*ease)):1;due=now+interval*day}
 return {...card,interval,ease:nextEase,due,reviews:(card.reviews||0)+1,lastReview:now};
}

export function normalizeStudy(s,strict=false){
 const fields={notes:["id","title","body"],cards:["id","front","back","kind"],exams:["id","title","date"]};
 const result={};
 for(const [key,required] of Object.entries(fields)){
  const input=s[key]??[];
  if(!Array.isArray(input)){if(strict)throw Error("Invalid "+key+" backup");result[key]=[];continue}
  const ids=new Set();
  result[key]=input.filter(x=>{
   const valid=x&&required.every(k=>typeof x[k]==="string")&&!ids.has(x.id)&&(key!=="cards"||Number.isFinite(x.due)&&Number.isFinite(x.interval)&&Number.isFinite(x.ease))&&(key!=="exams"||/^\d{4}-\d{2}-\d{2}$/.test(x.date)&&Number.isFinite(Date.parse(x.date)));
   if(!valid&&strict)throw Error("Invalid "+key+" backup");if(valid)ids.add(x.id);return valid;
  }).map(x=>({...x,folder:typeof x.folder==="string"?x.folder:null}));
 }
 return result;
}

export function studyScope(card,folder,folderSet){return !folder||folderSet.has(card.folder)}

export function sourceCards(pages,limit=100){
 const results=[],seen=new Set();
 for(const p of pages||[]){
  for(const raw of String(p.text||"").split(/\r?\n+|(?<=[.!?])\s+(?=[A-Z])/)){
   const line=raw.trim().replace(/^[-•*]\s+/,"");
   const match=line.match(/^([A-Za-z][\w ()/,'’\-]{1,65}?)\s*(?::|\s[–—-]\s|\s(?:is defined as|refers to|means|is a|is an|is the|are the)\s)\s*(.{12,})$/i);
   if(!match||match[1].split(/\s+/).length>10||match[2].split(/\s+/).length<3||line.length>420)continue;
   const front=match[1].trim(),back=match[2].trim(),key=front.toLowerCase()+"\0"+back.toLowerCase();if(seen.has(key))continue;seen.add(key);
   results.push({front,back,kind:"Source definition",page:p.page});if(results.length>=limit)return results;
  }
 }
 return results;
}
