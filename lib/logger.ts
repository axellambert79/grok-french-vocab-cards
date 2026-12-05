const ALLOWED = new Set(["status", "fixture", "count", "phase"]);

/** Structured log with an allow-list. Callers must not pass text, audio, or keys. */
export function logInfo(event: string, fields: Record<string, string | number | boolean> = {}) {
  const payload: Record<string, string | number | boolean> = { event };
  for (const [key, value] of Object.entries(fields)) {
    if (!ALLOWED.has(key)) continue;
    if (typeof value === "string") {
      if (value.length > 80) continue;
      payload[key] = value;
    } else if (typeof value === "number" || typeof value === "boolean") {
      payload[key] = value;
    }
  }
  console.info(JSON.stringify(payload));
}
