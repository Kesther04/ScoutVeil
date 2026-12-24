/** The access token lives in memory only, so a script injected into the page
 *  can't lift it from storage. The httpOnly refresh cookie restores it. */
let accessToken: string | null = null;
let sessionExpiredListener: (() => void) | null = null;

export function getAccessToken() {
  return accessToken;
}

export function setAccessToken(token: string | null) {
  accessToken = token;
}

export function clearAccessToken() {
  accessToken = null;
}

/** Lets AuthProvider hear about a session that ended mid-use. Returns an
 *  unsubscribe function. */
export function onSessionExpired(listener: () => void) {
  sessionExpiredListener = listener;
  return () => {
    if (sessionExpiredListener === listener) sessionExpiredListener = null;
  };
}

export function notifySessionExpired() {
  sessionExpiredListener?.();
}
