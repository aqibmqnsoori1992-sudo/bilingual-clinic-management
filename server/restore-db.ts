import "dotenv/config";
import { createDecipheriv } from "node:crypto";
import {
  chmodSync, createReadStream, createWriteStream, existsSync, linkSync, mkdirSync,
  mkdtempSync, openSync, readFileSync, readSync, closeSync, rmSync, statSync, unlinkSync,
} from "node:fs";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import { DatabaseSync } from "node:sqlite";

const input = process.env.BACKUP_FILE;
if (!input) {
  console.error("Set BACKUP_FILE to an encrypted .sqlite.enc backup.");
  process.exit(1);
}

const backupPath = path.resolve(input);
const databasePath = path.resolve(process.env.DATABASE_PATH ?? "./data/ummid-clinic.sqlite");
const keyPath = `${backupPath}.key`;
const header = Buffer.from("UMMDB001");
const size = statSync(backupPath).size;
if (size < header.length + 12 + 16) {
  console.error("Backup file format is invalid or truncated.");
  process.exit(1);
}
const headerAndIv = Buffer.alloc(header.length + 12);
const tag = Buffer.alloc(16);
const descriptor = openSync(backupPath, "r");
try {
  readSync(descriptor, headerAndIv, 0, headerAndIv.length, 0);
  readSync(descriptor, tag, 0, tag.length, size - tag.length);
} finally {
  closeSync(descriptor);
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

const sidecars = [`${databasePath}-wal`, `${databasePath}-shm`];
if (existsSync(databasePath) || sidecars.some(existsSync)) {
  console.error("Restore refused: the database or SQLite sidecars already exist. Stop the app and preserve/move them before restoring.");
  process.exit(1);
}
const databaseDirectory = path.dirname(databasePath);
const defaultDatabase = !process.env.DATABASE_PATH;
mkdirSync(databaseDirectory, { recursive: true, mode: 0o700 });
if (defaultDatabase) chmodSync(databaseDirectory, 0o700);

const temporaryDirectory = mkdtempSync(path.join(databaseDirectory, ".ummid-restore-"));
chmodSync(temporaryDirectory, 0o700);
const decryptedPath = path.join(temporaryDirectory, "restored.sqlite");

try {
  const decipher = createDecipheriv("aes-256-gcm", key, headerAndIv.subarray(header.length));
  decipher.setAuthTag(tag);
  await pipeline(
    createReadStream(backupPath, { start: header.length + 12, end: size - 17 }),
    decipher,
    createWriteStream(decryptedPath, { flags: "wx", mode: 0o600 }),
  );
  chmodSync(decryptedPath, 0o600);
  const restored = new DatabaseSync(decryptedPath, { readOnly: true });
  const integrity = restored.prepare("PRAGMA integrity_check").get() as { integrity_check: string };
  const tables = restored.prepare("SELECT count(*) AS count FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")
    .get() as { count: number };
  restored.close();
  if (integrity.integrity_check !== "ok" || tables.count < 1) {
    throw new Error("Restored database failed integrity or schema checks.");
  }
  const finalTempPath = path.join(databaseDirectory, `.${path.basename(databasePath)}.${process.pid}.restore`);
  try {
    linkSync(decryptedPath, finalTempPath);
    chmodSync(finalTempPath, 0o600);
    linkSync(finalTempPath, databasePath);
  } finally {
    if (existsSync(finalTempPath)) unlinkSync(finalTempPath);
  }
  console.log("Database restored and verified. Restart the application to use it.");
} catch (error) {
  console.error(error instanceof Error ? error.message : "Database restore failed.");
  process.exitCode = 1;
} finally {
  rmSync(temporaryDirectory, { recursive: true, force: true });
}
