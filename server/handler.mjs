import { createHash } from 'node:crypto';
import { emptyProgress, makeAlias, validAvatar } from './catalogue.mjs';
import { activityValidator } from './progress.mjs';
import { checkPassword, hashToken, passwordHash, passwordOkay, token, transact } from './store.mjs';

const sessionAge=7*86400;
const maximumBody=48*1024;
const safeAlias=/^[a-z]{4,28}\d{0,2}$/i;
const recoveryPattern=/^[a-z0-9_-]{16,48}$/i;

class RequestError extends Error {
  constructor(status,message) {super(message);this.status=status;}
}
const fail=(status,message)=>{throw new RequestError(status,message);};

async function readJson(request) {
  if(request.headers.get('content-type')?.split(';',1)[0]!=='application/json') {
    fail(415,'Send data as JSON.');
  }
  if(Number(request.headers.get('content-length'))>maximumBody) fail(413,'This request is too large.');
  const reader=request.body?.getReader();
  if(!reader) fail(400,'This request is missing data.');
  const chunks=[];
  let size=0;
  try {
    for(;;) {
      const {done,value}=await reader.read();
      if(done) break;
      size+=value.length;
      if(size>maximumBody) {
        await reader.cancel();
        fail(413,'This request is too large.');
      }
      chunks.push(Buffer.from(value));
    }
    const data=JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if(!data||Array.isArray(data)||typeof data!=='object') fail(400,'Invalid request data.');
    return data;
  } catch(error) {
    if(error instanceof RequestError) throw error;
    fail(400,'Invalid request data.');
  }
}

function requestLimit() {
  const buckets=new Map();
  let cleanAfter=0;
  return (key,maximum,now,interval=600000) => {
    if(now>=cleanAfter) {
      for(const [id,record] of buckets) if(record.until<=now) buckets.delete(id);
      cleanAfter=now+60000;
    }
    let record=buckets.get(key);
    if(!record||record.until<=now) {
      if(buckets.size>=15000) fail(429,'Try again in a few minutes.');
      record={until:now+interval,total:0};
      buckets.set(key,record);
    }
    if(++record.total>maximum) fail(429,'Too many attempts. Try again in a few minutes.');
  };
}

export function createHandler(db,{origin,html,clock=Date.now}) {
  const secure=origin.startsWith('https:');
  const cookieName=secure?'__Host-quest_session':'quest_session';
  const scriptHashes=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(match=>
    "'sha256-"+createHash('sha256').update(match[1]).digest('base64')+"'");
  const securityHeaders={
    'X-Content-Type-Options':'nosniff',
    'Referrer-Policy':'no-referrer',
    'Cross-Origin-Resource-Policy':'same-origin',
    'Permissions-Policy':'camera=(), microphone=(), geolocation=()',
    'Content-Security-Policy':"default-src 'none'; script-src "+scriptHashes.join(' ')+"; style-src 'unsafe-inline'; img-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
    ...(secure?{'Strict-Transport-Security':'max-age=31536000'}:{})
  };
  const site=html.replace('data-accounts="off"','data-accounts="on"');
  const json=(body,status=200,extra={})=>Response.json(body,{
    status,headers:{...securityHeaders,'Cache-Control':'no-store',...extra}
  });
  const limit=requestLimit();
  const dummySalt=token(16);
  const dummyHash='00'.repeat(32);
  let passwordsInFlight=0;
  const hashWork=async work=>{
    if(passwordsInFlight>=6) fail(429,'Sign-in is busy. Try again shortly.');
    passwordsInFlight++;
    try{return await work();}finally{passwordsInFlight--;}
  };

  const studentByAlias=db.prepare('SELECT * FROM students WHERE alias=? COLLATE NOCASE');
  const byId=db.prepare('SELECT s.*, c.name AS class_name FROM students s JOIN classes c ON c.id=s.class_id WHERE s.id=?');
  const studentSession=db.prepare(`
    SELECT s.*, c.name AS class_name FROM sessions v
    JOIN students s ON s.id=v.student_id
    JOIN classes c ON c.id=s.class_id
    WHERE v.token_hash=? AND v.expires_at>?
  `);
  const sessionInsert=db.prepare('INSERT INTO sessions (token_hash,student_id,expires_at) VALUES (?,?,?)');
  const sessionRemove=db.prepare('DELETE FROM sessions WHERE token_hash=?');
  const removeExpired=db.prepare('DELETE FROM sessions WHERE expires_at<=?');
  const sessionCookie=(key,age)=>cookieName+'='+key+'; Path=/; Max-Age='+age+
    '; HttpOnly; SameSite=Strict'+(secure?'; Secure':'');
  const sessionKey=request=>{
    const value=(request.headers.get('cookie')||'').split(';').map(item=>item.trim()).
      find(item=>item.startsWith(cookieName+'='))?.slice(cookieName.length+1)||'';
    return /^[a-z0-9_-]{43}$/i.test(value)?hashToken(value):null;
  };
  const avatarJson=({character,colour,emblem})=>JSON.stringify({character,colour,emblem});
  const setSession=(student,request,now)=>{
    const key=token();
    transact(db,()=>{
      removeExpired.run(now);
      const previous=sessionKey(request);
      if(previous) sessionRemove.run(previous);
      sessionInsert.run(hashToken(key),student.id,now+sessionAge*1000);
    });
    return json({student:publicStudent(student),progress:JSON.parse(student.progress)},200,
      {'Set-Cookie':sessionCookie(key,sessionAge)});
  };
  const quizPoints=db.prepare('SELECT COUNT(*)*10 AS points FROM quiz_solves WHERE student_id=?');
  const publicStudent=student=>({
    id:student.id,alias:student.alias,avatar:JSON.parse(student.avatar),
    listed:!!student.listed,className:student.class_name,points:quizPoints.get(student.id).points
  });
  const updateProfile=db.prepare('UPDATE students SET avatar=?, listed=? WHERE id=?');
  const updateProgress=db.prepare('UPDATE students SET progress=? WHERE id=?');
  const applyActivity=activityValidator(db);
  const classByInvite=db.prepare('SELECT id FROM classes WHERE invite_hash=?');
  const insertStudent=db.prepare(`
    INSERT INTO students (id,class_id,alias,salt,password_hash,avatar,listed,progress,created_at)
    VALUES (?,?,?,?,?,?,?,?,?)
  `);
  const leaderboard=db.prepare(`
    WITH scores AS (
      SELECT s.id, s.alias, s.avatar, COUNT(q.question_id)*10 AS points
      FROM students s JOIN quiz_solves q ON q.student_id=s.id
      WHERE s.class_id=? AND s.listed=1
      GROUP BY s.id
    ),
    ranked AS (
      SELECT *, RANK() OVER (ORDER BY points DESC) AS rank FROM scores
    )
    SELECT id, alias, avatar, points, rank FROM ranked
    WHERE rank<=25 OR id=?
    ORDER BY rank, alias COLLATE NOCASE LIMIT 250
  `);
  const byRecovery=db.prepare('SELECT id FROM students WHERE recovery_hash=? AND recovery_expires>?');
  const replacePassword=db.prepare(`
    UPDATE students SET salt=?,password_hash=?,recovery_hash=NULL,recovery_expires=NULL
    WHERE id=? AND recovery_hash=? AND recovery_expires>?
  `);
  const revokeSessions=db.prepare('DELETE FROM sessions WHERE student_id=?');

  return async function handle(request,peer='local') {
    const {pathname}=new URL(request.url);
    const {method}=request;
    const now=clock();
    try {
      if(method==='GET'&&(pathname==='/'||pathname==='/index.html')) {
        return new Response(site,{headers:{...securityHeaders,'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-cache'}});
      }
      if(!pathname.startsWith('/api/')) return json({error:'Page not found.'},404);
      if(method==='POST'&&request.headers.get('origin')!==origin) fail(403,'Open Psychology Quest from its school address.');
      const key=sessionKey(request);
      const student=key?studentSession.get(key,now):null;
      const expected=request.headers.get('x-quest-account');
      if(expected&&student?.id!==expected&&pathname!=='/api/logout') fail(401,'Sign in again to use this account.');
      if(method==='GET'&&pathname==='/api/session') {
        return json(student?{student:publicStudent(student),progress:JSON.parse(student.progress)}:{student:null});
      }
      if(method==='POST'&&pathname==='/api/signup') {
        limit('signup:'+peer,100,now);
        if(student) fail(409,'Sign out before creating another account.');
        const data=await readJson(request);
        const alias=makeAlias(data.adjective,data.noun,data.number);
        if(!alias||!validAvatar(data.avatar)||typeof data.listed!=='boolean') fail(400,'Choose an alias and avatar.');
        if(!passwordOkay(data.password)) fail(400,'Choose a passphrase with at least 12 characters.');
        const invite=typeof data.invite==='string'?data.invite.trim():'';
        const inviteHash=hashToken(invite);
        if(!recoveryPattern.test(invite)||!classByInvite.get(inviteHash)) fail(400,'This class code isn’t valid.');
        if(studentByAlias.get(alias)) fail(409,'That alias is taken. Try adding a number.');
        const {salt,hash}=await hashWork(()=>passwordHash(data.password));
        const id=token(18);
        transact(db,()=>{
          const selectedClass=classByInvite.get(inviteHash);
          if(!selectedClass) fail(400,'This class code isn’t valid.');
          if(studentByAlias.get(alias)) fail(409,'That alias is taken. Try adding a number.');
          insertStudent.run(id,selectedClass.id,alias,salt,hash,avatarJson(data.avatar),Number(data.listed),JSON.stringify(emptyProgress()),now);
        });
        return setSession(byId.get(id),request,now);
      }
      if(method==='POST'&&pathname==='/api/login') {
        limit('login:'+peer,160,now);
        if(student) fail(409,'Sign out before switching accounts.');
        const data=await readJson(request);
        const alias=typeof data.alias==='string'?data.alias.trim():'';
        if(!safeAlias.test(alias)||!passwordOkay(data.password)) fail(401,'Check your alias and passphrase.');
        limit('login-alias:'+alias.toLowerCase(),12,now);
        const account=studentByAlias.get(alias);
        const accepted=await hashWork(()=>checkPassword(data.password,account?.salt??dummySalt,account?.password_hash??dummyHash));
        if(!account||!accepted||byId.get(account.id)?.password_hash!==account.password_hash) fail(401,'Check your alias and passphrase.');
        return setSession(byId.get(account.id),request,now);
      }
      if(method==='POST'&&pathname==='/api/recover') {
        limit('recover:'+peer,80,now);
        if(student) fail(409,'Sign out before resetting a passphrase.');
        const data=await readJson(request);
        const code=typeof data.code==='string'?data.code.trim():'';
        if(!recoveryPattern.test(code)||!passwordOkay(data.password)) fail(400,'Check the recovery code and new passphrase.');
        const recovery=hashToken(code);
        const account=byRecovery.get(recovery,now);
        if(!account) fail(400,'This recovery code is invalid or expired.');
        const {salt,hash}=await hashWork(()=>passwordHash(data.password));
        transact(db,()=>{
          if(!replacePassword.run(salt,hash,account.id,recovery,clock()).changes) fail(400,'This recovery code is invalid or expired.');
          revokeSessions.run(account.id);
        });
        return setSession(byId.get(account.id),request,clock());
      }
      if(method==='POST'&&pathname==='/api/logout') {
        if(expected&&student&&student.id!==expected) return json({student:null});
        if(key) sessionRemove.run(key);
        return json({student:null},200,{'Set-Cookie':sessionCookie('',0)});
      }
      if(!student) fail(401,'Sign in to use your class account.');
      if(method==='GET'&&pathname==='/api/leaderboard') {
        const entries=leaderboard.all(student.class_id,student.id).map(({id,alias,avatar,points,rank})=>({
          isYou:id===student.id,alias,avatar:JSON.parse(avatar),points,rank
        }));
        return json({entries,className:student.class_name,points:quizPoints.get(student.id).points});
      }
      if(method==='POST'&&pathname==='/api/profile') {
        if(expected!==student.id) fail(401,'Sign in again to save your profile.');
        const data=await readJson(request);
        if(!validAvatar(data.avatar)||typeof data.listed!=='boolean') fail(400,'Choose a valid avatar and leaderboard setting.');
        if(!studentSession.get(key,clock())) fail(401,'Sign in again to save your profile.');
        updateProfile.run(avatarJson(data.avatar),Number(data.listed),student.id);
        return json({student:publicStudent(byId.get(student.id))});
      }
      if(method==='POST'&&pathname==='/api/activity') {
        if(expected!==student.id) fail(401,'Sign in again to sync your activity.');
        limit('activity:'+student.id,160,now,60000);
        const {events}=await readJson(request);
        const progress=transact(db,()=>{
          const current=studentSession.get(key,clock());
          if(!current) fail(401,'Sign in again to sync your activity.');
          const state=JSON.parse(current.progress);
          if(!applyActivity(state,current,events,clock())) fail(400,'Some activity could not be saved.');
          updateProgress.run(JSON.stringify(state),current.id);
          return state;
        });
        return json({progress,points:quizPoints.get(student.id).points});
      }
      return json({error:'Page not found.'},404);
    } catch(error) {
      if(error instanceof RequestError) return json({error:error.message},error.status);
      console.error('Psychology Quest request failed:', error.name, error.code??'');
      return json({error:'The app could not save that request. Try again shortly.'},500);
    }
  };
}
