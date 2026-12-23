import { useEffect, useRef, useState, type CSSProperties, type MouseEvent } from "react";
import { flushSync } from "react-dom";
import type { ProjectImage } from "../portfolio";

/**
 * A picture over the whole window. It opens whole, and on a phone, where that is too small to read,
 * close to `at`. A click or tap on it brings that place close enough to read, and so does the button
 * with `at`. Close, Escape, a click beside it and Back (Marked.tsx) put it away.
 */
export function Zoom({
  image,
  at,
  onClose,
}: {
  image: ProjectImage;
  /** The place that matters most, as shares of the picture. */
  at: [x: number, y: number];
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null),
    table = useRef<HTMLDivElement>(null),
    picture = useRef<HTMLImageElement>(null),
    button = useRef<HTMLButtonElement>(null),
    [near, setNear] = useState(false);
  const show = (close: boolean, [x, y]: [number, number]) => {
    flushSync(() => setNear(close));
    const t = table.current!,
      p = picture.current!;
    t.scrollTo(p.offsetWidth * x - t.clientWidth / 2, p.offsetHeight * y - t.clientHeight / 2);
    // Close up, the keys that scroll move the picture about.
    if (close) t.focus();
  };
  useEffect(() => {
    dialog.current?.showModal();
    if (matchMedia("(max-width: 640px)").matches) queueMicrotask(() => show(true, at));
    else button.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when it opens
  }, []);
  const click = ({ target, clientX, clientY }: MouseEvent) => {
    if (target !== picture.current) return dialog.current?.close();
    const { left, top, width, height } = picture.current!.getBoundingClientRect();
    show(!near, [(clientX - left) / width, (clientY - top) / height]);
  };
  return (
    <dialog className="zoom" ref={dialog} aria-label={image.caption} onClose={onClose}>
      <header>
        <p>{image.caption}</p>
        <button type="button" ref={button} onClick={() => show(!near, at)}>
          {near ? "Whole picture" : "Enlarge"}
        </button>
        <button type="button" onClick={() => dialog.current?.close()}>
          Close <span aria-hidden="true">×</span>
        </button>
      </header>
      <div
        className={near ? "table near" : "table"}
        ref={table}
        tabIndex={0}
        role="group"
        aria-label={near ? "The picture, enlarged" : "The whole picture"}
        onClick={click}
      >
        <img
          ref={picture}
          src={image.image}
          alt={image.alt}
          width={image.imageWidth}
          height={image.imageHeight}
          style={{ "--natural": `${image.imageWidth}px` } as CSSProperties}
        />
      </div>
    </dialog>
  );
}
