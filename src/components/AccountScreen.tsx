import React, {useState, type FormEvent} from 'react';
import {accountError, type Account} from '../lib/account';

const MIN_PASSWORD = 10;
const field = 'mt-1 block w-full min-h-[48px] rounded-xl border border-zinc-300 px-4 focus:outline-none focus:ring-2 focus:ring-blue-600';
const primary = 'w-full min-h-[48px] rounded-xl bg-blue-600 px-5 font-medium text-white hover:bg-blue-700 disabled:opacity-50';
const link = 'min-h-[44px] font-medium text-blue-700 underline';

type Mode = 'signIn' | 'register' | 'reset';
const titles: Record<Mode, string> = {signIn: 'Anmelden', register: 'Konto erstellen', reset: 'Passwort zurücksetzen'};

export default function AccountScreen({account, onBack}: {account: Account; onBack: () => void}) {
  const [mode, setMode] = useState<Mode>('signIn');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const waiting = account.current();

  const run = async (work: () => Promise<string | void>) => {
    if (busy) return;
    setBusy(true); setError(null); setNotice(null);
    try { setNotice((await work()) || null); }
    catch (failure) { setError(accountError(failure)); }
    finally { setBusy(false); }
  };
  const change = (next: Mode) => { setMode(next); setPassword(''); setError(null); setNotice(null); };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const address = email.trim();
    if (mode === 'register' && password.length < MIN_PASSWORD) { setError(`Bitte ein Passwort mit mindestens ${MIN_PASSWORD} Zeichen wählen.`); return; }
    void run(async () => {
      if (mode === 'signIn') await account.signIn(address, password);
      else if (mode === 'register') await account.register({email: address, password, companyName: companyName.trim()});
      else { await account.resetPassword(address); return 'Falls es ein Konto mit dieser Adresse gibt, ist eine E-Mail mit einem Link unterwegs.'; }
    });
  };

  const feedback = <>
    {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">{error}</p>}
    {notice && <p role="status" className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-blue-900">{notice}</p>}
  </>;

  return (
    <main className="flex min-h-[80vh] flex-col items-center justify-center bg-zinc-50 p-4 sm:p-6 text-zinc-900">
      <section className="w-full max-w-md space-y-5 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-8">
        <button type="button" onClick={onBack} className={link}>Zurück zur Startseite</button>
        {waiting && !waiting.verified ? <>
          <h1 className="text-2xl font-semibold">E-Mail-Adresse bestätigen</h1>
          <p>Wir haben einen Link an <strong className="break-words">{waiting.email}</strong> geschickt. Öffne ihn und komm dann hierher zurück. Sieh auch im Spam-Ordner nach.</p>
          {feedback}
          <button type="button" disabled={busy} className={primary} onClick={() => void run(async () => {
            await account.refresh();
            if (!account.current()?.verified) return 'Die Adresse ist noch nicht bestätigt. Bitte zuerst den Link in der E-Mail öffnen.';
          })}>Ich habe bestätigt</button>
          <div className="flex flex-wrap justify-between gap-3">
            <button type="button" disabled={busy} className={link} onClick={() => void run(async () => { await account.resendVerification(); return 'E-Mail wurde erneut gesendet.'; })}>E-Mail erneut senden</button>
            <button type="button" disabled={busy} className={link} onClick={() => void run(() => account.signOut())}>Anderes Konto verwenden</button>
          </div>
        </> : <>
          <h1 className="text-2xl font-semibold">{titles[mode]}</h1>
          <form onSubmit={submit} className="space-y-4">
            {mode === 'register' && <label className="block">Firmenname
              <input className={field} value={companyName} onChange={e => setCompanyName(e.target.value)} required maxLength={80} pattern=".*\S.*" autoComplete="organization"/>
            </label>}
            <label className="block">E-Mail-Adresse
              <input className={field} type="email" value={email} onChange={e => setEmail(e.target.value)} required maxLength={254} autoComplete="email"/>
            </label>
            {mode !== 'reset' && <label className="block">Passwort
              <input className={field} type="password" value={password} onChange={e => setPassword(e.target.value)} required maxLength={128} autoComplete={mode === 'register' ? 'new-password' : 'current-password'}/>
              {mode === 'register' && <span className="text-sm text-zinc-500">Mindestens {MIN_PASSWORD} Zeichen</span>}
            </label>}
            {mode === 'register' && <label className="flex items-start gap-3 text-sm">
              <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0" checked={accepted} onChange={e => setAccepted(e.target.checked)} required/>
              <span>Ich habe die <a className="underline" href="/datenschutz" target="_blank" rel="noopener">Datenschutzerklärung</a> gelesen. Mir ist bekannt, dass KI-Ergebnisse fachlich geprüft werden müssen.</span>
            </label>}
            {feedback}
            <button type="submit" disabled={busy} className={primary}>{busy ? 'Bitte warten…' : mode === 'reset' ? 'Link anfordern' : titles[mode]}</button>
          </form>
          <div className="flex flex-wrap justify-between gap-3">
            {mode !== 'signIn' && <button type="button" className={link} onClick={() => change('signIn')}>Zur Anmeldung</button>}
            {mode !== 'register' && <button type="button" className={link} onClick={() => change('register')}>Neues Konto erstellen</button>}
            {mode === 'signIn' && <button type="button" className={link} onClick={() => change('reset')}>Passwort vergessen?</button>}
          </div>
        </>}
      </section>
    </main>
  );
}
