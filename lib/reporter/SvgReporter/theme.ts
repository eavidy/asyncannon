export const FONT = "Arial, sans-serif";
export const MUTED_COLOR = "#64748b";

const numberFormatters = new Map<number, Intl.NumberFormat>();

export function format(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "N/A";
  let formatter = numberFormatters.get(digits);
  if (!formatter) {
    formatter = new Intl.NumberFormat("en-US", { maximumFractionDigits: digits });
    numberFormatters.set(digits, formatter);
  }
  return formatter.format(value);
}
