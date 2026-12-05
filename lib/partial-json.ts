import { vocabCardSchema, type VocabCard } from "@/lib/schema";

/**
 * Pulls finished objects out of a streaming `{ "cards": [ {...}, ... ] }`
 * payload. Incomplete objects stay buffered. Strings and escapes are respected
 * so a brace or the word "cards" inside a gloss cannot close a card early.
 */
export class CardStreamParser {
  private buffer = "";
  private emitted = 0;

  get emittedCount(): number {
    return this.emitted;
  }

  push(delta: string): VocabCard[] {
    this.buffer += delta;
    const objects = completeCardObjects(this.buffer);
    const fresh: VocabCard[] = [];
    while (this.emitted < objects.length) {
      const parsed = vocabCardSchema.safeParse(objects[this.emitted]);
      if (!parsed.success) break;
      fresh.push(parsed.data);
      this.emitted += 1;
    }
    return fresh;
  }
}

export function completeCardObjects(buffer: string): unknown[] {
  const arrayStart = findCardsArray(buffer);
  if (arrayStart < 0) return [];
  const objects: unknown[] = [];
  let index = arrayStart + 1;
  while (index < buffer.length) {
    const char = buffer[index];
    if (char === " " || char === "\n" || char === "\r" || char === "\t" || char === ",") {
      index += 1;
      continue;
    }
    if (char === "]") break;
    if (char !== "{") break;
    const end = findObjectEnd(buffer, index);
    if (end < 0) break;
    try {
      objects.push(JSON.parse(buffer.slice(index, end + 1)));
    } catch {
      break;
    }
    index = end + 1;
  }
  return objects;
}

function findCardsArray(buffer: string): number {
  let index = 0;
  let inString = false;
  let escaped = false;
  while (index < buffer.length) {
    const char = buffer[index]!;
    if (inString) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"') inString = false;
      index += 1;
      continue;
    }
    if (char === '"') {
      if (buffer.startsWith('"cards"', index)) {
        const bracket = arrayAfterKey(buffer, index + 7);
        if (bracket >= 0) return bracket;
      }
      inString = true;
    }
    index += 1;
  }
  return -1;
}

function arrayAfterKey(buffer: string, start: number): number {
  let index = start;
  while (index < buffer.length && /\s/.test(buffer[index]!)) index += 1;
  if (buffer[index] !== ":") return -1;
  index += 1;
  while (index < buffer.length && /\s/.test(buffer[index]!)) index += 1;
  return buffer[index] === "[" ? index : -1;
}

function findObjectEnd(buffer: string, start: number): number {
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let index = start; index < buffer.length; index += 1) {
    const char = buffer[index]!;
    if (inString) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"') inString = false;
      continue;
    }
    if (char === '"') {
      inString = true;
      continue;
    }
    if (char === "{") depth += 1;
    else if (char === "}") {
      depth -= 1;
      if (depth === 0) return index;
    }
  }
  return -1;
}
