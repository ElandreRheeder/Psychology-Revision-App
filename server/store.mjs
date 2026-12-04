import { DatabaseSync } from 'node:sqlite';
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { promisify } from 'node:util';

const derive = promisify(scrypt);
const saltSize = 16;
export const hashToken = value => createHash('sha256').update(value).digest('hex');
export const token = (size=32) => randomBytes(size).toString('base64url');
export const passwordOkay = value => typeof value==='string' && value.length>=12 &&
  value.length<=128 && Buffer.byteLength(value)<=512 && value.trim().length>=12;

export async function passwordHash(password,salt=token(saltSize)) {
  const key=await derive(password,salt,32,{N:32768,r:8,p:3,maxmem:48*1024*1024});
  return {salt, hash:key.toString('hex')};
}
export async function checkPassword(password,salt,hash) {
  const candidate=await passwordHash(password,salt);
  return timingSafeEqual(Buffer.from(hash,'hex'),Buffer.from(candidate.hash,'hex'));
}

export function openStore(path) {
  if(path!==':memory:') mkdirSync(dirname(path),{recursive:true,mode:0o700});
  const db=new DatabaseSync(path,{enableForeignKeyConstraints:true});
  db.exec(`
    PRAGMA journal_mode=WAL;
    PRAGMA busy_timeout=3000;
    CREATE TABLE IF NOT EXISTS classes (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      invite_hash TEXT NOT NULL UNIQUE
    );
    CREATE TABLE IF NOT EXISTS students (
      id TEXT PRIMARY KEY,
      class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
      alias TEXT NOT NULL UNIQUE COLLATE NOCASE,
      salt TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      avatar TEXT NOT NULL,
      listed INTEGER NOT NULL DEFAULT 0,
      progress TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      recovery_hash TEXT UNIQUE,
      recovery_expires INTEGER
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS sessions_by_student ON sessions(student_id);
    CREATE INDEX IF NOT EXISTS sessions_by_expiry ON sessions(expires_at);
    CREATE TABLE IF NOT EXISTS received_events (
      student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      id TEXT NOT NULL,
      PRIMARY KEY (student_id, id)
    );
    CREATE TABLE IF NOT EXISTS quiz_solves (
      student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      question_id TEXT NOT NULL,
      PRIMARY KEY (student_id, question_id)
    );
    CREATE INDEX IF NOT EXISTS ranked_students ON students(class_id,listed);
  `);
  return db;
}
export function transact(db,work) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result=work();
    db.exec('COMMIT');
    return result;
  } catch(error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
