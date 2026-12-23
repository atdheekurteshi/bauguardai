import {report} from './fixtures/report.mjs';
import React from 'react';import {renderToStaticMarkup} from 'react-dom/server';import {test} from 'node:test';import assert from 'node:assert/strict';import Dashboard from '../src/components/Dashboard';import {createReportClipboardGate} from '../src/lib/reportActions';
test('actual initial Dashboard renders local-demo disclosure with no invented tool/copy success',()=>{const html=renderToStaticMarkup(<Dashboard user={{email:'fixture@example.test',companyName:'Fixture',companyType:'Baumeister',subscriptionPlan:'Free'}} analysisPending={false} clipboardGate={createReportClipboardGate()} onLogout={()=>{}} onSelectReport={()=>{}} onAnalyzeStart={async()=>{throw Error('unused');}} history={[]} onClearHistory={()=>{}} onDeleteHistoryItem={()=>{}}/>);assert.match(html,/Fixture/);assert.doesNotMatch(html,/Kopiert!|Anfrage läuft|Text wird kopiert/);});
test('actual Dashboard pending analysis exposes a named touch-sized cancel action without claiming provider progress',()=>{const html=renderToStaticMarkup(<Dashboard user={{email:'fixture@example.test',companyName:'Fixture',companyType:'Baumeister',subscriptionPlan:'Free'}} analysisPending onCancelAnalysis={()=>{}} onLogout={()=>{}} onSelectReport={()=>{}} onAnalyzeStart={async()=>{throw Error('unused');}} history={[]} onClearHistory={()=>{}} onDeleteHistoryItem={()=>{}}/>);assert.match(html,/Warten auf Analyse beenden/);assert.match(html,/min-h-\[44px\]/);assert.doesNotMatch(html,/wir suchen nach Risiken/);});
test('actual history view offers named manual refresh for empty and pending histories',()=>{for(const pending of [false,true]){const html=renderToStaticMarkup(<Dashboard user={{email:'fixture@example.test',companyName:'Fixture',companyType:'Baumeister',subscriptionPlan:'Free'}} returnReportId="missing-fixture" analysisPending={pending} onReloadHistory={()=>{}} onLogout={()=>{}} onSelectReport={()=>{}} onAnalyzeStart={async()=>{throw Error('unused');}} history={[]} onClearHistory={()=>{}} onDeleteHistoryItem={()=>{}}/>);assert.match(html,/<button[^>]*min-h-\[44px\][^>]*>Verlauf prüfen<\/button>/);if(pending)assert.match(html,/<button[^>]*disabled=""[^>]*>Verlauf prüfen<\/button>/);else assert.doesNotMatch(html,/<button[^>]*disabled=""[^>]*>Verlauf prüfen<\/button>/);}});

test('history renders a retry state instead of empty or cached report controls after failed read', () => {
 const props: React.ComponentProps<typeof Dashboard> = {
  user:{email:'fixture@example.test',companyName:'Fixture',companyType:'Baumeister',subscriptionPlan:'Free'},
  returnReportId:'history', analysisPending:false, history:[], onReloadHistory:()=>{},
  onLogout:()=>{}, onSelectReport:()=>{}, onAnalyzeStart:async()=>{throw Error('unused');},
  onClearHistory:()=>{}, onDeleteHistoryItem:()=>{},
 };
 for (const history of [[], [report]]) {
  const unavailable = renderToStaticMarkup(<Dashboard {...props} history={history} historyReadable={false}/>);
  assert.match(unavailable, /Verlauf gerade nicht verfügbar/);
  assert.match(unavailable, /<button(?![^>]*disabled)[^>]*>Verlauf prüfen<\/button>/);
  assert.doesNotMatch(unavailable, /Hier ist es noch leer|Bericht öffnen:|Bericht löschen:|Alle Einträge löschen/);
 }
 assert.match(renderToStaticMarkup(<Dashboard {...props} historyReadable/>), /Hier ist es noch leer/);
 const recovered = renderToStaticMarkup(<Dashboard {...props} history={[report]} historyReadable/>);
 assert.match(recovered, /Bericht öffnen:|Bericht löschen:/);
 assert.match(recovered, /Alle Einträge löschen/);
});
