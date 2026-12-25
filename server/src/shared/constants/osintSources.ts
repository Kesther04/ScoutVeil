/** Every outside service the OSINT scans may talk to. All of them are public
 *  records about a competitor, kept by someone else. Nothing here, and nothing
 *  in modules/osint, connects to a competitor's own servers: no port scans, no
 *  TLS handshakes, no guessing hostnames, no probing. ESLint and
 *  test/passive-osint.test.ts hold the code to that. */
export const OSINT_SOURCES = {
  /** Certificate transparency search. Free up to 10 domain searches an hour. */
  certSpotter: { name: "Cert Spotter", baseUrl: "https://api.certspotter.com" },
  /** Certificate transparency search. Often down or incomplete, so second. */
  crtSh: { name: "crt.sh", baseUrl: "https://crt.sh" },
} as const;

export type OsintSourceKey = keyof typeof OSINT_SOURCES;
