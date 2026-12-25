export const BI_DARK = {
  surface: '#12151e',
  well: '#1a1f2d',
  border: '#252b3d',
  ink: '#f3f6fc',
  secondary: '#a7b1c4',
  muted: '#7f8aa1',
  violet: '#8b5cf6',
  violetBright: '#a78bfa',
  indigo: '#6d5df6',
  sky: '#38bdf8',
  emerald: '#34d399',
  amber: '#fbbf24',
  coral: '#fb7185',
} as const;

export const BI_PALETTE = [
  '#8b5cf6',
  '#38bdf8',
  '#34d399',
  '#fbbf24',
  '#fb7185',
  '#a78bfa',
  '#2dd4bf',
  '#60a5fa',
] as const;

export const BI_TOOLTIP = {
  backgroundColor: '#161a26',
  borderColor: '#2c344a',
  borderWidth: 1,
  textStyle: { color: '#f3f6fc', fontSize: 12 },
  padding: [10, 12] as [number, number],
};

/**
 * Generates a subtle diagonal hatched canvas pattern for dark ECharts bars,
 * matching the obsidian studio aesthetic without flat fills.
 */
export function createHatchPattern(
  bgColor = '#1b202e',
  stripeColor = 'rgba(255, 255, 255, 0.08)',
): HTMLCanvasElement | string {
  if (typeof document === 'undefined') return bgColor;
  const canvas = document.createElement('canvas');
  canvas.width = 10;
  canvas.height = 10;
  const ctx = canvas.getContext('2d');
  if (!ctx) return bgColor;

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 10, 10);
  ctx.strokeStyle = stripeColor;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-2, 10);
  ctx.lineTo(10, -2);
  ctx.moveTo(0, 12);
  ctx.lineTo(12, 0);
  ctx.stroke();
  return canvas;
}
