/** How long before a picture is due it is asked for, in milliseconds: a timer comes a little late, and a picture only after that. */
const EARLY = 9;

/**
 * A loop in step with the screen that only asks for the pictures it needs: asking for one and doing nothing
 * with it still wakes up the whole page, up to 144 times a second. `frame` draws, and says when it needs the
 * next one (in the past: as soon as there is one), or nothing, and then it rests. It may be called a little
 * before that. What this gives back wakes it up: `frame` gets the next picture there is.
 */
export function pace(frame: (now: number) => number | undefined) {
  let timer = 0,
    asked = false;
  const next = () => {
    clearTimeout(timer);
    if (asked) return;
    asked = true;
    requestAnimationFrame((now) => {
      asked = false;
      let due: number | undefined = 0; // one picture that went wrong is no reason to stop
      try {
        due = frame(now);
      } finally {
        const wait = due === undefined ? -1 : due - performance.now() - EARLY;
        if (wait > EARLY / 2) timer = window.setTimeout(next, wait);
        else if (due !== undefined) next();
      }
    });
  };
  return next;
}
