const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatINR(amount) {
  const value = Number(amount);
  return Number.isFinite(value) ? inrFormatter.format(value) : inrFormatter.format(0);
}
