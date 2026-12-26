/**
 * shareFile.ts — hand a text file to the phone's share sheet (WhatsApp, email, Drive…).
 * Android: write it to the app's cache folder, then share its file URI.
 * Browser: share a File through the Web Share API when supported, otherwise download it.
 */
import { Capacitor } from "@capacitor/core";

export type FileShareResult = "shared" | "downloaded" | "cancelled" | "failed";

export async function shareTextFile(fileName: string, contents: string, message: string, title: string): Promise<FileShareResult> {
  try {
    if (Capacitor.isNativePlatform()) {
      const [{ Filesystem, Directory, Encoding }, { Share }] = await Promise.all([import("@capacitor/filesystem"), import("@capacitor/share")]);
      const written = await Filesystem.writeFile({ path: fileName, data: contents, directory: Directory.Cache, encoding: Encoding.UTF8 });
      await Share.share({ title, text: message, files: [written.uri], dialogTitle: title });
      return "shared";
    }
    const file = new File([contents], fileName, { type: fileName.endsWith(".json") ? "application/json" : "application/octet-stream" });
    const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
    if (nav.share && nav.canShare?.({ files: [file] })) {
      await nav.share({ files: [file], title, text: message });
      return "shared";
    }
    const url = URL.createObjectURL(file);
    const a = Object.assign(document.createElement("a"), { href: url, download: fileName });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    return "downloaded";
  } catch (e: any) {
    if (/cancel|abort|dismiss/i.test(String(e?.message ?? e))) return "cancelled";
    console.error("Could not share file:", e);
    return "failed";
  }
}
