import type { Fact, Item, Value } from "./types";

export const day = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
export const clock = (iso: string) => new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
export const when = (iso: string) => `${day(iso)}, ${clock(iso)}`;
export const size = (bytes: number) => (bytes < 1e6 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1e6).toFixed(1)} MB`);
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function factText(f: Pick<Fact, "kind" | "options" | "value">): string {
  const v: Value = f.value;
  if (v === null || v === "" || (Array.isArray(v) && v.length === 0)) return "";
  if (f.kind === "items")
    return (v as Item[]).map((i) => `${i.quantity ?? "?"} × ${i.name} at ${i.unit_price ? `₹${i.unit_price}` : "?"}`).join(", ");
  if (Array.isArray(v)) return v.join(", ");
  if (f.kind === "money") return `₹${Number(v).toLocaleString("en-IN")}`;
  if (f.kind === "date") return day(`${v}T12:00:00`);
  if (f.kind === "datetime") return when(String(v));
  return f.options.find((o) => o.value === v)?.label ?? String(v);
}
