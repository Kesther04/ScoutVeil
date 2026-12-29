import { useEffect, useRef, useState } from "react";

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential: string }) => void;
          }) => void;
          prompt: () => void;
          renderButton: (parent: HTMLElement, options: Record<string, unknown>) => void;
        };
      };
    };
  }
}

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;
const SCRIPT_SRC = "https://accounts.google.com/gsi/client";

let scriptPromise: Promise<void> | null = null;

function loadGoogleScript(): Promise<void> {
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise((resolve, reject) => {
    if (document.querySelector(`script[src="${SCRIPT_SRC}"]`)) {
      resolve();
      return;
    }
    const script = document.createElement("script");
    script.src = SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Couldn't load Google's sign-in script."));
    document.head.appendChild(script);
  });
  return scriptPromise;
}

function GoogleLogo() {
  return (
    <svg viewBox="0 0 48 48" className="h-4.5 w-4.5">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

interface GoogleButtonProps {
  onCredential: (credential: string) => void;
  onError?: (message: string) => void;
  disabled?: boolean;
}

/** Google only hands out ID tokens through the button it draws itself, which
 *  can't be styled. So that one lies invisibly on top and takes the click,
 *  and what people see underneath is ours. */
export default function GoogleButton({ onCredential, onError, disabled }: GoogleButtonProps) {
  const buttonHostRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return;

    let cancelled = false;

    loadGoogleScript()
      .then(() => {
        if (cancelled || !window.google || !buttonHostRef.current) return;
        window.google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: (response) => onCredential(response.credential),
        });
        window.google.accounts.id.renderButton(buttonHostRef.current, {
          size: "large",
          width: buttonHostRef.current.offsetWidth || 360,
          text: "continue_with",
        });
        setStatus("ready");
      })
      .catch((err: Error) => {
        if (cancelled) return;
        setStatus("failed");
        onError?.(err.message);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!GOOGLE_CLIENT_ID) return null;

  const isUnavailable = disabled || status === "failed";

  return (
    <div
      className={`group relative h-10 w-full overflow-hidden rounded-full ${
        isUnavailable ? "pointer-events-none opacity-50" : ""
      }`}
    >
      {/* Hidden from screen readers, which get Google's button instead */}
      <div
        aria-hidden="true"
        className="absolute inset-0 flex items-center justify-center gap-3 rounded-full border border-white/12 bg-white/5 text-sm font-medium text-[#E4E2ED] transition-colors group-hover:border-white/25 group-hover:bg-white/10 group-focus-within:border-[#E8A64A]"
      >
        {status === "loading" ? (
          <span className="h-4.5 w-4.5 rounded-full border-2 border-[#565A72] border-t-transparent animate-spin" />
        ) : (
          <GoogleLogo />
        )}
        Continue with Google
      </div>
      {/* Not opacity-0: Chrome drops clicks on another site's frame when it's fully transparent */}
      <div ref={buttonHostRef} inert={isUnavailable} className="absolute inset-0 opacity-[0.01]" />
    </div>
  );
}
