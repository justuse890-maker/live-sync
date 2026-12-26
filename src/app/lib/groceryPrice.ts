export type PriceEntry = { name: string; qty?: number; unit?: string; price?: number; date: string; store: string; id: string };

export function unitPrice(entry: PriceEntry): { unit: string; value: number } | null {
  if (!entry.qty || entry.qty <= 0 || entry.price == null || entry.price < 0 || !entry.unit) return null;
  const factor = entry.unit === "g" || entry.unit === "ml" ? 0.001 : 1;
  const unit = entry.unit === "g" ? "kg" : entry.unit === "ml" ? "l" : entry.unit;
  return { unit, value: entry.price / (entry.qty * factor) };
}

export function comparePrice(entries: PriceEntry[], name: string, unit: string, months: number) {
  const matches = entries.filter((entry) => entry.name.trim().toLocaleLowerCase() === name.trim().toLocaleLowerCase() && unitPrice(entry)?.unit === unit && /^\d{4}-\d{2}-\d{2}$/.test(entry.date))
    .sort((a, b) => b.date.localeCompare(a.date));
  const latest = matches[0];
  if (!latest) return null;
  const cutoff = new Date(latest.date + "T12:00:00");
  const day = cutoff.getDate();
  cutoff.setDate(1);
  cutoff.setMonth(cutoff.getMonth() - months);
  const lastDay = new Date(cutoff.getFullYear(), cutoff.getMonth() + 1, 0).getDate();
  cutoff.setDate(Math.min(day, lastDay));
  const cutoffDate = `${cutoff.getFullYear()}-${String(cutoff.getMonth() + 1).padStart(2, "0")}-${String(cutoff.getDate()).padStart(2, "0")}`;
  const previous = matches.find((entry) => entry.date <= cutoffDate);
  if (!previous) return { latest, previous: null, change: null };
  const currentPrice = unitPrice(latest)!.value;
  const previousPrice = unitPrice(previous)!.value;
  return { latest, previous, change: previousPrice > 0 ? (currentPrice - previousPrice) / previousPrice * 100 : null };
}

