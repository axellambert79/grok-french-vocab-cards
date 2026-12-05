export function validateTranscript(text: string, maxChars: number): string | null {
  if (text.length > maxChars) {
    return `This transcript is ${text.length.toLocaleString("en-US")} characters. The limit is ${maxChars.toLocaleString("en-US")}.`;
  }
  if (!text.trim()) {
    return "Paste French text first.";
  }
  return null;
}

/** Cap a string without ending on a lone UTF-16 surrogate. */
export function capText(text: string, maxChars: number): { text: string; truncated: boolean } {
  if (text.length <= maxChars) return { text, truncated: false };
  let end = maxChars;
  const tail = text.charCodeAt(end - 1);
  if (tail >= 0xd800 && tail <= 0xdbff) end -= 1;
  return { text: text.slice(0, Math.max(0, end)), truncated: true };
}
