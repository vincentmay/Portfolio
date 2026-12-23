/** The parts of the homepage the hill is drawn into, and the ledges it puts there for the cats. */
import { slopes } from "../lib/slopes";

export const find = <T extends HTMLElement>(root: HTMLElement, selector: string) => root.querySelector<T>(selector)!;

/** A ledge where the cats can be. `slope` is its height for every step along it. */
export function put(el: HTMLElement, x: number, width: number, y: number, height = 2, slope?: (along: number) => number) {
  Object.assign(el.style, { left: `${x}px`, width: `${width}px`, top: `${y}px`, height: `${height}px` });
  if (slope) slopes.set(el, slope);
}
