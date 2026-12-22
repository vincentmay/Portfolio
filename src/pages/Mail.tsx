import { useEffect, useRef, useState } from "react";

export const EMAIL = "contact@vincentmay.com";

/** Copies the address, and says for a moment how that went. */
function useCopy() {
  const [state, setState] = useState<"" | "done" | "failed">(""),
    timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = async () => {
    let done = true;
    try {
      await navigator.clipboard.writeText(EMAIL);
    } catch {
      done = false; // not allowed here: the address stands on the page, as text
    }
    setState(done ? "done" : "failed");
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState(""), 2500);
  };
  return [state, copy] as const;
}

/**
 * Copies the address. A mail link does nothing on a computer without a mail program, and the
 * address on the homepage is a drawing. Without JavaScript the button is hidden (index.html).
 */
export function CopyMail() {
  const [state, copy] = useCopy();
  return (
    <>
      <button type="button" className="copy" onClick={copy}>
        {state === "done" ? "Copied" : state === "failed" ? "Please copy it by hand" : "Copy address"}
      </button>
      <span className="sr" role="status">
        {state === "done" ? "Address copied" : state === "failed" ? "Please copy it by hand" : ""}
      </span>
    </>
  );
}

/**
 * For a mail link with nothing beside it: when no mail program came to the front, the address is
 * copied instead, so that the click was not for nothing.
 */
export function useMailLink() {
  const [state, copy] = useCopy(),
    onClick = () => {
      const left = new AbortController(),
        gone = () => left.abort();
      addEventListener("blur", gone, { signal: left.signal });
      setTimeout(() => {
        if (left.signal.aborted) return;
        left.abort();
        void copy();
      }, 900);
    };
  return [state, onClick] as const;
}
