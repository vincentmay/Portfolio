/**
 * Drawings made once and then only placed. Every pose of a bird or a fish is drawn with the
 * cats' pencil into one sheet, three times over with a different hand, so a frame costs a few
 * copies instead of a few hundred pencil strokes, and the lines still boil like theirs do.
 */
import { Pencil } from "../cats/rig/pencil";

export type Sheet = {
  /** Draw one picture: the transform is set up so 0,0 is the middle of its cell. */
  put(row: number, col: number, draw: (k: Pencil) => void): void;
  /** Copy picture (row, col) to `c`, whose transform says where, how big and which way round. */
  show(c: CanvasRenderingContext2D, row: number, col: number): void;
  /** Once everything is drawn: the paper's tooth over all of it, as on the cats. */
  done(): void;
};
/** `cell` is the size of one picture in drawing units, `scale` how many device pixels a unit is. */
export function sheet(rows: number, cols: number, cell: number, scale: number, paper: string): Sheet {
  const px = Math.ceil(cell * scale),
    canvas = document.createElement("canvas");
  canvas.width = px * cols;
  canvas.height = px * rows;
  const x = canvas.getContext("2d")!,
    k = new Pencil(x, paper);
  return {
    put(row, col, draw) {
      x.setTransform(scale, 0, 0, scale, (col + 0.5) * px, (row + 0.5) * px);
      x.save();
      x.beginPath();
      x.rect(-cell / 2, -cell / 2, cell, cell);
      x.clip();
      k.seed(row * 31 + col * 7 + 3);
      draw(k);
      x.restore();
    },
    show(c, row, col) {
      c.drawImage(canvas, col * px, row * px, px, px, -cell / 2, -cell / 2, cell, cell);
    },
    done() {
      k.tooth(0.13, scale * 0.62);
    },
  };
}
