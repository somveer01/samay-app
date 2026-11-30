import { createHash, randomInt, timingSafeEqual } from 'node:crypto';
import type { Db } from '../db/index.ts';

export const OTP_TTL_MS = 10 * 60 * 1000;
export const OTP_RESEND_MS = 60 * 1000;
export const OTP_MAX_ATTEMPTS = 5;

const hash = (email: string, code: string) => createHash('sha256').update(`${email}:${code}`).digest('hex');

export function newCode(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, '0');
}

interface OtpRow {
  code_hash: string;
  expires_at: number;
  sent_at: number;
  attempts: number;
}

/** Returns ms to wait if a code was sent too recently, else stores the new code and returns 0. */
export function storeCode(db: Db, email: string, code: string, now = Date.now()): number {
  const row = db.prepare('SELECT sent_at FROM otp_codes WHERE email = ?').get(email) as { sent_at: number } | undefined;
  if (row && now - row.sent_at < OTP_RESEND_MS) return OTP_RESEND_MS - (now - row.sent_at);
  db.prepare(
    `INSERT INTO otp_codes (email, code_hash, expires_at, sent_at, attempts) VALUES (?, ?, ?, ?, 0)
     ON CONFLICT (email) DO UPDATE SET code_hash = excluded.code_hash, expires_at = excluded.expires_at,
       sent_at = excluded.sent_at, attempts = 0`
  ).run(email, hash(email, code), now + OTP_TTL_MS, now);
  return 0;
}

export type CheckResult = { ok: true } | { ok: false; reason: 'no_code' | 'expired' | 'too_many' | 'wrong_code'; attemptsLeft?: number };

export function checkCode(db: Db, email: string, code: string, now = Date.now()): CheckResult {
  const row = db.prepare('SELECT code_hash, expires_at, sent_at, attempts FROM otp_codes WHERE email = ?').get(email) as OtpRow | undefined;
  if (!row) return { ok: false, reason: 'no_code' };
  if (now > row.expires_at) return { ok: false, reason: 'expired' };
  if (row.attempts >= OTP_MAX_ATTEMPTS) return { ok: false, reason: 'too_many' };

  const a = Buffer.from(hash(email, code), 'hex');
  const b = Buffer.from(row.code_hash, 'hex');
  if (a.length === b.length && timingSafeEqual(a, b)) {
    db.prepare('DELETE FROM otp_codes WHERE email = ?').run(email);
    return { ok: true };
  }
  db.prepare('UPDATE otp_codes SET attempts = attempts + 1 WHERE email = ?').run(email);
  const left = OTP_MAX_ATTEMPTS - row.attempts - 1;
  return left > 0 ? { ok: false, reason: 'wrong_code', attemptsLeft: left } : { ok: false, reason: 'too_many' };
}
