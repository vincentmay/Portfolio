/**
 * Fine paper grain over the whole sheet, the same on every page. It is made once, a few rows at a
 * time while the browser has little else to do, encoded off the main thread and shared by every visit.
 * Its canvas lives in memory: reading pixels back from a GPU canvas waits for everything the GPU has queued.
 */
let picture: Promise<string> | undefined;

/** Runs `then` soon, with a time to stop by: the idle time left, but never less than a few rows' worth on a busy page. */
const later = (then: (until: number) => void) => {
  if ("requestIdleCallback" in window)
    requestIdleCallback((d) => then(performance.now() + Math.max(d.timeRemaining() - 2, 4)), {
      timeout: 1000,
    });
  else setTimeout(() => then(performance.now() + 8), 16);
};

function make(done: (url: string) => void) {
  const n = 220,
    q = document.createElement("canvas");
  q.width = q.height = n;
  const x = q.getContext("2d", { willReadFrequently: true });
  if (!x) return; // no canvas, no grain: the sheet stays plain
  const d = x.createImageData(n, n),
    px = d.data;
  let row = 0;
  const work = (until: number) => {
    do {
      for (let o = row * n * 4, end = o + n * 4; o < end; o += 4) {
        const v = Math.random();
        if (v > 0.5) {
          px[o] = 0xff;
          px[o + 1] = 0xfa;
          px[o + 2] = 0xeb;
          px[o + 3] = (v - 0.5) * 23;
        } else px[o + 3] = v * 29;
      }
    } while (++row < n && performance.now() < until);
    if (row < n) return later(work);
    x.putImageData(d, 0, 0);
    q.toBlob((b) => done(b ? URL.createObjectURL(b) : q.toDataURL()));
  };
  later(work);
}

export function paperGrain(el: HTMLElement) {
  picture ??= new Promise(make);
  void picture.then((url) => {
    el.style.background = `url(${url}) 0 0/190px`;
  });
}
