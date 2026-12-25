/**
 * The screenshots in public/landing and the width each is saved at (twice the
 * widest place it is shown). scripts/capture-landing.ts also saves a copy at
 * every narrower width in COPY_WIDTHS, as `<name>-<width>.webp`, so a page can
 * offer them in a srcset and each screen downloads only the size it draws.
 */
export const PICTURE_WIDTH = {
  "editor-grid.webp": 1800,
  "editor-filter.webp": 1800,
  "editor-console.webp": 1800,
  "vis-diagram.webp": 1800,
  "vis-design.webp": 1800,
  "editor-phone.webp": 780,
  "editor-phone-top.webp": 780,
} as const;

export type PictureFile = keyof typeof PICTURE_WIDTH;

const COPY_WIDTHS = [480, 720, 960, 1200, 1440];

/** Widths of a picture's smaller copies. */
export function copyWidths(file: PictureFile): number[] {
  return COPY_WIDTHS.filter((width) => width < PICTURE_WIDTH[file]);
}

/** File name of a picture's copy at `width`. */
export function copyName(file: PictureFile, width: number): string {
  return file.replace(/\.webp$/, `-${width}.webp`);
}

/** A srcset of a picture's copies and the picture itself, by width. */
export function pictureSrcSet(file: PictureFile): string {
  return [
    ...copyWidths(file).map((width) => `/landing/${copyName(file, width)} ${width}w`),
    `/landing/${file} ${PICTURE_WIDTH[file]}w`,
  ].join(", ");
}
