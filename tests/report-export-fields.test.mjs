import {test} from 'node:test';import assert from 'node:assert/strict';
import {reportText,createReportHistory} from '../.test-build/reportHistory.mjs';
import {report} from './fixtures/report.mjs';
const sections=['costBreakdown','contractualRisks','missingPositions','underpricedPositions','hiddenCosts'];
test('saved report export retains all intended nested fields but never unexpected row metadata',()=>{
 const value=structuredClone(report),sentinel='UNREVIEWED_PRIVATE_SOURCE';
 for(const key of sections)for(const row of value[key])row.sourceDocument=sentinel;
 value.alternativeOffer.items[0].providerMetadata=sentinel;
 const map=new Map(),store=createReportHistory({getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)});store.load();store.save([value]);
 const reopened=store.load()[0],text=reportText(reopened);assert.equal(reopened.costBreakdown[0].sourceDocument,sentinel,'Persistence is unchanged;this correction is export-only');assert.equal(text.includes(sentinel),false);
 for(const key of sections)for(const row of report[key])for(const [name,v] of Object.entries(row))assert.ok(text.includes(name+': '+v));
 for(const [name,v] of Object.entries(report.alternativeOffer.items[0]))assert.ok(text.includes(name+': '+v));
 assert.ok(text.includes(report.clarificationLetter.body));assert.ok(text.includes(report.executiveSummary));
});
test('unexpected export row getter is not evaluated; intended false/zero and Unicode survive',()=>{
 const value=structuredClone(report);let reads=0;
 for(const key of sections)Object.defineProperty(value[key][0],'unknownExtra',{enumerable:true,get(){reads++;throw Error('Unreviewed getter');}});
 Object.defineProperty(value.alternativeOffer.items[0],'unknownExtra',{enumerable:true,get(){reads++;throw Error('Unreviewed getter');}});
 value.alternativeOffer.items[0].isCorrection=false;value.alternativeOffer.items[0].totalPrice=0;
 const text=reportText(value);assert.equal(reads,0);assert.ok(text.includes('isCorrection: false'));assert.ok(text.includes('totalPrice: 0'));assert.ok(text.includes('Position Ä'));assert.ok(text.includes('Grüße'));
});
