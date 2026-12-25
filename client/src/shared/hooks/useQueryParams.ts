import { useCallback } from "react";
import { useSearchParams } from "react-router-dom";

/** Reads and writes filters in the page's address, so a filtered view can be
 *  bookmarked, shared and reached with the back button. An empty value
 *  removes the parameter. */
export function useQueryParams() {
  const [params, setSearchParams] = useSearchParams();

  const setParams = useCallback(
    (updates: Record<string, string>) => {
      setSearchParams(
        (current) => {
          const next = new URLSearchParams(current);
          for (const [key, value] of Object.entries(updates)) {
            if (value) next.set(key, value);
            else next.delete(key);
          }
          return next;
        },
        { replace: true }
      );
    },
    [setSearchParams]
  );

  return { params, setParams };
}
