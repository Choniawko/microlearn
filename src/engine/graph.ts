import type { Library } from '@/domain/library';

/** Głębokość w grafie zależności: 0 = brak prerekwizytów. */
export function depths(lib: Library): Map<string, number> {
  const out = new Map<string, number>();
  const visit = (id: string): number => {
    const cached = out.get(id);
    if (cached !== undefined) return cached;
    out.set(id, 0);
    const pre = (lib.concepts.get(id)?.prereqs ?? []).filter((p) => lib.concepts.has(p));
    const d = pre.length ? 1 + Math.max(...pre.map(visit)) : 0;
    out.set(id, d);
    return d;
  };
  for (const id of lib.concepts.keys()) visit(id);
  return out;
}

export interface GraphLayout {
  nodes: { id: string; x: number; y: number }[];
  edges: { from: string; to: string }[];
  width: number;
  height: number;
}

/** Układ warstwowy z porządkowaniem barycentrycznym, które ogranicza przecięcia krawędzi. */
export function layoutGraph(lib: Library, colW = 132, rowH = 104): GraphLayout {
  const depth = depths(lib);
  const rows: string[][] = [];
  for (const [id, d] of depth) (rows[d] ??= []).push(id);
  const order = new Map<string, number>();
  const reindex = () => rows.forEach((r) => r.forEach((id, i) => order.set(id, r.length > 1 ? i / (r.length - 1) : 0.5)));
  reindex();
  const mean = (ids: string[], fallback: number) => (ids.length ? ids.reduce((s, i) => s + (order.get(i) ?? 0), 0) / ids.length : fallback);
  for (let pass = 0; pass < 8; pass++) {
    const down = pass % 2 === 0;
    for (const row of down ? rows : [...rows].reverse()) {
      const key = new Map(row.map((id) => [id, mean(down ? (lib.concepts.get(id)?.prereqs ?? []) : (lib.dependents.get(id) ?? []), order.get(id) ?? 0)]));
      row.sort((a, b) => (key.get(a) ?? 0) - (key.get(b) ?? 0));
      reindex();
    }
  }
  const widest = Math.max(1, ...rows.map((r) => r.length));
  const width = widest * colW;
  return {
    width,
    height: rows.length * rowH,
    nodes: rows.flatMap((row, d) => row.map((id, i) => ({ id, x: ((i + 0.5) * width) / row.length, y: (d + 0.5) * rowH }))),
    edges: [...lib.concepts.values()].flatMap((c) => c.prereqs.filter((p) => lib.concepts.has(p)).map((from) => ({ from, to: c.id }))),
  };
}
