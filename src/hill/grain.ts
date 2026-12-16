/**
 * Fine paper grain over the whole sheet, the same on every page. It is made once, a few rows at a
 * time while the browser has nothing else to do, encoded off the main thread and shared by every visit.
 * Its canvas lives in memory: reading pixels back from a GPU canvas waits for everything the GPU has queued.
 */
let picture: Promise<string> | undefined;

const later = (then: (left: () => number) => void) => {
  if ("requestIdleCallback" in window) requestIdleCallback((d) => then(() => d.timeRemaining()), { timeout: 1000 });
  else setTimeout(() => { const end = performance.now() + 8; then(() => end - performance.now()); }, 16);
};

function make(done: (url: string) => void) {
  const n = 220, q = document.createElement("canvas"); q.width = q.height = n;
  const x = q.getContext("2d", { willReadFrequently: true })!, d = x.createImageData(n, n), px = new Uint32Array(d.data.buffer), byte = new Uint8ClampedArray(1);
  let row = 0;
  const work = (left: () => number) => {
    do {
      for (let i = row * n, end = i + n; i < end; i++) { // little endian: alpha is the high byte
        const v = Math.random();
        if (v > 0.5) { byte[0] = (v - 0.5) * 23; px[i] = ((byte[0] << 24) | 0xebfaff) >>> 0; } else { byte[0] = v * 29; px[i] = (byte[0] << 24) >>> 0; }
      }
    } while (++row < n && left() > 2);
    if (row < n) return later(work);
    x.putImageData(d, 0, 0); q.toBlob((b) => done(b ? URL.createObjectURL(b) : q.toDataURL()));
  };
  later(work);
}

export function paperGrain(el: HTMLElement) {
  picture ??= new Promise(make);
  void picture.then((url) => { el.style.background = `url(${url}) 0 0/190px`; });
}
