import {adaptiveReview} from './advanced-engine.js';
let fsrsModule=null,loadPromise=null;
export function loadFSRS(){
 if(!loadPromise)loadPromise=import('https://cdn.jsdelivr.net/npm/ts-fsrs@5.4.1/dist/index.mjs').then(m=>{if(!m.fsrs||!m.createEmptyCard||!m.Rating)throw Error('FSRS module unavailable');fsrsModule=m;return true}).catch(()=>{loadPromise=null;return false});
 return loadPromise;
}
export function fsrsReady(){return !!fsrsModule}
export function scheduleCard(card,rating,now=Date.now(),retention=.9){
 if(!fsrsModule)return {...adaptiveReview(card,rating,now),fsrs:null,scheduler:'adaptive fallback'};
 const {fsrs,createEmptyCard,Rating}=fsrsModule, date=new Date(now), grades={again:Rating.Again,hard:Rating.Hard,good:Rating.Good,easy:Rating.Easy};
 if(!(rating in grades))throw Error('Unknown rating');
 let old=card.fsrs; if(old&&(!Number.isFinite(Date.parse(old.due))||!Number.isFinite(old.stability)||!Number.isFinite(old.difficulty)||!Number.isInteger(old.state)||old.state<0||old.state>3))old=null;
 // Legacy cards retain their previous due dates until their first FSRS review.
 let input=old?{...old,due:new Date(old.due),last_review:old.last_review?new Date(old.last_review):undefined}:createEmptyCard(date);
 const result=fsrs({request_retention:Math.max(.7,Math.min(.97,retention)),enable_fuzz:false}).next(input,date,grades[rating]).card;
 const due=new Date(result.due).getTime();
 if(!Number.isFinite(due))throw Error('Invalid FSRS schedule');
 return {...card,fsrs:result,scheduler:'FSRS-6',due,interval:Math.max(0,(due-now)/86400000),reviews:(Number(card.reviews)||0)+1,lastReview:now,lapses:(Number(card.lapses)||0)+(rating==='again'?1:0),lastRating:rating};
}
export function intervalLabel(card,now=Date.now()){const minutes=Math.max(1,Math.round((card.due-now)/60000));return minutes<60?minutes+'m':minutes<1440?Math.round(minutes/60)+'h':Math.round(minutes/1440)+'d'}
