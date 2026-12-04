import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createHandler } from '../server/handler.mjs';
import { openStore, hashToken, token } from '../server/store.mjs';
import { questionMap } from '../server/catalogue.mjs';

const origin='https://quest.example.edu';
const html=readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');
const password='river lantern cabin';
const avatar={character:'owl',colour:'violet',emblem:'moon'};
const question=questionMap.values().next().value;
const nextQuestion=[...questionMap.values()][1];
const now=Date.parse('2026-12-04T04:00:00.000Z');
const day='2026-12-04';
const entry=(kind,key,data={})=>({id:randomUUID(),kind,key,day,...data});

function classroom(db,name) {
  const code=token(15);
  db.prepare('INSERT INTO classes (name,invite_hash) VALUES (?,?)').run(name,hashToken(code));
  return code;
}

function requester(handle) {
  return async (path,{data,session,site=origin,expected=session?.student.id}={})=>{
    const response=await handle(new Request(origin+path,{
      method:data===undefined?'GET':'POST',
      headers:{
        ...(data===undefined?{}:{Origin:site,'Content-Type':'application/json'}),
        ...(session?{Cookie:session.cookie}:{}),
        ...(expected?{'X-Quest-Account':expected}:{})
      },
      ...(data===undefined?{}:{body:JSON.stringify(data)})
    }));
    const body=await response.json();
    return {status:response.status,...body,cookie:response.headers.get('set-cookie')?.split(';')[0],headers:response.headers};
  };
}

async function signup(call,options) {
  const data={invite:options.invite,adjective:options.adjective,noun:options.noun??'Otter',
    number:options.number??'',password,avatar:options.avatar??avatar,listed:options.listed??true};
  const result=await call('/api/signup',{data});
  assert.equal(result.status,200,result.error);
  return result;
}
const correct=item=>entry('answer',item.id,{choice:item.correct,hint:false,combo:1});
const wrong=item=>entry('answer',item.id,{choice:item.wrong[0],hint:false,combo:0});

test('accounts, sync, leaderboard, session boundaries and recovery',async t=>{
  const directory=mkdtempSync(join(tmpdir(),'quest-tests-'));
  t.after(()=>rmSync(directory,{recursive:true,force:true}));
  const dbPath=join(directory,'quest.sqlite');
  let db=openStore(dbPath);
  t.after(()=>db.close());
  let time=now;
  const makeHandler=()=>createHandler(db,{origin,html,clock:()=>time});
  let handle=makeHandler();
  let call=requester(handle);
  const classA=classroom(db,'A2 Psychology A');
  const classB=classroom(db,'A2 Psychology B');

  const front=await handle(new Request(origin+'/'));
  assert.match(await front.text(),/data-accounts="on"/);
  assert.match(front.headers.get('content-security-policy'),/script-src 'sha256-/);
  assert.equal((await call('/api/leaderboard')).status,401);
  assert.equal((await call('/api/signup',{site:'https://other.example',data:{}})).status,403);
  assert.equal((await call('/api/signup',{data:{invite:classA,adjective:'Student Name',noun:'Otter',number:'',password,avatar,listed:true}})).status,400);
  assert.equal((await call('/api/signup',{data:{invite:'invalid-invalid-invalid',adjective:'Solar',noun:'Otter',number:'',password,avatar,listed:true}})).status,400);

  const a=await signup(call,{invite:classA,adjective:'Curious',avatar:{...avatar,private:'ignore'}});
  const peer=await signup(call,{invite:classA,adjective:'Bright',listed:false});
  const b=await signup(call,{invite:classB,adjective:'Lunar'});
  assert.equal(a.student.alias,'CuriousOtter');
  assert.deepEqual(a.student.avatar,avatar);
  assert.equal(a.student.className,'A2 Psychology A');
  assert.match(a.headers.get('set-cookie'),/HttpOnly; SameSite=Strict; Secure/);
  assert.equal(a.headers.get('cache-control'),'no-store');
  assert.equal((await call('/api/signup',{data:{invite:classB,adjective:'Curious',noun:'Otter',number:'',password,avatar,listed:true}})).status,409);
  assert.equal((await call('/api/login',{data:{alias:a.student.alias,password:'incorrect passphrase'}})).status,401);

  const events=[
    entry('visit',question.lessonId),
    entry('bookmark',question.lessonId,{active:true}),
    wrong(question),
    correct(question),
    entry('lesson',question.lessonId,{points:2}),
    entry('award','sequence:0',{points:24})
  ];
  const first=await call('/api/activity',{session:a,data:{events}});
  assert.equal(first.status,200,first.error);
  assert.equal(first.points,10);
  assert.equal(first.progress.xp,54);
  assert.deepEqual(first.progress.stats,{correct:1,total:2,combo:1});
  assert.equal(first.progress.recalls[question.id].due,'2026-12-07');
  assert.equal(first.progress.starred[question.lessonId],true);

  const retry=await call('/api/activity',{session:a,data:{events}});
  assert.deepEqual(retry.progress,first.progress);
  assert.equal(retry.points,10);
  const rollback=await call('/api/activity',{session:a,data:{events:[
    correct(nextQuestion),entry('award','question:invented',{points:50000})
  ]}});
  assert.equal(rollback.status,400);
  assert.equal((await call('/api/leaderboard',{session:a})).points,10);
  assert.equal((await call('/api/activity',{session:b,expected:a.student.id,data:{events:[correct(nextQuestion)]}})).status,401);

  await call('/api/activity',{session:peer,data:{events:[correct(question),correct(nextQuestion)]}});
  await call('/api/activity',{session:b,data:{events:[correct(question),correct(nextQuestion)]}});
  let board=await call('/api/leaderboard',{session:a});
  assert.deepEqual(board.entries.map(row=>[row.alias,row.points,row.rank,row.isYou]),[['CuriousOtter',10,1,true]]);
  assert.equal(Object.hasOwn(board.entries[0],'id'),false);
  const afterToggle=await call('/api/profile',{session:peer,data:{avatar:{character:'frog',colour:'mint',emblem:'psi'},listed:true}});
  assert.equal(afterToggle.status,200);
  assert.equal(afterToggle.student.avatar.character,'frog');
  board=await call('/api/leaderboard',{session:a});
  assert.deepEqual(board.entries.map(row=>[row.alias,row.points,row.rank]),[['BrightOtter',20,1],['CuriousOtter',10,2]]);
  const isolated=await call('/api/leaderboard',{session:b});
  assert.deepEqual(isolated.entries.map(row=>row.alias),['LunarOtter']);

  const loggedOut=await call('/api/logout',{session:a,data:{}});
  assert.match(loggedOut.headers.get('set-cookie'),/Max-Age=0/);
  assert.equal((await call('/api/session',{session:a,expected:''})).student,null);
  assert.equal((await call('/api/leaderboard',{session:a})).status,401);

  db.close();
  db=openStore(dbPath);
  handle=makeHandler();
  call=requester(handle);
  const renewed=await call('/api/login',{data:{alias:'curiousotter',password}});
  assert.equal(renewed.status,200);
  assert.equal(renewed.progress.xp,54);
  assert.equal(renewed.progress.starred[question.lessonId],true);
  assert.equal(renewed.student.points,10);

  const recovery=token(15);
  db.prepare('UPDATE students SET recovery_hash=?,recovery_expires=? WHERE id=?').run(hashToken(recovery),now+1800000,a.student.id);
  const reset=await call('/api/recover',{data:{code:recovery,password:'fresh passphrase long'}});
  assert.equal(reset.status,200);
  assert.equal(reset.progress.xp,54);
  assert.equal((await call('/api/leaderboard',{session:renewed})).status,401);
  assert.equal((await call('/api/recover',{data:{code:recovery,password:'another long passphrase'}})).status,400);
  assert.equal((await call('/api/login',{data:{alias:a.student.alias,password}})).status,401);
  time+=8*86400000;
  assert.equal((await call('/api/session',{session:reset,expected:''})).student,null);
});
