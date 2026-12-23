/**
 * The mark, from scratch. Two cat ears make an M for May. The gap between them is a
 * V for Vincent. The star from his necklace sits in the gap.
 */
const ears =
  "M13 88C10 64 11 38 20 12C21 9 24 9 26 11C35 21 44 33 50 45C56 33 65 21 74 11C76 9 79 9 80 12C89 38 90 64 87 88C86 92 72 92 71 88C71 74 70 61 67 49C62 56 57 64 53 72C52 75 48 75 47 72C43 64 38 56 33 49C30 61 29 74 29 88C28 92 14 92 13 88Z";
const star = "M50 4C51 13 53 16 61 18C53 20 51 23 50 32C49 23 47 20 39 18C47 16 49 13 50 4Z";
export const logo = (starColor = "currentColor") =>
  `<svg class="logo" viewBox="0 0 100 100" role="img" aria-label="Vincent May"><path d="${ears}" fill="currentColor"/><path class="logo-star" d="${star}" fill="${starColor}"/></svg>`;
