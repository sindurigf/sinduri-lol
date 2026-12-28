/** The logo rabbit's plain, whole copy for an animation: the tile cuts the still one. */
export const movingRabbit = (logo: HTMLImageElement): HTMLImageElement => {
  const { dataset } = logo;
  const copy = new Image(logo.width, logo.height);
  copy.alt = '';
  copy.src =
    (logo.matches('.light *') ? dataset.light : dataset.dark) ?? logo.src;
  return copy;
};
