import { useEffect, useRef, useState, type MouseEvent } from "react";
import { flushSync } from "react-dom";
import type { ProjectImage } from "../portfolio";

/**
 * A picture over the whole window. It opens whole; a click or tap on it, or the button, brings that
 * place close enough to read. Close, Escape, a click beside it and Back (Marked.tsx) put it away.
 */
export function Zoom({ image, onClose }: { image: ProjectImage; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null),
    table = useRef<HTMLDivElement>(null),
    picture = useRef<HTMLImageElement>(null),
    [near, setNear] = useState(false);
  useEffect(() => {
    dialog.current?.showModal();
    // The keys that scroll belong to the picture, not to the page behind it.
    table.current?.focus();
  }, []);
  /** `x` and `y`: the place to look at, as a share of the picture. */
  const turn = (x: number, y: number) => {
    flushSync(() => setNear(!near));
    const t = table.current!,
      p = picture.current!;
    t.scrollTo(p.offsetWidth * x - t.clientWidth / 2, p.offsetHeight * y - t.clientHeight / 2);
  };
  const click = ({ target, clientX, clientY }: MouseEvent) => {
    if (target !== picture.current) return dialog.current?.close();
    const { left, top, width, height } = picture.current!.getBoundingClientRect();
    turn((clientX - left) / width, (clientY - top) / height);
  };
  return (
    <dialog className="zoom" ref={dialog} aria-label={image.caption} onClose={onClose}>
      <header>
        <p>{image.caption}</p>
        <button type="button" onClick={() => turn(0, 0)}>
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
        />
      </div>
    </dialog>
  );
}
