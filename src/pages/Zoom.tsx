import { useEffect, useRef } from "react";
import type { ProjectImage } from "../portfolio";

/**
 * A picture over the whole window, for looking closely. On a phone it is wider than the window, so
 * that its words can be read, and starts at `look`, a place in percent of the picture.
 */
export function Zoom({
  image,
  look,
  onClose,
}: {
  image: ProjectImage;
  look: [number, number];
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null),
    table = useRef<HTMLDivElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
    const t = table.current;
    if (!t) return;
    t.scrollLeft = (t.scrollWidth * look[0]) / 100 - t.clientWidth / 2;
    t.scrollTop = (t.scrollHeight * look[1]) / 100 - t.clientHeight / 2;
  }, [look]);
  return (
    <dialog className="zoom" ref={dialog} aria-label={image.caption} onClose={onClose}>
      <header>
        <p>{image.caption}</p>
        <button type="button" onClick={() => dialog.current?.close()}>
          Close <span aria-hidden="true">×</span>
        </button>
      </header>
      {/* A click closes it, like the cursor says, but a finger may rest on the picture. Escape works too. */}
      <div
        className="table"
        ref={table}
        tabIndex={0}
        role="group"
        aria-label="The whole picture"
        onClick={(e) => {
          if ((e.nativeEvent as PointerEvent).pointerType !== "touch") dialog.current?.close();
        }}
      >
        <img
          src={image.image}
          alt={image.alt}
          width={image.imageWidth}
          height={image.imageHeight}
          style={{ maxWidth: Math.max(image.imageWidth, 1100) }}
        />
      </div>
    </dialog>
  );
}
