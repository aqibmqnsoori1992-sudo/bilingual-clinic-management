import "dotenv/config";
import bcrypt from "bcryptjs";
import { db, transaction } from "./db.js";

const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
if (!email) {
  console.error("Set ADMIN_EMAIL to the administrator account you want to reset.");
  process.exit(1);
}
const admin = db.prepare("SELECT id FROM users WHERE email = ? AND role = 'admin'").get(email) as { id: number } | undefined;
if (!admin) {
  console.error("No administrator account was found for that email.");
  process.exit(1);
}
if (!process.stdin.isTTY || !process.stdout.isTTY) {
  console.error("Run this command in an interactive terminal so the password can be entered without echo.");
  process.exit(1);
}

function readHidden(prompt: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const input = process.stdin;
    const output = process.stdout;
    let value = "";
    output.write(prompt);
    input.setEncoding("utf8");
    input.setRawMode(true);
    input.resume();
    const finish = (error?: Error) => {
      input.off("data", onData);
      input.setRawMode(false);
      input.pause();
      output.write("\n");
      if (error) reject(error);
      else resolve(value);
    };
    const onData = (chunk: string) => {
      for (const character of chunk) {
        if (character === "\u0003") return finish(new Error("Password reset cancelled."));
        if (character === "\r" || character === "\n") return finish();
        if (character === "\u007f" || character === "\b") value = value.slice(0, -1);
        else if (character >= " " && character !== "\u007f") value += character;
      }
    };
    input.on("data", onData);
  });
}

try {
  const password = await readHidden("New password (12–72 UTF-8 bytes): ");
  const confirmation = await readHidden("Confirm new password: ");
  if (password.length < 12 || Buffer.byteLength(password) > 72) {
    throw new Error("Password must be at least 12 characters and no more than 72 UTF-8 bytes.");
  }
  if (password !== confirmation) throw new Error("Passwords do not match.");
  const hash = await bcrypt.hash(password, 12);
  transaction(() => {
    db.prepare("UPDATE users SET password_hash = ? WHERE id = ? AND role = 'admin'").run(hash, admin.id);
    db.prepare("DELETE FROM sessions").run();
  });
  console.log("Administrator password updated. Password input was not echoed, stored, or logged.");
} catch (error) {
  console.error(error instanceof Error ? error.message : "Password reset failed.");
  process.exitCode = 1;
} finally {
  db.close();
}
