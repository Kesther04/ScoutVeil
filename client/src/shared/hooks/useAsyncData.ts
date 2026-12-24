import { useCallback, useEffect, useState } from "react";

type Result<T> = {
  /** The `load` function this result came from. */
  source: () => Promise<T>;
  data: T | null;
  error: string | null;
};

/** Loads data when the component mounts and whenever `load` changes. Pass a
 *  memoized `load` (useCallback). Late responses for an older `load` are
 *  dropped, and `refetch` keeps showing the current data while it runs. */
export function useAsyncData<T>(load: () => Promise<T>, errorMessage: string) {
  const [result, setResult] = useState<Result<T> | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let isCurrent = true;
    load().then(
      (data) => {
        if (isCurrent) setResult({ source: load, data, error: null });
      },
      () => {
        if (!isCurrent) return;
        // A failed refetch keeps what's already on screen.
        setResult((previous) =>
          previous?.source === load && previous.data !== null
            ? previous
            : { source: load, data: null, error: errorMessage }
        );
      }
    );
    return () => {
      isCurrent = false;
    };
  }, [load, errorMessage, version]);

  const refetch = useCallback(() => setVersion((v) => v + 1), []);
  const current = result?.source === load ? result : null;

  return {
    data: current?.data ?? null,
    error: current?.error ?? null,
    isLoading: current === null,
    refetch,
  };
}
