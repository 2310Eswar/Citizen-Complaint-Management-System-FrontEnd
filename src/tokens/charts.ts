/**
 * Shared Recharts theme helpers aligned with CivicCare's Navy / Orange-Red / Pastel palette.
 */
export const CHART_GRID_STROKE = 'var(--color-border)';

export const CHART_AXIS_TICK = {
  fontSize: 11,
  fill: 'var(--text-muted)',
};

export const CHART_TOOLTIP_CONTENT_STYLE: React.CSSProperties = {
  backgroundColor: 'var(--shell)',
  borderColor: 'var(--border)',
  borderRadius: '18px',
  color: 'var(--text)',
  boxShadow: 'var(--shadow-floating)',
  fontSize: '12px',
};

export const CHART_TOOLTIP_LABEL_STYLE: React.CSSProperties = {
  color: 'var(--text)',
  fontWeight: 600,
  marginBottom: '4px',
};

export const CHART_TOOLTIP_ITEM_STYLE: React.CSSProperties = {
  color: 'var(--text-muted)',
};

export const CHART_SERIES = {
  navy: 'var(--text)',
  brand: 'var(--accent)',
  mint: '#4fbf8a',
  sky: '#4aa8ee',
  lavender: '#8f7af0',
  amber: 'var(--color-amber)',
  urgent: 'var(--color-urgent)',
  crimson: 'var(--color-crimson)',
  success: 'var(--color-success)',
  indigo: 'var(--color-indigo)',
} as const;
