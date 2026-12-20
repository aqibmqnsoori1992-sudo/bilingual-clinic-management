# Ummid Clinic Manager

Bilingual Clinic Management System

A Hindi-first, bilingual clinic administration MVP for patients, medicine inventory, billing, expenses, and reports. The interface does not generate diagnoses, prescriptions, or treatment recommendations.

## Run locally

Requirements: Node.js 22.16 or later and npm.

```bash
npm install
npm run build
cp .env.example .env
```

Set `SESSION_SECRET` in `.env` to a unique random value of at least 32 characters. Create the first administrator account:

```bash
ADMIN_EMAIL=owner@example.com npm run create-admin
```

Account creation generates a unique random bootstrap password locally, stores only its bcrypt hash, and discards the password without printing it. No patients, medicines, or other demo records are seeded. Before signing in, set a password through the hidden-input reset command:

```bash
ADMIN_EMAIL=owner@example.com npm run reset-admin
```

Enter and confirm a unique password in the interactive terminal; the input is not echoed or logged. The reset clears existing sessions. Keep local shell access restricted because only a trusted local operator should be able to reset an administrator password.

Start the app:

```bash
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) and sign in with the administrator credentials you created. The Vite development server and Express API bind to `127.0.0.1` by default; Vite proxies API requests to port 3001. Development sessions use a temporary secret if `SESSION_SECRET` is not set; existing sessions expire when the server restarts.

## Use the app

- Switch Hindi/English with the language control in the top bar. Hindi is the default.
- Add and search patients, edit their administrative details, review visit notes and billing history, or record a new visit.
- Add medicines and update stock. Items at or below 10 units are marked low stock.
- Create a bill for a registered patient. The app checks available stock, calculates the total and discount, updates inventory, and offers a print dialog.
- Record rent, electricity, medicine purchases, and other expenses. Dashboard profit is billed income minus recorded expenses.
- Open Reports to download an Excel-compatible `.xls` workbook or print/save a PDF from the browser's print dialog. Reports are generated for the selected date/month; PDF export uses the browser's “Save as PDF” option.
- Destructive patient, medicine, and expense actions ask for confirmation. Patients with billing history cannot be deleted.

## Data and security notes

- Patient and clinic records live in the server-side SQLite database (`data/ummid-clinic.sqlite` by default), never browser local storage. API data routes require an authenticated session and are scoped by clinic ID.
- Login uses bcrypt password hashes, server-side SQLite sessions, HTTP-only/SameSite cookies, login rate limiting, same-origin checks for writes, and security headers. Use HTTPS in production; secure cookies are enabled when `NODE_ENV=production`.
- The SQLite database is restricted to the service account (`0600` file permissions; `0700` for the default data directory). API responses are marked `no-store`; clinic-data endpoints require an active administrator account.
- `npm run backup-db` creates a consistent SQLite snapshot, encrypts it with AES-256-GCM, and stores the encrypted file plus its separate random key in a private `0700` directory outside the project. Set `BACKUP_DIR` to a protected location on a separate storage device for off-host backups. Protect and back up the `.key` file separately; the database backup cannot be restored without it.
- Test a recovery without changing the live database by running `BACKUP_FILE=/path/to/backup.sqlite.enc npm run verify-db-backup`. This decrypts into a temporary restricted directory, opens the restored copy read-only, runs SQLite `integrity_check`, and removes the temporary restore.
- To restore operationally, stop the application first and retain an encrypted backup of any current database. Move the stopped database and any `-wal`/`-shm` sidecars to a separate protected location, then run `BACKUP_FILE=/path/to/backup.sqlite.enc npm run restore-db`. Restore refuses to overwrite a database or sidecar, authenticates/decrypts to a temporary file, validates the SQLite integrity, and installs the restored database with restricted permissions. Restart only after verification.
- The schema includes clinic ownership and staff roles as a base for future account separation, but staff management, subscriptions, payments, cloud backup, and multi-clinic administration are not implemented.
- This local MVP is not a production medical-record hosting service: SQLite files are not encrypted at rest, and the sample deployment has no managed backups or external security review. Do not enter real patient information until the deployment has appropriate encryption, HTTPS, access policies, backups, and operational/privacy review for your jurisdiction.
- Demo sample data is synthetic only. The product makes no government-approval or ABDM-certification claims.

## Production build

Build the client and server, set a persistent `SESSION_SECRET` (at least 32 characters), then run the compiled server behind an HTTPS reverse proxy:

```bash
npm run build
NODE_ENV=production SESSION_SECRET='replace-with-a-long-random-secret' npm start
```

The production server serves the built client and API on `127.0.0.1:3001` by default. Put an HTTPS reverse proxy in front; do not bind this app directly to a public interface. Persist and back up the `data/` directory securely.
