type TokenSource = () => Promise<string | null>;
let tokenSource: TokenSource | null = null;

/** Set once at start-up when real sign-in is configured. The local demo never sends a token. */
export function setTokenSource(source: TokenSource | null) { tokenSource = source; }

export const apiFetch: typeof fetch = (input, init) => {
  if (!tokenSource) return fetch(input, init);
  return tokenSource().then(token => {
    const headers = new Headers(init?.headers);
    if (token) headers.set('Authorization', `Bearer ${token}`);
    return fetch(input, {...init, headers});
  });
};
