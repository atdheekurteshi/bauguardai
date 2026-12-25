import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {report} from './fixtures/report.mjs';

// Run the actual Dashboard handlers with explicit hook/element and transport doubles.
// This is not React mounting, browser events, layout or device acceptance.
const code=(await build({entryPoints:['src/components/AnalysisReport.tsx'],write:false,bundle:true,format:'cjs',platform:'node',packages:'external'})).outputFiles[0].text;
function fixture(){
 let cursor=0,tree,writes=0,calls=0,cancels=0;const slots=[],effects=[],waits=[],selected=[];
 const React={createElement:(type,props,...children)=>({type,props:{...props,children:children.flat(Infinity)}}),Fragment:'Fragment',useState(init){const i=cursor++;if(!(i in slots))slots[i]=typeof init==='function'?init():init;return[slots[i],v=>{writes++;slots[i]=typeof v==='function'?v(slots[i]):v;}];},useRef(value){const i=cursor++;if(!(i in slots))slots[i]={current:value};return slots[i];},useLayoutEffect(fn){effects.push(fn);},useEffect(fn,deps){const i=cursor++;if(!(i in slots)||deps.some((v,n)=>v!==slots[i].deps[n])){const old=slots[i];slots[i]={deps,cleanup:old?.cleanup};effects.push(()=>{old?.cleanup?.();slots[i].cleanup=fn();});}}};
 const mod={exports:{}};new Function('require','module','exports',code)(name=>name==='react'?React:name==='react/jsx-runtime'?{jsx:(t,p)=>React.createElement(t,p,p.children),jsxs:(t,p)=>React.createElement(t,p,p.children)}:name==='motion/react'?{motion:new Proxy({},{get:(_,name)=>'motion-'+String(name)}),AnimatePresence:'AnimatePresence'}:name==='lucide-react'?new Proxy({},{get:(_,name)=>'icon-'+String(name)}):assert.fail(name),mod,mod.exports);
 const props={report,onBack(){}};
 globalThis.fetch=(_url,init)=>{calls++;return new Promise((resolve,reject)=>waits.push({resolve,reject,signal:init.signal}));};
 const nodes=n=>!n||typeof n!=='object'?[]:[n,...(n.props?.children??[]).flatMap(nodes)];const text=n=>typeof n==='string'?n:(n?.props?.children??[]).map(text).join('');
 const h={props,waits,selected,render(){cursor=0;tree=mod.exports.default(props);effects.splice(0).forEach(fn=>fn());},button(label){const node=nodes(tree).find(n=>n.type==='button'&&text(n)===label);assert.ok(node,label);return node.props;},text:()=>text(tree),exit(){for(const slot of slots)slot?.cleanup?.();},get calls(){return calls;},get cancels(){return cancels;},get writes(){return writes;}};
 h.input=()=>nodes(tree).find(n=>n.type==='input'&&n.props.placeholder?.includes('Frage')).props;h.render();h.render();return h;
}

test('actual report old Cancel cannot stop a later chat retry; current Cancel remains usable',async()=>{
 const h=fixture();h.input().onChange({target:{value:'Kept question'}});h.render();
 const first=h.button('Senden').onClick();h.render();const old=h.button('Antwortanfrage abbrechen').onClick;old();h.render();
 const next=h.button('Senden').onClick();h.render();old();assert.equal(h.waits[1].signal.aborted,false);
 h.button('Antwortanfrage abbrechen').onClick();assert.equal(h.waits[1].signal.aborted,true);
 h.waits[0].resolve(Response.json({replyText:'late first'}));h.waits[1].resolve(Response.json({replyText:'late second'}));await Promise.all([first,next]);h.render();assert.equal(h.input().value,'Kept question');assert.doesNotMatch(h.text(),/late first|late second/);
});
test('actual report exited Send, field and TXT callbacks do not request or write state',async()=>{
 const h=fixture(),field=h.input().onChange,send=h.button('Senden').onClick,download=h.button('TXT herunterladen').onClick;
 h.exit();const before=h.writes;field({target:{value:'late field'}});await send();download();assert.equal(h.calls,0);assert.equal(h.writes,before);
});
test('actual report earlier source controls cannot send, change question or export the replacement report',async()=>{
 const h=fixture();h.input().onChange({target:{value:'Old source question'}});h.render();const send=h.button('Senden').onClick,field=h.input().onChange,download=h.button('TXT herunterladen').onClick;
 h.props.report={...report,id:'second',documentName:'Second.txt'};h.render();h.render();const before=h.writes;field({target:{value:'late'}});const stale=send();h.waits[0]?.resolve(Response.json({replyText:'Old answer'}));await stale;download();assert.equal(h.calls,0);assert.equal(h.writes,before);assert.equal(h.input().value,'');
 h.input().onChange({target:{value:'Current question'}});h.render();const current=h.button('Senden').onClick();assert.equal(h.calls,1);h.waits[0].resolve(Response.json({replyText:'Current answer'}));await current;h.render();assert.match(h.text(),/Current answer/);
});
