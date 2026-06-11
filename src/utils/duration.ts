const UNITS: Record<string, number> = {
  s: 1000,
  m: 60_000,
  h: 3_600_000,
  d: 86_400_000,
  w: 604_800_000,
};

/** Parse bleed-style durations: `1h`, `2d3h`, `1 week 2 days` */
export function parseDuration(input: string): number | null {
  const compact = input.trim().toLowerCase();
  if (!compact) return null;

  const compactMatch = compact.match(
    /^(\d+(?:\.\d+)?)(s|m|h|d|w)(?:(\d+(?:\.\d+)?)(s|m|h|d|w))*$/i,
  );
  if (compactMatch) {
    let total = 0;
    const re = /(\d+(?:\.\d+)?)(s|m|h|d|w)/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(compact)) !== null) {
      const unit = m[2].toLowerCase();
      total += parseFloat(m[1]) * (UNITS[unit] ?? 0);
    }
    return total > 0 ? total : null;
  }

  const wordMap: Record<string, string> = {
    second: "s",
    seconds: "s",
    sec: "s",
    minute: "m",
    minutes: "m",
    min: "m",
    hour: "h",
    hours: "h",
    hr: "h",
    day: "d",
    days: "d",
    week: "w",
    weeks: "w",
  };

  let total = 0;
  const parts = compact.split(/\s+/);
  for (let i = 0; i < parts.length; i += 2) {
    const num = parseFloat(parts[i]);
    const unitWord = parts[i + 1];
    if (Number.isNaN(num) || !unitWord) continue;
    const key = wordMap[unitWord] ?? unitWord;
    if (UNITS[key]) total += num * UNITS[key];
  }
  return total > 0 ? total : null;
}

export function formatDuration(ms: number): string {
  const s = Math.floor(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ${m % 60}m`;
  const d = Math.floor(h / 24);
  return `${d}d ${h % 24}h`;
}
