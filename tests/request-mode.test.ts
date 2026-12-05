import { describe, expect, it } from "vitest";
import { MISSING_KEY_MESSAGE, resolveRequestMode } from "@/lib/request-mode";
import { testEnv } from "./helpers";

describe("resolveRequestMode", () => {
  it("uses a visitor key for live calls even when fixture mode is on", () => {
    const result = resolveRequestMode("visitor-key", testEnv({ fixture: true, apiKey: "" }));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.mode).toEqual({ kind: "live", apiKey: "visitor-key" });
  });

  it("uses the server key when fixture is off", () => {
    const result = resolveRequestMode(undefined, testEnv({ fixture: false, apiKey: "server-key" }));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.mode).toEqual({ kind: "live", apiKey: "server-key" });
  });

  it("returns fixture when demo mode is on and no key was supplied", () => {
    const result = resolveRequestMode("", testEnv({ fixture: true, apiKey: "" }));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.mode).toEqual({ kind: "fixture" });
  });

  it("prefers a visitor key over a configured server key", () => {
    const result = resolveRequestMode("visitor-key", testEnv({ fixture: false, apiKey: "server-key" }));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.mode).toEqual({ kind: "live", apiKey: "visitor-key" });
  });

  it("returns unavailable when fixture is off and no key exists", () => {
    const result = resolveRequestMode(undefined, testEnv({ fixture: false, apiKey: "" }));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.mode).toEqual({
      kind: "unavailable",
      status: 503,
      message: MISSING_KEY_MESSAGE,
    });
  });

  it("rejects an invalid visitor key", () => {
    const result = resolveRequestMode("bad\nkey", testEnv({ fixture: true }));
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.status).toBe(400);
  });
});