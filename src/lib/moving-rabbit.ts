/** The logo rabbit for an animation: in dark mode without the still one's paper edge. */
export const movingRabbit = (logo: HTMLImageElement): HTMLImageElement => {
  const { dataset } = logo;
  const copy = new Image(logo.width, logo.height);
  copy.alt = '';
  copy.src =
    (logo.matches('.light *') ? dataset.light : dataset.dark) ?? logo.src;
  return copy;
};
