import { useCallback, useEffect, useRef, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import NetInfo from "@react-native-community/netinfo";

/**
 * Offline-friendly loader: shows cached data immediately (stale-while-
 * revalidate), refreshes from the server when online, and reports whether
 * what's on screen came from the cache. Cache keys are per-user.
 */
export function useCachedQuery<T>(cacheKey: string | null, fetcher: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [fromCache, setFromCache] = useState(false);
  const fetchRef = useRef(fetcher);
  fetchRef.current = fetcher;

  const load = useCallback(async () => {
    if (!cacheKey) return;
    setError(null);
    const cached = await AsyncStorage.getItem(cacheKey).catch(() => null);
    if (cached) { setData(JSON.parse(cached) as T); setFromCache(true); setLoading(false); }
    const net = await NetInfo.fetch();
    if (net.isConnected === false) {
      setLoading(false);
      if (!cached) setError("You're offline. Connect to the internet to load this for the first time.");
      return;
    }
    try {
      const fresh = await fetchRef.current();
      setData(fresh);
      setFromCache(false);
      AsyncStorage.setItem(cacheKey, JSON.stringify(fresh)).catch(() => {});
    } catch (e) {
      if (!cached) setError((e as Error).message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }, [cacheKey]);

  useEffect(() => { load(); }, [load]);
  return { data, error, loading, fromCache, reload: load };
}

export function useOnline() {
  const [online, setOnline] = useState(true);
  useEffect(() => NetInfo.addEventListener((s) => setOnline(s.isConnected !== false)), []);
  return online;
}

export async function clearUserCache() {
  const keys = await AsyncStorage.getAllKeys();
  await AsyncStorage.multiRemove(keys.filter((k) => k.startsWith("satdl:")));
}
