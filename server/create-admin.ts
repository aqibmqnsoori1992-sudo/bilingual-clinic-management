import "dotenv/config";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { db, transaction } from "./db.js";

const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();

if (!email || !z.string().email().safeParse(email).success) {
  console.error("Set a valid ADMIN_EMAIL before running npm run create-admin.");
  process.exit(1);
}
if (db.prepare("SELECT id FROM users WHERE email = ?").get(email)) {
  console.error("An account with that email already exists.");
  process.exit(1);
}

const create = () => transaction(() => {
  let clinic = db.prepare("SELECT id FROM clinics ORDER BY id LIMIT 1").get() as { id: number } | undefined;
  if (!clinic) {
    const result = db.prepare("INSERT INTO clinics (name) VALUES (?)").run("Ummid Clinic");
    clinic = { id: Number(result.lastInsertRowid) };
  }
  const generatedPassword = randomBytes(48).toString("base64url");
  db.prepare("INSERT INTO users (clinic_id, email, password_hash) VALUES (?, ?, ?)").run(
    clinic.id,
    email,
    bcrypt.hashSync(generatedPassword, 12),
  );
});
create();
console.log("Admin account created with full clinic access. No patient records or demo data were created.");
console.log("A unique random bootstrap password was hashed and discarded. Set your login password with: ADMIN_EMAIL=<email> npm run reset-admin");
db.close();
