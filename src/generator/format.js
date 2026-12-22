const KB_SIZES = [4, 6, 8, 12, 16, 20, 24, 28, 32, 40];

const round = (x, step) => Math.round(x / step) * step;
const trimZero = (x) => (Number.isInteger(x) ? String(x) : x.toFixed(1));

export function scaleLoad(kg, kind, factor) {
  if (factor === 1) return kg;
  const raw = kg * factor;
  if (kind === "kb" || kind === "kb2") {
    return KB_SIZES.reduce((best, s) => (Math.abs(s - raw) < Math.abs(best - raw) ? s : best), KB_SIZES[0]);
  }
  if (kind === "bb") return Math.max(15, round(raw, 2.5));
  return Math.max(2.5, round(raw, 2.5));
}

export function scaledLoad(load, factor) {
  if (!load) return null;
  return { kind: load.kind, kg: load.kg.map((x) => scaleLoad(x, load.kind, factor)) };
}

export function formatLoad(load) {
  if (!load) return "";
  const [m, f] = load.kg.map(trimZero);
  const pair = load.kind === "db2" || load.kind === "kb2" ? "2×" : "";
  const tag = load.kind.startsWith("db") ? " DB" : load.kind.startsWith("kb") ? " KB" : "";
  return `${pair}${m === f ? m : `${m}/${f}`} kg${tag}`;
}

export function niceQty(n, unit, m) {
  let v;
  if (unit === "m") {
    if (m && m.patterns[0] === "carry") v = Math.max(20, round(n, 10));
    else v = n >= 300 ? round(n, 100) : Math.max(50, round(n, 50));
  } else if (unit === "sec") {
    v = Math.max(10, round(n, 5));
  } else if (unit === "cal") {
    v = n > 20 ? round(n, 5) : Math.max(4, Math.round(n));
  } else {
    v = n > 30 ? round(n, 5) : n > 12 ? round(n, 2) : Math.max(1, Math.round(n));
    if (n > 30 && v % 10 !== 0 && v > 60) v = round(n, 10);
  }
  if (m) v = Math.min(m.max, Math.max(m.min, v));
  return v;
}

export function formatQty(qty, m) {
  const side = m.perSide ? "/side" : "";
  switch (m.unit) {
    case "cal":
      return `${qty} cal ${m.name}`;
    case "m":
      return `${qty} m ${m.name}`;
    case "sec":
      return `${qty} s ${m.name}${side}`;
    default:
      return `${qty}${side} ${qty === 1 ? m.name : m.many}`;
  }
}

export function formatItem(item, m) {
  const load = item.load ? ` (${formatLoad(item.load)})` : "";
  return `${formatQty(item.qty, m)}${load}`;
}

export function mmss(totalSec) {
  const m = Math.floor(totalSec / 60);
  const s = Math.round(totalSec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}
