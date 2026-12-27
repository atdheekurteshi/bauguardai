import {StrictMode, type ReactNode} from 'react';
import {createRoot} from 'react-dom/client';
import {MotionConfig} from 'motion/react';
import type {PublicConfig} from '../server/publicConfig';
import App from './App.tsx';
import LegalPage, {legalKind} from './components/LegalPage';
import {setTokenSource} from './lib/apiFetch';
import './index.css';

const root = createRoot(document.getElementById('root')!);
const show = (content: ReactNode) => root.render(<StrictMode><MotionConfig reducedMotion="user">{content}</MotionConfig></StrictMode>);

async function start() {
  const response = await fetch('/config.json', {signal: AbortSignal.timeout(15_000)});
  if (!response.ok) throw new Error('Configuration unavailable');
  const config = await response.json() as PublicConfig;
  const legal = legalKind(window.location.pathname);
  if (legal) return show(<LegalPage kind={legal} operator={config.operator}/>);
  if (!config.auth) return show(<App/>);
  const {createFirebaseAccount} = await import('./lib/firebaseAccount');
  const account = await createFirebaseAccount(config.auth);
  setTokenSource(() => account.token());
  show(<App account={account}/>);
}

// Never fall back to the demo here: that would hide a signed-in person's account.
start().catch(() => show(
  <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-zinc-50 p-6 text-center text-zinc-900">
    <p role="alert">RiskBau konnte nicht geladen werden. Bitte Internetverbindung prüfen.</p>
    <button type="button" className="min-h-[48px] rounded-xl bg-blue-600 px-6 font-medium text-white" onClick={() => window.location.reload()}>Erneut versuchen</button>
  </main>,
));
