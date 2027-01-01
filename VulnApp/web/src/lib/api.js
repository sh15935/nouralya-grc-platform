import { useCallback, useEffect, useState } from 'react';

export async function api(path, { method = 'GET', body } = {}) {
  let res;
  try {
    res = await fetch('/api' + path, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body && JSON.stringify(body),
    });
  } catch {
    throw new Error('Le serveur ne répond pas. Vérifiez que Docker est lancé.');
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error ?? 'Une erreur est survenue. Réessayez.');
  return data;
}

// Charge une adresse de l'API. path = null suspend le chargement.
export function useApi(path) {
  const [state, setState] = useState({ path: null, data: null, error: null });
  const [version, setVersion] = useState(0);
  useEffect(() => {
    if (!path) return;
    let live = true;
    api(path).then(
      (data) => live && setState({ path, data, error: null }),
      (e) => live && setState({ path, data: null, error: e.message }),
    );
    return () => { live = false; };
  }, [path, version]);
  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const current = state.path === path ? state : { data: null, error: null };
  return { data: current.data, error: current.error, loading: Boolean(path) && !current.data && !current.error, reload };
}
