// Pure, local text parsing. Never invent an answer key for imported questions.
export const uid=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
export const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const clean=s=>String(s||'').replace(/\s+/g,' ').trim();
const unique=a=>[...new Set(a.map(clean).filter(Boolean))];
export function parseMCQ(pages){
 let all=pages.map(p=>p.text).join('\n'),keys={},keyStart=all.search(/^\s*(?:answer\s*key|correct\s*answers|answers\s*key)\s*:?[ \t]*$/im);
 if(keyStart>=0){let tail=all.slice(keyStart);for(let m of tail.matchAll(/(?:^|[\s,;])(?:Q\s*)?(\d{1,4})\s*[.)\-:]?\s*([A-H])(?=$|[\s,;.)])/gim))keys[Number(m[1])]=m[2].toUpperCase()}
 let results=[],q=null,offset=0;
 const finish=()=>{if(q&&q.options.length>=2){let labels=q.options.map(x=>x.label),correct=q.answer||keys[q.num];let index=labels.indexOf(correct);results.push({id:uid(),prompt:clean(q.prompt),options:q.options.map(x=>clean(x.text)),correct:index,explanation:clean(q.explanation),page:q.page,source:clean(q.raw.join(' ')),bookmarked:false})}q=null};
 for(let p of pages){let lines=p.text.split(/\r?\n/);for(let line of lines){let pos=offset;offset+=line.length+1;if(keyStart>=0&&pos>=keyStart)continue;line=line.trim();if(!line)continue;
  let start=line.match(/^(?:(?:question|q)\s*)?(\d{1,4})\s*[.):\-]\s*(.+)/i),opt=line.match(/^\(?([A-H])\s*[).:\-]\s*(.+)/i),ans=line.match(/^(?:correct\s+answer|answer|ans)\s*[:.\-]\s*\(?([A-H])\b/i),exp=line.match(/^(?:explanation|rationale)\s*[:.\-]\s*(.*)/i);
  if(start){finish();q={num:+start[1],prompt:start[2],options:[],page:p.page,raw:[line]};continue}
  if(!q)continue;q.raw.push(line);
  if(ans){q.answer=ans[1].toUpperCase();continue}if(exp){q.explanation=exp[1];continue}
  if(opt){q.options.push({label:opt[1].toUpperCase(),text:opt[2]});continue}
  if(q.explanation!==undefined)q.explanation+=' '+line;else if(q.options.length&&!q.answer)q.options.at(-1).text+=' '+line;else if(!q.options.length)q.prompt+=' '+line;
 }}finish();return results;
}
export function generateMCQ(pages,limit=30){
 let facts=[];
 for(let p of pages){let chunks=p.text.split(/\n+|(?<=[.!?])\s+(?=[A-Z])/);for(let raw of chunks){let s=clean(raw);if(s.length<25||s.length>420||/^(?:page\s+\d+|https?:|\d+[.)]|[A-H][.)])/i.test(s))continue;
 let m=s.match(/^([A-Za-z][\w ()/,'’\-]{1,65}?)\s*(?::|\s[–—-]\s|\s(?:is defined as|refers to|means|is a|is an|is the|are the|are)\s)\s*(.{12,})$/i);
 if(m){let term=clean(m[1]),def=clean(m[2]);if(term.split(' ').length<=10&&def.split(' ').length>=3)facts.push({term,def,page:p.page,source:s})}
 }}
 let seen=new Set();facts=facts.filter(f=>{let k=f.term.toLowerCase();if(seen.has(k))return false;seen.add(k);return true});
 let terms=unique(facts.map(f=>f.term));let qs=[];
 for(let f of facts){let distractors=shuffle(terms.filter(t=>t.toLowerCase()!==f.term.toLowerCase()&&!f.def.toLowerCase().includes(t.toLowerCase()))).slice(0,3);if(distractors.length<3)continue;let options=shuffle([f.term,...distractors]);qs.push({id:uid(),prompt:'Which term matches this description? '+f.def,options,correct:options.indexOf(f.term),explanation:f.source,page:f.page,source:f.source,bookmarked:false})}
 // For ordinary prose, use a verbatim cloze with source-derived word choices.
 let sentences=[];for(let p of pages){for(let s of p.text.replace(/\n/g,' ').split(/(?<=[.!?])\s+/)){s=clean(s);if(s.length>=55&&s.length<=330&&s.split(' ').length>=9)sentences.push({s,page:p.page})}}
 const stop=new Set('about above after again against almost along already also among another around because before being between both could during either every first following further general great however including instead itself many might more most much must never other others often only over people rather really same should since some still such than that their them then there these they thing those through under until upon using very which while with within without would where when what were will have having been from into'.split(' '));
 const words=s=>[...s.matchAll(/\b[A-Za-z][A-Za-z-]{4,}\b/g)].map(m=>m[0]).filter(w=>!stop.has(w.toLowerCase()));let pool=unique(sentences.flatMap(x=>words(x.s)).map(w=>w.toLowerCase()));
 for(let {s,page} of sentences){if(qs.length>=limit)break;let choices=words(s).filter(w=>s.toLowerCase().split(w.toLowerCase()).length===2);choices.sort((a,b)=>b.length-a.length);let answer=choices[0];if(!answer)continue;let ds=shuffle(pool.filter(w=>w!==answer.toLowerCase()&&!s.toLowerCase().includes(w)&&Math.abs(w.length-answer.length)<=4)).slice(0,3);if(ds.length<3)continue;let options=shuffle([answer.toLowerCase(),...ds]);qs.push({id:uid(),prompt:'Complete the source statement: '+s.replace(answer,'_____'),options,correct:options.indexOf(answer.toLowerCase()),explanation:s,page,source:s,bookmarked:false})}
 return qs.slice(0,limit);
}
export function buildQuestions(pages,mode='auto',limit=30){let parsed=parseMCQ(pages);return mode==='existing'||(mode==='auto'&&parsed.length)?parsed.slice(0,limit):generateMCQ(pages,limit)}
