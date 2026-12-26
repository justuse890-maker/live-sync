import { describe, expect, it } from "vitest";
import { explainSpeechError } from "../src/app/lib/voiceErrors";

describe("explainSpeechError", () => {
  it("tells the user what to do for a blocked microphone, in plain words", () => {
    for (const code of ["not-allowed", "service-not-allowed"]) {
      const m = explainSpeechError(code)!;
      expect(m).toMatch(/microphone/i);
      expect(m).toMatch(/settings/i);
    }
  });
  it("explains no speech, no mic, and network or language problems", () => {
    expect(explainSpeechError("no-speech")).toMatch(/didn't hear|did not hear/i);
    expect(explainSpeechError("audio-capture")).toMatch(/microphone/i);
    expect(explainSpeechError("network")).toMatch(/internet|offline/i);
    expect(explainSpeechError("language-not-supported")).toMatch(/language/i);
  });
  it("stays silent for a deliberate stop and always returns something for an unknown code", () => {
    expect(explainSpeechError("aborted")).toBeNull();
    expect(explainSpeechError("something-new")).toMatch(/Manual/);
    expect(explainSpeechError(undefined)).toMatch(/Manual/);
  });
  it("points at the Manual tab as the fallback every time", () => {
    for (const c of ["not-allowed", "no-speech", "network", "audio-capture", "language-not-supported", "x"]) expect(explainSpeechError(c)).toMatch(/Manual/);
  });
});

import { explainNativeSpeechError } from "../src/app/lib/voiceErrors";

describe("explainNativeSpeechError (the phone's own recogniser)", () => {
  it("maps the plugin's messages to the same plain-language help", () => {
    expect(explainNativeSpeechError("Missing permission")).toMatch(/microphone/i);
    expect(explainNativeSpeechError("Permission denied")).toMatch(/Settings/);
    expect(explainNativeSpeechError("No match")).toMatch(/didn't hear/i);
    expect(explainNativeSpeechError("Speech timeout")).toMatch(/didn't hear/i);
    expect(explainNativeSpeechError("Network error")).toMatch(/internet|offline/i);
    expect(explainNativeSpeechError("Error 6")).toMatch(/didn't hear/i);
    expect(explainNativeSpeechError("Error 9")).toMatch(/microphone/i);
    expect(explainNativeSpeechError("Error 12")).toMatch(/language/i);
    expect(explainNativeSpeechError("Error 8")).toMatch(/busy|again/i);
  });
  it("never throws and always points at Manual for anything unknown", () => {
    expect(explainNativeSpeechError(undefined)).toMatch(/Manual/);
    expect(explainNativeSpeechError({ message: "weird" } as any)).toMatch(/Manual/);
    expect(explainNativeSpeechError("Recognition service unavailable")).toMatch(/Manual/);
  });
});

import { explainSilentStop } from "../src/app/lib/voiceErrors";

describe("explainSilentStop", () => {
  it("covers the case where the phone's recogniser stops without a word or an error", () => {
    const m = explainSilentStop();
    expect(m).toMatch(/didn't hear|did not hear/i);
    expect(m).toMatch(/offline speech/i);
    expect(m).toMatch(/Manual/);
  });
});
