const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatCurrency(value) {
  if (value === null || value === undefined || value === '') return '—';

  const amount = Number(value);
  return Number.isFinite(amount) ? inrFormatter.format(amount) : '—';
}
