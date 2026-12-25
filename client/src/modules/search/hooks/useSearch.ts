import { useCallback, useEffect, useState } from "react";
import { getErrorMessage } from "../../../services/http";
import { useDebounce } from "../../../shared/hooks/useDebounce";
import { searchApi } from "../api";
import type { SearchResults } from "../types";

export const MIN_SEARCH_LENGTH = 2;

type Answer = { query: string; results: SearchResults | null; error: string | null };

/** Searches as you type. The previous results stay until the new ones are in,
 *  so the list doesn't blink with every letter; `isCurrent` tells them apart. */
export function useSearch(text: string) {
  const query = text.trim();
  const settled = useDebounce(query);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (settled.length < MIN_SEARCH_LENGTH) return;
    let isLatest = true;
    searchApi.search(settled).then(
      (results) => {
        if (isLatest) setAnswer({ query: settled, results, error: null });
      },
      (error) => {
        if (isLatest) setAnswer({ query: settled, results: null, error: getErrorMessage(error) });
      }
    );
    return () => {
      isLatest = false;
    };
  }, [settled, attempt]);

  const retry = useCallback(() => {
    setAnswer(null);
    setAttempt((value) => value + 1);
  }, []);

  return {
    results: answer?.results ?? null,
    error: answer?.error ?? null,
    isCurrent: answer?.query === query,
    retry,
  };
}
