/** One letter of an element's text, where the page draws it, in CSS px from `origin`. */
export interface Letter {
  readonly char: string;
  readonly left: number;
  readonly right: number;
  readonly baseline: number;
}

export const fontOf = (element: Element): string => {
  const { fontWeight, fontSize, fontFamily } = getComputedStyle(element);
  return `${fontWeight} ${fontSize} ${fontFamily}`;
};

export const lettersOf = (
  g: CanvasRenderingContext2D,
  element: Element,
  origin: { readonly x: number; readonly y: number },
): Letter[] => {
  g.font = fontOf(element);
  const ascent = g.measureText('E').fontBoundingBoxAscent;
  const upper = getComputedStyle(element).textTransform === 'uppercase';
  const range = document.createRange();
  const letters: Letter[] = [];
  const texts = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  while (texts.nextNode()) {
    const text = texts.currentNode as Text;
    for (const [i, char] of [...text.data].entries()) {
      if (!char.trim()) continue;
      range.setStart(text, i);
      range.setEnd(text, i + 1);
      const { left, right, top } = range.getBoundingClientRect();
      letters.push({
        char: upper ? char.toUpperCase() : char,
        left: left - origin.x,
        right: right - origin.x,
        baseline: top - origin.y + ascent,
      });
    }
  }
  return letters;
};

/** Draws a letter in its place, lifted, turned and scaled around the middle of its foot. */
export const drawLetter = (
  g: CanvasRenderingContext2D,
  { char, left, right, baseline }: Letter,
  { lift = 0, turn = 0, scale = 1 } = {},
): void => {
  const half = (right - left) / 2;
  g.save();
  g.translate(left + half, baseline - lift);
  g.rotate(turn);
  g.scale(scale, scale);
  g.textAlign = 'left';
  g.fillText(char, -half, 0);
  g.restore();
};
