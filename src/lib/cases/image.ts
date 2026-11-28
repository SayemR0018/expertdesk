const MAX_EDGE = 1600;
const MAX_ORIGINAL = 4 * 1024 * 1024;
const MAX_BASE64 = 3_200_000;

export async function prepareImage(file: File): Promise<{ mediaType: "image/jpeg"; dataBase64: string; blob: Blob } | { error: string }> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    return { error: "Use a JPEG, PNG, or WebP image." };
  }
  if (file.size > MAX_ORIGINAL) {
    return { error: "Images must be 4 MB or smaller." };
  }
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) return { error: "This browser could not read that image." };
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  let quality = 0.72;
  let blob = await canvasToBlob(canvas, quality);
  while (blob.size * 1.37 > MAX_BASE64 && quality > 0.4) {
    quality -= 0.1;
    blob = await canvasToBlob(canvas, quality);
  }
  const dataBase64 = await blobToBase64(blob);
  if (dataBase64.length > MAX_BASE64) {
    return { error: "That image is still too large to send. Crop it and try again." };
  }
  return { mediaType: "image/jpeg", dataBase64, blob };
}

function canvasToBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("blob"))),
      "image/jpeg",
      quality,
    );
  });
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? "");
      resolve(result.split(",")[1] ?? "");
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}
