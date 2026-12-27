export const BI_LIGHT = {
  surface: '#ffffff',
  well: '#f2f4f8',
  border: '#e5e7ef',
  gridLine: '#eceff4',
  ink: '#111318',
  secondary: '#4b5162',
  muted: '#767c8e',
  violet: '#5b46f6',
  violetSoft: '#7c69ff',
  indigo: '#4338ca',
  sky: '#0ea5e9',
  emerald: '#16a34a',
  amber: '#d97706',
  coral: '#e11d48',
} as const;

export const BI_PALETTE = [
  '#5b46f6',
  '#0ea5e9',
  '#10b981',
  '#f59e0b',
  '#f43f5e',
  '#8b5cf6',
  '#14b8a6',
  '#3b82f6',
] as const;

export const BI_TOOLTIP = {
  backgroundColor: '#111318',
  borderColor: '#242834',
  borderWidth: 1,
  textStyle: { color: '#f4f4f6', fontSize: 12 },
  padding: [10, 12] as [number, number],
};

/**
 * Generates a subtle diagonal hatched canvas pattern for light ECharts bars.
 */
export function createHatchPattern(
  bgColor = '#f2f4f8',
  stripeColor = 'rgba(17, 19, 24, 0.075)',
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
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(-2, 10);
  ctx.lineTo(10, -2);
  ctx.moveTo(0, 12);
  ctx.lineTo(12, 0);
  ctx.stroke();
  return canvas;
}
