import { useEffect, useRef, useState } from "react";

export const EMAIL = "contact@vincentmay.com";

/**
 * Copies the address. A mail link does nothing on a computer without a mail program, and the
 * address on the homepage is a drawing. Without JavaScript the button is hidden (index.html).
 */
export function CopyMail() {
  const [state, setState] = useState<"" | "done" | "failed">(""),
    timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = async () => {
    let done = true;
    try {
      await navigator.clipboard.writeText(EMAIL);
    } catch {
      done = false; // not allowed here: the address stands next to the button, as text
    }
    setState(done ? "done" : "failed");
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState(""), 2500);
  };
  return (
    <>
      <button type="button" className="copy" onClick={copy}>
        {state === "done" ? "Copied" : state === "failed" ? "Please copy it by hand" : "Copy address"}
      </button>
      <span className="sr" role="status">
        {state === "done" ? "Address copied" : ""}
      </span>
    </>
  );
}
