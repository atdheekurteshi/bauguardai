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
    <footer className={`border-t border-zinc-200 bg-white px-6 pt-6 text-center text-sm text-zinc-600 md:pb-6 print:hidden ${bottomNav ? "pb-[calc(6rem+env(safe-area-inset-bottom))]" : "pb-[calc(1.5rem+env(safe-area-inset-bottom))]"}`}>
      <p>KI-Ergebnisse werden automatisch erstellt und ersetzen keine Rechts- oder Fachberatung.</p>
      <nav aria-label="Rechtliches" className="mt-2 flex flex-wrap justify-center gap-x-6">
        <a className="inline-flex min-h-[44px] items-center underline" href="/impressum" target="_blank" rel="noopener">Impressum</a>
        <a className="inline-flex min-h-[44px] items-center underline" href="/datenschutz" target="_blank" rel="noopener">Datenschutz</a>
        {user && <button type="button" className="min-h-[44px] underline" onClick={() => { setOpen(!open); setError(null); }}>Konto löschen</button>}
      </nav>
      {user && open && <form onSubmit={remove} className="mx-auto mt-3 max-w-md space-y-3 rounded-xl border border-red-200 bg-red-50 p-4 text-left text-zinc-900">
        <p>Dein Konto <strong className="break-words">{user.email}</strong> und der Verlauf in diesem Browser werden endgültig gelöscht.</p>
        <label className="block">Passwort zur Bestätigung
          <input type="password" required value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" className="mt-1 block min-h-[44px] w-full rounded-lg border border-zinc-300 bg-white px-3"/>
        </label>
        {error && <p role="alert" className="text-red-800">{error}</p>}
        <button type="submit" disabled={busy} className="min-h-[44px] rounded-lg bg-red-700 px-4 font-medium text-white disabled:opacity-50">Konto endgültig löschen</button>
      </form>}
    </footer>
  );
}
