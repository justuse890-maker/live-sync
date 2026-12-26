import { describe, expect, it } from "vitest";
import { detectGzip } from "../src/app/lib/ocrAssets";

const fakeFetch = (available: string[]) => async (url: string) => ({ ok: available.includes(url) } as Response);

// Real finding on a phone: the Android build packages "eng.traineddata.gz" as "eng.traineddata", so asking for the
// .gz file returned 404 and every scan ended in "Couldn't read this image".
describe("detectGzip", () => {
  it("uses the .gz language file when the app serves it (web build)", async () => {
    expect(await detectGzip("https://x/ocr/lang", "eng", fakeFetch(["https://x/ocr/lang/eng.traineddata.gz"]) as any)).toBe(true);
  });
  it("falls back to the plain file when the .gz is missing (Android build)", async () => {
    expect(await detectGzip("https://x/ocr/lang", "eng", fakeFetch(["https://x/ocr/lang/eng.traineddata"]) as any)).toBe(false);
  });
  it("on a network error it assumes the web default", async () => {
    const boom = async () => { throw new Error("offline"); };
    expect(await detectGzip("https://x/ocr/lang", "eng", boom as any)).toBe(true);
  });
  it("checks the first language of a combined setting like eng+hin", async () => {
    expect(await detectGzip("https://x/ocr/lang", "eng+hin", fakeFetch(["https://x/ocr/lang/eng.traineddata"]) as any)).toBe(false);
  });
});
