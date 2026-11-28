import { openDB, type DBSchema } from "idb";
import { caseSchema, exportBundleSchema, type CaseRecord, type ExportBundle } from "@/lib/schemas/case";

interface ImageRecord {
  id: string;
  mediaType: string;
  blob: Blob;
}

interface ExpertDB extends DBSchema {
  cases: { key: string; value: CaseRecord };
  images: { key: string; value: ImageRecord };
}

function database() {
  return openDB<ExpertDB>("expertdesk", 1, {
    upgrade(db) {
      db.createObjectStore("cases", { keyPath: "id" });
      db.createObjectStore("images");
    },
  });
}

export async function listCases(): Promise<CaseRecord[]> {
  const cases = await (await database()).getAll("cases");
  return cases.sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
}

export async function getCase(id: string): Promise<CaseRecord | undefined> {
  return (await database()).get("cases", id);
}

export async function saveCase(record: CaseRecord): Promise<void> {
  await (await database()).put("cases", record);
}

export async function deleteCase(id: string): Promise<void> {
  const db = await database();
  const existing = await db.get("cases", id);
  if (existing?.image) await db.delete("images", existing.image.id);
  await db.delete("cases", id);
}

export async function saveImage(id: string, mediaType: string, blob: Blob): Promise<void> {
  await (await database()).put("images", { id, mediaType, blob }, id);
}

export async function getImage(id: string): Promise<ImageRecord | undefined> {
  return (await database()).get("images", id);
}

export async function exportBundle(): Promise<ExportBundle> {
  const db = await database();
  const cases = await db.getAll("cases");
  const images: ExportBundle["images"] = [];
  for (const image of await db.getAll("images")) {
    const bytes = new Uint8Array(await image.blob.arrayBuffer());
    let binary = "";
    for (const byte of bytes) binary += String.fromCharCode(byte);
    images.push({ id: image.id, mediaType: image.mediaType, dataBase64: btoa(binary) });
  }
  return { version: 1, exportedAt: new Date().toISOString(), cases, images };
}

export async function importBundle(raw: unknown): Promise<number> {
  const bundle = exportBundleSchema.parse(raw);
  const db = await database();
  for (const record of bundle.cases) {
    await db.put("cases", caseSchema.parse(record));
  }
  for (const image of bundle.images) {
    const binary = atob(image.dataBase64);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
    await db.put(
      "images",
      { id: image.id, mediaType: image.mediaType, blob: new Blob([bytes], { type: image.mediaType }) },
      image.id,
    );
  }
  return bundle.cases.length;
}
