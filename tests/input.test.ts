import { validateAudioFile } from "@/lib/audio";
import { readEnv } from "@/lib/config";
import { capText, validateTranscript } from "@/lib/input";
import { readPublicConfig } from "@/lib/public-config";
import { describe, expect, it } from "vitest";

describe("input cap", () => {
  it("rejects text over the cap and accepts text at the cap", () => {
    expect(validateTranscript("é".repeat(6000), 6000)).toBeNull();
    expect(validateTranscript("é".repeat(6001), 6000)).toMatch(/6,001 characters/);
    expect(validateTranscript("   ", 6000)).toMatch(/Paste French text/);
  });

  it("caps text without leaving a lone UTF-16 surrogate", () => {
    const emoji = "\uD83D\uDE00";
    const capped = capText(`a${emoji}`, 2);
    expect(capped.truncated).toBe(true);
    expect(capped.text).toBe("a");
    expect(capText("bonjour", 20)).toEqual({ text: "bonjour", truncated: false });
  });

  it("rejects the wrong audio type and an oversized file", () => {
    expect(validateAudioFile({ name: "notes.txt", type: "text/plain", size: 10 }, 100)).toMatch(/MP3/);
    expect(validateAudioFile({ name: "clip.mp3", type: "audio/mpeg", size: 0 }, 100)).toMatch(/empty/);
    expect(validateAudioFile({ name: "clip.mp3", type: "audio/mpeg", size: 101 }, 100)).toMatch(/too large/);
    expect(validateAudioFile({ name: "clip.mp3", type: "audio/mpeg", size: 100 }, 100)).toBeNull();
  });
});

describe("public config", () => {
  it("uses the documented model defaults and never returns the API key", () => {
    const source = {
      XAI_API_KEY: "sk-super-secret-value",
      DEMO_FIXTURE: "true",
    };
    const pub = readPublicConfig(source);
    expect(pub.model).toBe("grok-4.7");
    expect(pub.sttModel).toBe("grok-voice-transcribe-2.0");
    expect(pub.maxInputChars).toBe(6000);
    expect(pub.fixture).toBe(true);
    expect(JSON.stringify(pub)).not.toContain("sk-super-secret-value");
    expect(readEnv(source).apiKey).toBe("sk-super-secret-value");
    expect(readEnv({}).model).toBe("grok-4.7");
  });
});
