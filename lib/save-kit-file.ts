import { Capacitor } from "@capacitor/core";

/** Hand exports to Android's share sheet, including file managers and storage providers. */
export async function saveKitFile(blob: Blob, fileName: string) {
  if (Capacitor.isNativePlatform()) {
    const [{ Filesystem, Directory }, { Share }] = await Promise.all([
      import("@capacitor/filesystem"),
      import("@capacitor/share"),
    ]);
    const data = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(reader.error);
      reader.onload = () => resolve(String(reader.result).split(",")[1]);
      reader.readAsDataURL(blob);
    });
    const { uri } = await Filesystem.writeFile({
      directory: Directory.Cache,
      path: `exports/${fileName}`,
      data,
      recursive: true,
    });
    await Share.share({ files: [uri], dialogTitle: "Save or share molecule" });
    return;
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
