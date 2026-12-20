import "dotenv/config";
import crypto from "node:crypto";
import path from "node:path";
import fs from "node:fs";
import express, { type NextFunction, type Request, type Response } from "express";
import session from "express-session";
import bcrypt from "bcryptjs";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { db, transaction } from "./db.js";
import { SQLiteSessionStore } from "./session-store.js";

declare module "express-session" {
  interface SessionData {
    userId?: number;
    clinicId?: number;
    role?: string;
  }
}

const production = process.env.NODE_ENV === "production";
const secret = process.env.SESSION_SECRET ?? (production ? "" : crypto.randomBytes(32).toString("hex"));
if (secret.length < 32) throw new Error("SESSION_SECRET must contain at least 32 characters.");
const port = Number(process.env.PORT ?? 3001);
const host = process.env.HOST ?? "127.0.0.1";
const dataDirectory = path.resolve("./data");
fs.mkdirSync(dataDirectory, { recursive: true });

const app = express();
app.disable("x-powered-by");
if (production) app.set("trust proxy", 1);
app.use(helmet({ contentSecurityPolicy: production ? undefined : false }));
app.use(express.json({ limit: "32kb" }));
app.use("/api", (_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});
app.use(session({
  store: new SQLiteSessionStore(),
  name: "ummid.sid",
  secret,
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: "strict", secure: production, maxAge: 8 * 60 * 60 * 1000 },
}));

app.use("/api", (req, res, next) => {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
  const origin = req.get("origin");
  try {
    if (!origin || new URL(origin).host !== req.get("host")) return res.status(403).json({ error: "Request origin not allowed." });
  } catch {
    return res.status(403).json({ error: "Request origin not allowed." });
  }
  next();
});

const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 8, standardHeaders: true, legacyHeaders: false });
app.get("/api/session", (req, res) => {
  if (!req.session.userId || !req.session.clinicId) return res.json({ user: null });
  const user = db.prepare("SELECT email, role FROM users WHERE id = ? AND clinic_id = ?").get(
    req.session.userId, req.session.clinicId,
  );
  if (!user) return req.session.destroy(() => res.json({ user: null }));
  res.json({ user });
});

app.post("/api/login", loginLimiter, async (req, res, next) => {
  try {
    const input = z.object({
      email: z.string().email().max(254),
      password: z.string().min(1).max(72).refine((value) => Buffer.byteLength(value, "utf8") <= 72),
    }).safeParse(req.body);
    if (!input.success) return res.status(400).json({ error: "Enter a valid email and password." });
    const user = db.prepare("SELECT id, clinic_id AS clinicId, email, password_hash AS passwordHash, role FROM users WHERE email = ?")
      .get(input.data.email.trim().toLowerCase()) as { id: number; clinicId: number; email: string; passwordHash: string; role: string } | undefined;
    if (!user || !(await bcrypt.compare(input.data.password, user.passwordHash))) {
      return res.status(401).json({ error: "Email or password is incorrect." });
    }
    req.session.regenerate((error) => {
      if (error) return next(error);
      req.session.userId = user.id;
      req.session.clinicId = user.clinicId;
      req.session.role = user.role;
      req.session.save((saveError) => saveError ? next(saveError) : res.json({ user: { email: user.email, role: user.role } }));
    });
  } catch (error) {
    next(error);
  }
});

app.post("/api/logout", (req, res) => req.session.destroy((error) => {
  if (error) return res.status(500).json({ error: "Could not end the session." });
  res.clearCookie("ummid.sid", { httpOnly: true, sameSite: "strict", secure: production });
  res.json({ ok: true });
}));

function authenticated(req: Request, res: Response, next: NextFunction) {
  if (!req.session.userId || !req.session.clinicId) return res.status(401).json({ error: "Please sign in again." });
  const user = db.prepare("SELECT role FROM users WHERE id = ? AND clinic_id = ?")
    .get(req.session.userId, req.session.clinicId) as { role: string } | undefined;
  if (!user) return req.session.destroy(() => res.status(401).json({ error: "Please sign in again." }));
  if (user.role !== "admin") return res.status(403).json({ error: "Administrator access is required." });
  req.session.role = user.role;
  next();
}
app.use("/api/data", authenticated);

const clinicId = (req: Request) => req.session.clinicId!;
const date = z.iso.date();
const patientSchema = z.object({
  name: z.string().trim().min(1).max(120), age: z.coerce.number().int().min(0).max(125),
  gender: z.enum(["male", "female", "other"]), phone: z.string().trim().min(7).max(20),
  address: z.string().trim().max(500).default(""), history: z.string().trim().max(2000).default(""),
  visitDate: date,
});
const medicineSchema = z.object({
  name: z.string().trim().min(1).max(120), company: z.string().trim().max(120).default(""),
  quantity: z.coerce.number().int().min(0).max(1000000), purchasePrice: z.coerce.number().min(0).max(10000000),
  sellingPrice: z.coerce.number().min(0).max(10000000), expiryDate: date,
});
const expenseSchema = z.object({
  category: z.string().trim().min(1).max(80), amount: z.coerce.number().positive().max(100000000),
  note: z.string().trim().max(500).default(""), expenseDate: date,
});

const patientsQuery = `SELECT id, printf('UM-%04d', id) AS patientId, name, age, gender, phone, address, history,
  visit_date AS visitDate FROM patients WHERE clinic_id = ? ORDER BY visit_date DESC, id DESC`;
const medicinesQuery = `SELECT id, name, company, quantity, purchase_price AS purchasePrice,
  selling_price AS sellingPrice, expiry_date AS expiryDate FROM medicines WHERE clinic_id = ? ORDER BY name`;

app.get("/api/data", (req, res) => {
  const clinic = clinicId(req);
  const bills = db.prepare(`SELECT b.id, printf('B-%04d', b.id) AS billNo, b.patient_id AS patientId,
    p.name AS patientName, b.subtotal, b.discount, b.total, b.bill_date AS billDate,
    (SELECT json_group_array(json_object('medicineName', medicine_name, 'quantity', quantity,
      'unitPrice', unit_price, 'lineTotal', line_total)) FROM bill_items WHERE bill_id = b.id) AS items
    FROM bills b JOIN patients p ON p.id = b.patient_id WHERE b.clinic_id = ? ORDER BY b.bill_date DESC, b.id DESC`).all(clinic);
  const expenses = db.prepare(`SELECT id, category, amount, note, expense_date AS expenseDate FROM expenses
    WHERE clinic_id = ? ORDER BY expense_date DESC, id DESC`).all(clinic);
  const visits = db.prepare(`SELECT id, patient_id AS patientId, visit_date AS visitDate, notes
    FROM patient_visits WHERE clinic_id = ? ORDER BY visit_date DESC, id DESC`).all(clinic);
  res.json({
    patients: db.prepare(patientsQuery).all(clinic),
    visits,
    medicines: db.prepare(medicinesQuery).all(clinic),
    bills: bills.map((bill) => ({ ...bill, items: JSON.parse(bill.items as string) })),
    expenses,
  });
});

app.post("/api/data/patients", (req, res) => {
  const parsed = patientSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Check patient details." });
  const p = parsed.data;
  const result = db.prepare(`INSERT INTO patients (clinic_id, name, age, gender, phone, address, history, visit_date)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).run(clinicId(req), p.name, p.age, p.gender, p.phone, p.address, p.history, p.visitDate);
  db.prepare("INSERT INTO patient_visits (clinic_id, patient_id, visit_date) VALUES (?, ?, ?)")
    .run(clinicId(req), result.lastInsertRowid, p.visitDate);
  res.status(201).json(db.prepare(`SELECT id, printf('UM-%04d', id) AS patientId, name, age, gender, phone,
    address, history, visit_date AS visitDate FROM patients WHERE clinic_id = ? AND id = ?`)
    .get(clinicId(req), result.lastInsertRowid));
});
app.put("/api/data/patients/:id", (req, res) => {
  const parsed = patientSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Check patient details." });
  const p = parsed.data;
  const existing = db.prepare("SELECT visit_date AS visitDate FROM patients WHERE id=? AND clinic_id=?")
    .get(req.params.id, clinicId(req)) as { visitDate: string } | undefined;
  if (!existing) return res.status(404).json({ error: "Patient not found." });
  const result = db.prepare(`UPDATE patients SET name=?, age=?, gender=?, phone=?, address=?, history=?, visit_date=?
    WHERE id=? AND clinic_id=?`).run(p.name, p.age, p.gender, p.phone, p.address, p.history, p.visitDate, req.params.id, clinicId(req));
  if (!result.changes) return res.status(404).json({ error: "Patient not found." });
  if (existing.visitDate !== p.visitDate) {
    db.prepare("INSERT INTO patient_visits (clinic_id, patient_id, visit_date) VALUES (?, ?, ?)")
      .run(clinicId(req), req.params.id, p.visitDate);
  }
  res.json({ ok: true });
});
app.post("/api/data/patients/:id/visits", (req, res) => {
  const parsed = z.object({ visitDate: date, notes: z.string().trim().max(1000).default("") }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Check visit details." });
  const patient = db.prepare("SELECT id FROM patients WHERE id=? AND clinic_id=?").get(req.params.id, clinicId(req));
  if (!patient) return res.status(404).json({ error: "Patient not found." });
  const insertVisit = () => transaction(() => {
    const result = db.prepare("INSERT INTO patient_visits (clinic_id, patient_id, visit_date, notes) VALUES (?, ?, ?, ?)")
      .run(clinicId(req), req.params.id, parsed.data.visitDate, parsed.data.notes);
    db.prepare("UPDATE patients SET visit_date=? WHERE id=? AND clinic_id=?")
      .run(parsed.data.visitDate, req.params.id, clinicId(req));
    return result;
  });
  const result = insertVisit();
  res.status(201).json({ id: Number(result.lastInsertRowid), patientId: Number(req.params.id), ...parsed.data });
});
app.delete("/api/data/patients/:id", (req, res) => {
  const hasBills = db.prepare("SELECT 1 FROM bills WHERE patient_id=? AND clinic_id=? LIMIT 1").get(req.params.id, clinicId(req));
  if (hasBills) return res.status(409).json({ error: "This patient has billing history and cannot be deleted." });
  const result = db.prepare("DELETE FROM patients WHERE id=? AND clinic_id=?").run(req.params.id, clinicId(req));
  if (!result.changes) return res.status(404).json({ error: "Patient not found." });
  res.json({ ok: true });
});

app.post("/api/data/medicines", (req, res) => {
  const parsed = medicineSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Check medicine details." });
  const m = parsed.data;
  const result = db.prepare(`INSERT INTO medicines (clinic_id,name,company,quantity,purchase_price,selling_price,expiry_date)
    VALUES (?,?,?,?,?,?,?)`).run(clinicId(req), m.name, m.company, m.quantity, m.purchasePrice, m.sellingPrice, m.expiryDate);
  res.status(201).json({ id: Number(result.lastInsertRowid), ...m });
});
app.put("/api/data/medicines/:id", (req, res) => {
  const parsed = medicineSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Check medicine details." });
  const m = parsed.data;
  const result = db.prepare(`UPDATE medicines SET name=?,company=?,quantity=?,purchase_price=?,selling_price=?,expiry_date=?
    WHERE id=? AND clinic_id=?`).run(m.name, m.company, m.quantity, m.purchasePrice, m.sellingPrice, m.expiryDate, req.params.id, clinicId(req));
  if (!result.changes) return res.status(404).json({ error: "Medicine not found." });
  res.json({ ok: true });
});
app.delete("/api/data/medicines/:id", (req, res) => {
  const result = db.prepare("DELETE FROM medicines WHERE id=? AND clinic_id=?").run(req.params.id, clinicId(req));
  if (!result.changes) return res.status(404).json({ error: "Medicine not found." });
  res.json({ ok: true });
});

app.post("/api/data/expenses", (req, res) => {
  const parsed = expenseSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Check expense details." });
  const e = parsed.data;
  const result = db.prepare(`INSERT INTO expenses (clinic_id,category,amount,note,expense_date) VALUES (?,?,?,?,?)`)
    .run(clinicId(req), e.category, e.amount, e.note, e.expenseDate);
  res.status(201).json({ id: Number(result.lastInsertRowid), ...e });
});
app.delete("/api/data/expenses/:id", (req, res) => {
  const result = db.prepare("DELETE FROM expenses WHERE id=? AND clinic_id=?").run(req.params.id, clinicId(req));
  if (!result.changes) return res.status(404).json({ error: "Expense not found." });
  res.json({ ok: true });
});

const billSchema = z.object({
  patientId: z.coerce.number().int().positive(),
  discount: z.coerce.number().min(0).max(10000000).default(0),
  billDate: date,
  items: z.array(z.object({ medicineId: z.coerce.number().int().positive(), quantity: z.coerce.number().int().positive().max(100000) })).min(1),
});
app.post("/api/data/bills", (req, res, next) => {
  try {
    const parsed = billSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Check bill details." });
    const input = parsed.data;
      const createBill = () => transaction(() => {
      const patient = db.prepare("SELECT id FROM patients WHERE id=? AND clinic_id=?").get(input.patientId, clinicId(req));
      if (!patient) throw new Error("Choose a patient registered at this clinic.");
      const quantities = new Map<number, number>();
      input.items.forEach((item) => quantities.set(item.medicineId, (quantities.get(item.medicineId) ?? 0) + item.quantity));
      const medicines = Array.from(quantities, ([medicineId, quantity]) => {
        const medicine = db.prepare(`SELECT id,name,quantity,selling_price AS price FROM medicines WHERE id=? AND clinic_id=?`)
          .get(medicineId, clinicId(req)) as { id: number; name: string; quantity: number; price: number } | undefined;
        if (!medicine || medicine.quantity < quantity) throw new Error("Medicine not found or stock is insufficient.");
        return { ...medicine, quantity, lineTotal: medicine.price * quantity };
      });
      const subtotal = medicines.reduce((sum, item) => sum + item.lineTotal, 0);
      if (input.discount > subtotal) throw new Error("Discount cannot exceed the bill subtotal.");
      const result = db.prepare("INSERT INTO bills (clinic_id,patient_id,subtotal,discount,total,bill_date) VALUES (?,?,?,?,?,?)")
        .run(clinicId(req), input.patientId, subtotal, input.discount, subtotal - input.discount, input.billDate);
      const insertItem = db.prepare(`INSERT INTO bill_items (bill_id,medicine_id,medicine_name,quantity,unit_price,line_total)
        VALUES (?,?,?,?,?,?)`);
      const updateStock = db.prepare("UPDATE medicines SET quantity=quantity-? WHERE id=? AND clinic_id=?");
      medicines.forEach((item) => {
        insertItem.run(result.lastInsertRowid, item.id, item.name, item.quantity, item.price, item.lineTotal);
        updateStock.run(item.quantity, item.id, clinicId(req));
      });
      return Number(result.lastInsertRowid);
    });
    const id = createBill();
    res.status(201).json({ id });
  } catch (error) {
    if (error instanceof Error && !error.message.includes("constraint")) return res.status(400).json({ error: error.message });
    next(error);
  }
});

app.use("/api", (_req, res) => res.status(404).json({ error: "Not found." }));
if (production) {
  const clientBuild = path.resolve("dist");
  app.use(express.static(clientBuild));
  app.get("*", (_req, res) => res.sendFile(path.join(clientBuild, "index.html")));
}
app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error("Request failed", error);
  res.status(500).json({ error: "Something went wrong. Please try again." });
});

app.listen(port, host, () => console.log(`Ummid Clinic API listening on ${host}:${port}`));
