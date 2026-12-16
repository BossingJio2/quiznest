import test from 'node:test';
import assert from 'node:assert/strict';
import {parseCards,rateCard,normalizeStudy,sourceCards} from '../study-engine.js';
test('basic and reverse cards',()=>{assert.equal(parseCards('A >> B').length,1);assert.equal(parseCards('A <<>> B').length,2)});
test('cloze card',()=>assert.deepEqual(parseCards('The {{heart}} pumps blood.'),[{front:'The […] pumps blood.',back:'heart',kind:'Cloze'}]));
test('review ratings',()=>{const c={interval:0,ease:2.5};assert.equal(rateCard(c,'again',0).due,600000);assert.equal(rateCard(c,'good',0).due,86400000);assert.equal(rateCard(c,'easy',0).interval,4);assert.equal(rateCard({...c,interval:5},'hard',0).interval,6)});
test('legacy and invalid backups',()=>{assert.deepEqual(normalizeStudy({}),{notes:[],cards:[],exams:[]});assert.throws(()=>normalizeStudy({cards:[{}]},true))});
test('PDF source definition retains page',()=>{const cards=sourceCards([{page:3,text:'Nephron: The functional unit of the kidney that filters blood.'}]);assert.equal(cards.length,1);assert.equal(cards[0].front,'Nephron');assert.equal(cards[0].page,3)});
