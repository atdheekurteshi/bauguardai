import React, {useState, type FormEvent} from 'react';
import {accountError, type Account} from '../lib/account';

/** Legal links on every screen, plus account deletion for signed-in people. */
export default function SiteFooter({account, onDeleted, bottomNav = false}: {account: Account | null; bottomNav?: boolean; onDeleted: (uid: string) => void}) {
  const user = account?.current();
  const [open, setOpen] = useState(false), [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  const remove = async (event: FormEvent) => {
    event.preventDefault();
    if (!account || !user || busy) return;
    setBusy(true); setError(null);
    try { await account.remove(password); onDeleted(user.uid); setOpen(false); }
    catch (failure) { setError(accountError(failure)); }
    finally { setBusy(false); setPassword(''); }
  };
  return (
    <footer className={`border-t border-line bg-paper pt-6 text-base text-soft md:pb-6 print:hidden ${bottomNav ? "pb-[calc(6rem+env(safe-area-inset-bottom))]" : "pb-[calc(1.5rem+env(safe-area-inset-bottom))]"}`}>
      <div className="mx-auto max-w-6xl px-4 sm:px-6"><p className="max-w-[38rem]">Berichte und Antworten erstellt eine KI. Sie ersetzen keine Rechts- oder Fachberatung.</p>
      <nav aria-label="Rechtliches" className="mt-2 flex flex-wrap gap-x-6">
        <a className="inline-flex min-h-[44px] items-center underline" href="/impressum" target="_blank" rel="noopener">Impressum</a>
        <a className="inline-flex min-h-[44px] items-center underline" href="/datenschutz" target="_blank" rel="noopener">Datenschutz</a>
        {user && <button type="button" className="min-h-[44px] underline" onClick={() => { setOpen(!open); setError(null); }}>Konto löschen</button>}
      </nav>
      {user && open && <form onSubmit={remove} className="mt-3 max-w-md space-y-3 border border-pencil p-4 text-ink">
        <p>Dein Konto <strong className="break-words">{user.email}</strong> und der Verlauf in diesem Browser werden endgültig gelöscht.</p>
        <label className="block">Passwort zur Bestätigung
          <input type="password" required value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" className="field mt-1"/>
        </label>
        {error && <p role="alert" className="text-pencil">{error}</p>}
        <button type="submit" disabled={busy} className="btn border-pencil bg-pencil text-paper hover:not-disabled:bg-[#8f1d17]">Konto endgültig löschen</button>
      </form>}</div>
    </footer>
  );
}
