import "dotenv/config";
import { createCipheriv, randomBytes } from "node:crypto";
import { createReadStream, createWriteStream, chmodSync, mkdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pipeline, Transform } from "node:stream";
import { promisify } from "node:util";
import { DatabaseSync, backup } from "node:sqlite";

const pipelineAsync = promisify(pipeline);
const databasePath = path.resolve(process.env.DATABASE_PATH ?? "./data/ummid-clinic.sqlite");
const backupDirectory = path.resolve(
  process.env.BACKUP_DIR ?? path.join(path.dirname(databasePath), "..", "..", ".ummid-clinic-backups"),
);
const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
const backupPath = path.join(backupDirectory, `ummid-clinic-${timestamp}.sqlite.enc`);
const keyPath = `${backupPath}.key`;
const temporaryDatabase = `${backupPath}.sqlite.tmp`;
const temporaryBackup = `${backupPath}.tmp`;
const header = Buffer.from("UMMDB001");

if (databasePath === backupPath || !statSync(databasePath, { throwIfNoEntry: false })?.isFile()) {
  console.error("Clinic database was not found; no backup was created.");
  process.exit(1);
}

mkdirSync(backupDirectory, { recursive: true, mode: 0o700 });
chmodSync(backupDirectory, 0o700);
if (!process.env.DATABASE_PATH) chmodSync(path.dirname(databasePath), 0o700);
chmodSync(databasePath, 0o600);
const key = randomBytes(32);
const iv = randomBytes(12);
writeFileSync(keyPath, key, { flag: "wx", mode: 0o600 });

let source: DatabaseSync | undefined;
try {
  source = new DatabaseSync(databasePath);
  await backup(source, temporaryDatabase);
  chmodSync(temporaryDatabase, 0o600);
  const verificationDb = new DatabaseSync(temporaryDatabase, { readOnly: true });
  const integrity = verificationDb.prepare("PRAGMA integrity_check").get() as { integrity_check: string };
  verificationDb.close();
  if (integrity.integrity_check !== "ok") throw new Error("SQLite backup integrity check failed.");

  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const appendTag = new Transform({
    transform(chunk, _encoding, callback) { callback(null, chunk); },
    flush(callback) {
      this.push(cipher.getAuthTag());
      callback();
    },
  });
  const output = createWriteStream(temporaryBackup, { flags: "wx", mode: 0o600 });
  output.write(Buffer.concat([header, iv]));
  await pipelineAsync(createReadStream(temporaryDatabase), cipher, appendTag, output);
  chmodSync(temporaryBackup, 0o600);
  await import("node:fs/promises").then(({ rename }) => rename(temporaryBackup, backupPath));
  console.log("Encrypted database backup created; SQLite integrity check passed.");
  console.log(`Backup file: ${backupPath}`);
  console.log(`Separate decryption key: ${keyPath}`);
} catch (error) {
  rmSync(temporaryBackup, { force: true });
  rmSync(keyPath, { force: true });
  console.error(error instanceof Error ? error.message : "Database backup failed.");
  process.exitCode = 1;
} finally {
  source?.close();
  rmSync(temporaryDatabase, { force: true });
  rmSync(`${temporaryDatabase}-wal`, { force: true });
  rmSync(`${temporaryDatabase}-shm`, { force: true });
}
