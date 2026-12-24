import { createHash, randomUUID } from "node:crypto";
import { open, readFile, rename } from "node:fs/promises";
import { join } from "node:path";
export async function atomic(dir: string, name: string, value: unknown) {
  return atomicText(dir, name, JSON.stringify(value));
}
export async function atomicText(dir: string, name: string, content: string) {
  const tmp = join(dir, randomUUID());
  const file = await open(tmp, "wx", 0o600);
  try {
    await file.writeFile(content);
    await file.sync();
  } finally {
    await file.close();
  }
  await rename(tmp, join(dir, name));
  const folder = await open(dir, "r");
  try {
    await folder.sync();
  } finally {
    await folder.close();
  }
}

export const digest = (value: unknown) =>
  createHash("sha256").update(JSON.stringify(value)).digest("hex");

type Stage =
  | "investigation"
  | "repair"
  | "verification"
  | "validation"
  | "proposal"
  | "quality";
export async function receipt<T>(
  dir: string,
  stage: Stage,
  binding: string,
  compute: () => Promise<T>,
): Promise<T> {
  const file = `${stage}.receipt.json`;
  let previous: string | undefined;
  try {
    previous = await readFile(join(dir, file), "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
  if (previous !== undefined) {
    const { record, checksum } = JSON.parse(previous);
    if (
      record.stage !== stage ||
      record.binding !== binding ||
      digest(record) !== checksum
    )
      throw Error("Invalid stage receipt");
    return record.value;
  }
  const value = await compute();
  const record = { binding, stage, value };
  await atomic(dir, file, { record, checksum: digest(record) });
  return value;
}
