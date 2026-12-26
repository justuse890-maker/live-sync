/**
 * ocrAssets.ts — small helper for loading the bundled OCR language files.
 *
 * The web build ships `eng.traineddata.gz`; the Android build packages the same file as plain `eng.traineddata`
 * (the .gz name is stripped), so asking for the .gz version there is a 404 and scanning fails. We ask the app which
 * name exists instead of guessing the platform.
 */
export async function detectGzip(langPath: string, lang: string, fetchImpl: typeof fetch = fetch): Promise<boolean> {
  const first = lang.split("+")[0];
  try {
    const res = await fetchImpl(`${langPath}/${first}.traineddata.gz`, { method: "HEAD" });
    return !!res.ok;
  } catch {
    return true;
  }
}
