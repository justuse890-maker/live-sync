import { Capacitor, registerPlugin } from "@capacitor/core";
import { exportAllCacheData } from "./localCache";
import { todayISO } from "./dateUtils";

const nativeExport = registerPlugin<{ save(options: { filename: string; content: string }): Promise<{ cancelled: boolean }> }>("CsvExport");

function cell(value: unknown): string {
  let text = value == null ? "" : typeof value === "object" ? JSON.stringify(value) : String(value);
  if (/^[\s\u0000-\u001f]*[=+\-@]/.test(text) && typeof value !== "number") text = "'" + text;
  return '"' + text.replace(/"/g, '""') + '"';
}

export function makeDataCsv(data: Record<string, unknown[]>): string {
  const rows = [["collection", "record_id", "field", "value"]];
  for (const [collection, records] of Object.entries(data).sort(([a], [b]) => a.localeCompare(b))) {
    if (collection.startsWith("__")) continue;
    records.forEach((record, index) => {
      const fields = record && typeof record === "object" && !Array.isArray(record)
        ? Object.entries(record as Record<string, unknown>)
        : [["value", record]];
      const id = record && typeof record === "object" && "id" in record ? String((record as { id: unknown }).id ?? index + 1) : String(index + 1);
      for (const [field, value] of fields) rows.push([collection, id, field, value == null ? "" : typeof value === "object" ? JSON.stringify(value) : value as string]);
    });
  }
  return "\uFEFF" + rows.map((row) => row.map(cell).join(",")).join("\r\n") + "\r\n";
}

export async function exportCsv(): Promise<"saved" | "cancelled"> {
  const data = await exportAllCacheData({ strict: true });
  const content = makeDataCsv(data);
  const filename = `livesync-data-${todayISO()}.csv`;
  if (Capacitor.isNativePlatform()) {
    const result = await nativeExport.save({ filename, content });
    return result.cancelled ? "cancelled" : "saved";
  }
  const url = URL.createObjectURL(new Blob([content], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return "saved";
}

