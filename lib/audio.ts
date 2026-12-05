import { formatBytes } from "@/lib/format";

const ALLOWED_EXT = new Set(["mp3", "wav", "webm", "ogg", "m4a", "mp4"]);

export function extensionOf(name: string): string {
  const base = name.split(/[/\\]/).pop() ?? "";
  const dot = base.lastIndexOf(".");
  if (dot < 0) return "";
  return base.slice(dot + 1).toLowerCase();
}

export function safeAudioFilename(name: string): string {
  const ext = extensionOf(name);
  const safeExt = ALLOWED_EXT.has(ext) ? ext : "mp3";
  return `audio.${safeExt}`;
}

export function validateAudioFile(
  file: { name: string; type: string; size: number },
  maxBytes: number,
): string | null {
  if (file.size <= 0) return "That file is empty.";
  if (file.size > maxBytes) {
    return `That file is too large. The limit is ${formatBytes(maxBytes)}.`;
  }
  if (!ALLOWED_EXT.has(extensionOf(file.name))) {
    return "Upload an MP3, WAV, WebM, OGG, or M4A file.";
  }
  const mime = file.type.toLowerCase();
  if (
    mime &&
    mime !== "application/octet-stream" &&
    !mime.startsWith("audio/") &&
    mime !== "video/webm" &&
    mime !== "video/mp4"
  ) {
    return "Upload an MP3, WAV, WebM, OGG, or M4A file.";
  }
  return null;
}
