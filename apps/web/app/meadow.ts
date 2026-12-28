// A fixed seed keeps the same blades anchored to each ridge on resize and replay.
const { sin, cos, PI } = Math;
const tau = 2 * PI;
const seed = (n: number) => {
  const v = sin(n * 127.1) * 43758.5453;
  return v - Math.floor(v);
};
const blades = Array.from({ length: 3600 }, (_, i) => {
  const x = seed(i + 5),
    depth = seed(i + 6033);
  const y =
    0.52 + 0.24 * depth + 0.045 * cos(17 * x + depth * 2) + 0.05 * sin(x * 5);
  return {
    x,
    y,
    depth,
    length: 0.013 + seed(i + 9544) * 0.049,
    phase: seed(i + 832) * tau,
  };
});
export function meadow(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  p: number,
) {
  // Match the centered 3:1 artwork, cropped horizontally on small screens.
  const span = Math.max(w, h * 3),
    left = (w - span) / 2;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.lineWidth = 0.65;
  for (const blade of blades) {
    const x = left + blade.x * span;
    if (
      x < -100 ||
      x > w + 60 ||
      (Math.abs(blade.x - 0.5) < 0.062 && blade.y < 0.69)
    )
      continue;
    const y = blade.y * h;
    const wind =
      sin(x * 0.014 - t * 2.4 + blade.depth * 3) +
      0.45 * cos(x * 0.031 - t * 1.8 + blade.phase);
    const size = h * blade.length;
    const lean = size * (0.92 + 0.38 * wind + 0.32 * blade.depth);
    ctx.strokeStyle = blade.phase > 3 ? "#ffda32" : "#ffffff";
    ctx.globalAlpha = (0.105 + 0.07 * wind) * (1 - p);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(
      x + size * 0.34,
      y - size * 0.62,
      x + lean,
      y - size * (0.75 - 0.15 * wind),
    );
    ctx.stroke();
  }
  ctx.restore();
}
export function mote(i: number, t: number, w: number, h: number) {
  const depth = seed(i + 91);
  const x = ((seed(i + 405) + t * (0.004 + 0.014 * depth)) % 1) * w;
  const y =
    (0.025 + 0.78 * seed(i + 109)) * h +
    sin(t * 0.8 + i) * 12 +
    9 * cos(t * 1.3 + x * 0.015);
  return { x, y, depth };
}
