import { useCallback, useEffect, useState } from "react";
import { ApiError } from "../../../services/http";
import { useAsyncData } from "../../../shared/hooks/useAsyncData";
import { aiApi } from "../api";

const POLL_MS = 4_000;
/** The language model's limits can slow a long list down, but not forever. */
const GIVE_UP_MS = 4 * 60_000;

/** One digest issue, and a way to ask for a new one. */
export function useWeeklyDigest(periodEnd: string, onCreated: (periodEnd: string) => void) {
  const load = useCallback(() => aiApi.getDigestIssue(periodEnd || undefined), [periodEnd]);
  const {
    data: issue,
    refetch,
    ...rest
  } = useAsyncData(load, "Couldn't load the digest. Try again.");
  const [expected, setExpected] = useState<{ periodEnd: string; count: number } | null>(null);
  const [isStarting, setIsStarting] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const written = expected && issue?.periodEnd === expected.periodEnd ? issue.digests.length : 0;
  const isWriting = expected !== null && written < expected.count;

  // Digests arrive one by one while they're being written
  useEffect(() => {
    if (!isWriting) return;
    const poll = setInterval(refetch, POLL_MS);
    const giveUp = setTimeout(() => {
      setExpected(null);
      setCreateError("This is taking longer than usual. Come back in a few minutes.");
    }, GIVE_UP_MS);
    return () => {
      clearInterval(poll);
      clearTimeout(giveUp);
    };
  }, [isWriting, refetch]);

  const create = async () => {
    setIsStarting(true);
    setCreateError(null);
    try {
      const started = await aiApi.createDigest();
      setExpected(started);
      onCreated(started.periodEnd);
    } catch (error) {
      setCreateError(
        error instanceof ApiError ? error.message : "Couldn't start the digest. Try again."
      );
    } finally {
      setIsStarting(false);
    }
  };

  return {
    issue,
    refetch,
    ...rest,
    create,
    createError,
    isStarting,
    progress: isWriting ? { written, count: expected.count } : null,
  };
}
