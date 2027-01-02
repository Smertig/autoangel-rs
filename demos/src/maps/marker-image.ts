/** Side of the drawing. */
const IMAGE_SIZE = 128;

const STYLES = {
  normal: { fill: '#18272ee0', rim: '#e9e9da', stars: '#e9e9da' },
  hovered: { fill: '#18272e', rim: '#ffffff', stars: '#ffffff' },
  selected: { fill: '#ff9d2e', rim: '#14181c', stars: '#14181c' },
};
export type MarkerStyle = keyof typeof STYLES;

/** Center and size of each star, in a square with the side of 24. */
const STARS = [[11, 11, 6.8], [18, 6.3, 2.7], [17.6, 17.8, 2.2]];

/** Stars in a circle. */
export function drawMarker(style: MarkerStyle): HTMLCanvasElement {
  const { fill, rim, stars } = STYLES[style];
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = IMAGE_SIZE;
  const context = canvas.getContext('2d')!;
  const middle = IMAGE_SIZE / 2;
  context.lineWidth = IMAGE_SIZE / 18;
  context.beginPath();
  context.arc(middle, middle, middle - context.lineWidth, 0, 2 * Math.PI);
  context.fillStyle = fill;
  context.fill();
  context.strokeStyle = rim;
  context.stroke();

  const side = IMAGE_SIZE * 0.72;
  context.translate((IMAGE_SIZE - side) / 2, (IMAGE_SIZE - side) / 2);
  context.scale(side / 24, side / 24);
  context.fillStyle = stars;
  for (const [x, y, size] of STARS) {
    const waist = size * 0.13;
    context.beginPath();
    context.moveTo(x, y - size);
    context.quadraticCurveTo(x + waist, y - waist, x + size, y);
    context.quadraticCurveTo(x + waist, y + waist, x, y + size);
    context.quadraticCurveTo(x - waist, y + waist, x - size, y);
    context.quadraticCurveTo(x - waist, y - waist, x, y - size);
    context.fill();
  }
  return canvas;
}
