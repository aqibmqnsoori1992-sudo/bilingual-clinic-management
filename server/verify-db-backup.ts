import "dotenv/config";
import { createDecipheriv } from "node:crypto";
import { chmodSync, mkdtempSync, openSync, readSync, closeSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { createReadStream, createWriteStream } from "node:fs";
import { pipeline } from "node:stream/promises";
import { DatabaseSync } from "node:sqlite";

const input = process.env.BACKUP_FILE;
if (!input) {
  console.error("Set BACKUP_FILE to an encrypted .sqlite.enc backup.");
  process.exit(1);
}

const backupPath = path.resolve(input);
const keyPath = `${backupPath}.key`;
const header = Buffer.from("UMMDB001");
const size = statSync(backupPath).size;
if (size < header.length + 12 + 16) {
  console.error("Backup file format is invalid or truncated.");
  process.exit(1);
}
const headerAndIv = Buffer.alloc(header.length + 12);
const tag = Buffer.alloc(16);
const file = openSync(backupPath, "r");
try {
  readSync(file, headerAndIv, 0, headerAndIv.length, 0);
  readSync(file, tag, 0, tag.length, size - tag.length);
} finally {
  closeSync(file);
}
if (!headerAndIv.subarray(0, header.length).equals(header)) {
  console.error("Backup file format is invalid or truncated.");
  process.exit(1);
}
const key = readFileSync(keyPath);
if (key.length !== 32) {
  console.error("Backup decryption key is missing or invalid.");
  process.exit(1);
}

const temporaryDirectory = mkdtempSync(path.join(tmpdir(), "ummid-restore-check-"));
chmodSync(temporaryDirectory, 0o700);
const restoredPath = path.join(temporaryDirectory, "restored.sqlite");

try {
  const iv = headerAndIv.subarray(header.length);
  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  await pipeline(
    createReadStream(backupPath, { start: header.length + 12, end: size - 17 }),
    decipher,
    createWriteStream(restoredPath, { flags: "wx", mode: 0o600 }),
  );
  chmodSync(restoredPath, 0o600);
  const restored = new DatabaseSync(restoredPath, { readOnly: true });
  const integrity = restored.prepare("PRAGMA integrity_check").get() as { integrity_check: string };
  if (integrity.integrity_check !== "ok") throw new Error("Restored database failed SQLite integrity check.");
  const tables = restored.prepare("SELECT count(*) AS count FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")
    .get() as { count: number };
  restored.close();
  if (tables.count < 1) throw new Error("Restored database has no application tables.");
  console.log("Encrypted backup authentication, decryption, restore, and SQLite integrity checks passed.");
} catch (error) {
  console.error(error instanceof Error ? error.message : "Backup restore verification failed.");
  process.exitCode = 1;
} finally {
  rmSync(temporaryDirectory, { recursive: true, force: true });
}
