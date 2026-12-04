import { resolve } from 'node:path';
import { hashToken, openStore, token } from './server/store.mjs';

process.umask(0o077);
const [command,value,...extra]=process.argv.slice(2);
if(extra.length||!value?.trim()||!['create-class','rotate-invite','recover'].includes(command)) {
  console.error('Usage: node manage.mjs create-class "A2 Psychology" | rotate-invite <class-id> | recover <student-alias>');
  process.exit(1);
}
const db=openStore(resolve(process.env.QUEST_DB||'data/psychology-quest.sqlite'));
try {
  const key=token(15);
  if(command==='create-class') {
    const name=value.trim();
    if(name.length>80) throw new Error('Use a class name of up to 80 characters.');
    const {lastInsertRowid}=db.prepare('INSERT INTO classes (name,invite_hash) VALUES (?,?)').run(name,hashToken(key));
    console.log(`Class ${lastInsertRowid} · ${name}\nClass invite code: ${key}`);
  }
  if(command==='rotate-invite') {
    if(!/^\d+$/.test(value)) throw new Error('Enter the numeric class ID.');
    const result=db.prepare('UPDATE classes SET invite_hash=? WHERE id=?').run(hashToken(key),Number(value));
    if(!result.changes) throw new Error('Class not found.');
    console.log('New class invite code: '+key);
  }
  if(command==='recover') {
    const result=db.prepare(
      'UPDATE students SET recovery_hash=?,recovery_expires=? WHERE alias=? COLLATE NOCASE'
    ).run(hashToken(key),Date.now()+1800000,value.trim());
    if(!result.changes) throw new Error('Student alias not found.');
    console.log(`One-time recovery code for ${value}: ${key}\nExpires in 30 minutes.`);
  }
} catch(error) {
  console.error(error.message);
  process.exitCode=1;
} finally {db.close();}
