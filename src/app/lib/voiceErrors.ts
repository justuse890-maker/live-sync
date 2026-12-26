/**
 * voiceErrors.ts — what to tell the user when voice capture stops, instead of failing silently.
 * Returns null for a deliberate stop. Every message ends with the Manual tab as the way forward.
 */
export function explainSpeechError(code?: string): string | null {
  switch (code) {
    case "aborted": return null;
    case "not-allowed":
    case "service-not-allowed":
      return "The microphone is turned off for this app. Allow it in your phone's Settings, under Apps, LiveSync, Permissions, or type the entry in the Manual tab.";
    case "no-speech": return "I didn't hear anything. Tap the mic and speak close to the phone, or use the Manual tab.";
    case "audio-capture": return "I couldn't use the microphone. Check that no other app is using it, or use the Manual tab.";
    case "network": return "Speech recognition needs internet, or an offline speech pack from your phone's voice settings. You can also use the Manual tab.";
    case "language-not-supported": return "Your phone's speech recognition doesn't support this language. Pick another language above, or use the Manual tab.";
    default: return "Voice capture stopped unexpectedly. Try again, or type the entry in the Manual tab.";
  }
}

/**
 * The phone's own recogniser reports plain-text messages or Android error numbers ("Error 6" = no speech heard).
 * Map them onto the same help text. Anything unrecognised gets the generic message that points at Manual.
 */
export function explainNativeSpeechError(err: unknown): string | null {
  const m = String((err as any)?.message ?? err ?? "").toLowerCase();
  if (/permission|not.?allowed/.test(m)) return explainSpeechError("not-allowed");
  if (/no match|timeout|error 6\b|error 7\b/.test(m)) return explainSpeechError("no-speech");
  if (/network|error 1\b|error 2\b/.test(m)) return explainSpeechError("network");
  if (/error 9\b/.test(m)) return explainSpeechError("not-allowed");
  if (/error 3\b|audio/.test(m)) return explainSpeechError("audio-capture");
  if (/error 12\b|error 13\b|language/.test(m)) return explainSpeechError("language-not-supported");
  if (/error 8\b|busy/.test(m)) return "The speech service is busy. Wait a moment and tap the mic again, or use the Manual tab.";
  return explainSpeechError(undefined);
}

/**
 * Android's recogniser can stop without any words and without a usable error (for example when the offline speech
 * pack for the chosen language is missing). Say what to try instead of leaving the screen on "Listening…".
 */
export function explainSilentStop(): string {
  return "I didn't hear anything. Try again close to the phone. If it keeps happening, your phone may need the offline speech pack for this language (Google app, Settings, Voice, Offline speech recognition), or pick another language above, or use the Manual tab.";
}
