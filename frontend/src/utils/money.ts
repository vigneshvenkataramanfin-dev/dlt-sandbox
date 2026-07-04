export function formatMinorUnits(minor: number, currency: string): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(minor / 100);
}

export function majorToMinorUnits(major: string): number {
  const value = Number.parseFloat(major);
  if (Number.isNaN(value)) return NaN;
  return Math.round(value * 100);
}

export function formatTimestamp(iso: string): string {
  return new Date(iso).toLocaleString();
}
