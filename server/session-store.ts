import session, { type SessionData } from "express-session";
import { db } from "./db.js";

export class SQLiteSessionStore extends session.Store {
  get(sid: string, callback: (error?: unknown, session?: SessionData | null) => void) {
    try {
      const row = db.prepare("SELECT data, expires FROM sessions WHERE sid = ?").get(sid) as
        { data: string; expires: number } | undefined;
      if (!row) return callback(null, null);
      if (row.expires <= Date.now()) {
        db.prepare("DELETE FROM sessions WHERE sid = ?").run(sid);
        return callback(null, null);
      }
      callback(null, JSON.parse(row.data) as SessionData);
    } catch (error) {
      callback(error);
    }
  }

  set(sid: string, value: SessionData, callback?: (error?: unknown) => void) {
    try {
      const expires = value.cookie.expires ? new Date(value.cookie.expires).getTime() : Date.now() + 86400000;
      db.prepare("DELETE FROM sessions WHERE expires <= ?").run(Date.now());
      db.prepare(`INSERT INTO sessions (sid, data, expires) VALUES (?, ?, ?)
        ON CONFLICT(sid) DO UPDATE SET data=excluded.data, expires=excluded.expires`)
        .run(sid, JSON.stringify(value), expires);
      callback?.(null);
    } catch (error) {
      callback?.(error);
    }
  }

  touch(sid: string, value: SessionData, callback?: (error?: unknown) => void) {
    try {
      const expires = value.cookie.expires ? new Date(value.cookie.expires).getTime() : Date.now() + 86400000;
      db.prepare("UPDATE sessions SET expires = ? WHERE sid = ?").run(expires, sid);
      callback?.(null);
    } catch (error) {
      callback?.(error);
    }
  }

  destroy(sid: string, callback?: (error?: unknown) => void) {
    try {
      db.prepare("DELETE FROM sessions WHERE sid = ?").run(sid);
      callback?.(null);
    } catch (error) {
      callback?.(error);
    }
  }
}
