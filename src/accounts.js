const accountsEnabled=document.body?.dataset.accounts==='on';
let account=null;
let accountReady=!accountsEnabled;
let pendingActivity=[];
let syncTimer=null;
let syncWork=null;
let syncLabel='';
let board=null;
let boardRequest=null;
let accountError='';

async function accountApi(path,data,{keepalive=false}={}) {
  const response=await fetch('/api/'+path,{
    credentials:'same-origin',
    cache:'no-store',
    headers:{
      ...(data===undefined?{}:{'Content-Type':'application/json'}),
      ...(account?{'X-Quest-Account':account.id}:{})
    },
    ...(data===undefined?{}:{method:'POST',body:JSON.stringify(data),keepalive})
  });
  const result=await response.json();
  if(!response.ok) {
    const error=new Error(result.error||'The app could not complete that request.');
    error.status=response.status;
    throw error;
  }
  return result;
}
function privateStorage(storage,key,fallback) {
  try {return JSON.parse(storage.getItem(key))??fallback;}
  catch {return fallback;}
}
const draftKey = () => storageKey+'-drafts-'+account.id;
const pendingKey = () => storageKey+'-pending-'+account.id;
function saveAccountDrafts() {
  try { localStorage.setItem(draftKey(),JSON.stringify(state.written)); }
  catch { storageWorks=false; }
}
function savePending() {
  try {sessionStorage.setItem(pendingKey(),JSON.stringify(pendingActivity));}catch {}
}
function updateSyncLabel(message) {
  syncLabel=message;
  const line=document.querySelector('#sync-label');
  if(line) line.textContent=message;
}
function trackActivity(kind,key,fields={}) {
  if(!account) return;
  pendingActivity.push({id:crypto.randomUUID(),kind,key,day:localDay(),...fields});
  savePending();
  updateSyncLabel('Saving progress…');
  clearTimeout(syncTimer);
  syncTimer=setTimeout(()=>flushActivity(),180);
}
function flushActivity() {
  if(syncWork) return syncWork;
  if(!account||!pendingActivity.length) return Promise.resolve(true);
  const id=account.id;
  updateSyncLabel('Saving progress…');
  syncWork=(async()=>{
    try {
      while(account?.id===id&&pendingActivity.length) {
        const events=pendingActivity.slice(0,50);
        const result=await accountApi('activity',{events},{keepalive:true});
        if(account?.id!==id) return false;
        pendingActivity.splice(0,events.length);
        savePending();
        account.points=result.points;
        board=null;
        if(!pendingActivity.length) {
          const written=state.written;
          state={...emptyState(),...result.progress,written};
          updateXp();
        }
      }
      updateSyncLabel('Progress synced');
      return true;
    } catch(error) {
      if(account?.id===id) updateSyncLabel(error.status===401?'Session expired. Sign in again to sync.':'Progress is waiting to sync on this device.');
      return false;
    }
  })().finally(()=>{syncWork=null;});
  return syncWork;
}
function switchAccount(result) {
  account=result.student;
  board=null;
  run=null;
  accountError='';
  if(account) {
    const written=privateStorage(localStorage,draftKey(),{});
    const queued=privateStorage(sessionStorage,pendingKey(),[]);
    pendingActivity=Array.isArray(queued)?queued:[];
    state={...emptyState(),...result.progress,written};
    updateSyncLabel(pendingActivity.length?'Saving progress…':'Progress synced');
    if(pendingActivity.length) flushActivity();
  } else {
    pendingActivity=[];
    state=readState();
    updateSyncLabel('');
  }
  updateXp();
}
async function initialiseAccounts() {
  if(!accountsEnabled) return;
  try {
    const result=await accountApi('session');
    if(result.student) switchAccount(result);
  } catch {
    accountError='The account service is temporarily unavailable.';
  }
  accountReady=true;
  if(account||['account','leaderboard'].includes(routeParts()[0])) render(false);
}
const choiceOptions=(choices,value) => choices.map(([key,label])=>
  '<option value="'+e(key)+'"'+(key===value?' selected':'')+'>'+e(label)+'</option>').join('');
const selectField=(name,label,choices,value)=>'<label class="field"><span>'+e(label)+'</span><select name="'+
  e(name)+'" class="search">'+choiceOptions(choices,value)+'</select></label>';
const passwordField=(label,autocomplete)=>'<label class="field"><span>'+e(label)+'</span><input name="password" class="search" type="password" required minlength="12" maxlength="128" autocomplete="'+autocomplete+'"></label>';
const visibilityOption=listed=>'<label class="join-board"><input type="checkbox" name="listed" '+(listed?'checked':'')+
  '><span>Show my alias and avatar on the class leaderboard</span></label>';
function avatarBadge(avatar,size='') {
  const chosen=validAvatar(avatar)?avatar:defaultAvatar;
  return '<span class="avatar '+size+'" style="--avatar-bg:'+avatarColours[chosen.colour][0]+'" aria-hidden="true">'+
    '<span>'+avatarCharacters[chosen.character][0]+'</span><b>'+avatarEmblems[chosen.emblem][0]+'</b></span>';
}
function avatarGroup(name,title,choices,value,sample) {
  return '<fieldset class="avatar-choice-group"><legend>'+e(title)+'</legend><div class="avatar-choices">'+
    Object.entries(choices).map(([key,[visual,label]])=>'<label class="avatar-choice" title="'+e(label)+'">'+
    '<input class="sr" type="radio" name="'+name+'" value="'+key+'" aria-label="'+e(label)+'"'+(key===value?' checked':'')+
    '><span aria-hidden="true">'+sample(visual)+'</span></label>').join('')+'</div></fieldset>';
}
function avatarFields(avatar) {
  return '<div class="avatar-builder"><div data-avatar-preview>'+avatarBadge(avatar,'avatar-large')+'</div>'+
    '<div class="avatar-options">'+avatarGroup('character','Character',avatarCharacters,avatar.character,e)+
    avatarGroup('colour','Background',avatarColours,avatar.colour,colour=>'<i style="--swatch:'+colour+'"></i>')+
    avatarGroup('emblem','Emblem',avatarEmblems,avatar.emblem,e)+'</div></div>';
}
function aliasBuilder() {
  const pairs=values=>values.map(value=>[value,value]);
  return '<div class="alias-builder"><div class="chips"><strong>Your alias</strong><output data-alias-preview>CuriousOtter</output>'+
    btn('Surprise me','random-alias','light')+'</div><div class="profile-grid">'+
    selectField('adjective','First word',pairs(aliasAdjectives),'Curious')+
    selectField('noun','Second word',pairs(aliasNouns),'Otter')+
    '<label class="field"><span>Number (optional)</span><input class="search" name="number" maxlength="2" inputmode="numeric" pattern="[0-9]{0,2}" autocomplete="off"></label></div></div>';
}
function accountPage() {
  if(!accountsEnabled) return banner('School edition','Student accounts','Use your school’s hosted Psychology Quest address to sign in or join the class leaderboard.')+link('Keep playing offline','home');
  if(!accountReady) return banner('Class account','Checking your session','Your account will appear here once connected.');
  const [,mode]=routeParts();
  const error='<p id="account-error" class="account-note" role="status">'+e(accountError)+'</p>';
  if(account) return banner('Class account','Your profile','Build your avatar and choose whether to appear on the leaderboard.','person','violet')+
    '<div class="grid two"><section class="panel profile-card"><div class="profile-identity"><div id="profile-avatar">'+avatarBadge(account.avatar,'avatar-large')+
    '</div><div><h2>'+e(account.alias)+'</h2><p class="muted">'+e(account.className)+'</p></div></div><p id="sync-label" class="muted" role="status">'+e(syncLabel)+'</p>'+
    '<p>Quiz progress and bookmarks follow your account. Written exam drafts stay in this browser.</p>'+
    '<div class="actions">'+link('Class leaderboard','leaderboard')+btn('Retry sync','account-sync','light')+btn('Sign out','account-logout','light')+'</div>'+error+'</section>'+
    '<form id="account-form" data-account-mode="profile" class="panel account-form"><h2>Design your avatar</h2>'+avatarFields(account.avatar)+
    visibilityOption(account.listed)+'<button class="btn" type="submit">Save profile</button><p class="form-note" role="status"></p></form></div>';
  const signup=mode==='join';
  const recover=mode==='recover';
  const tab=signup?'signup':recover?'recover':'login';
  const title=signup?'Create your student account':recover?'Reset your passphrase':'Sign in to Psychology Quest';
  const intro=signup?'Ask your teacher for a class code, then pick the alias and avatar your classmates can see.':
    recover?'Ask your teacher for a one-time recovery code.':'Save your progress and see how your class is doing.';
  return '<div class="practice">'+banner('Class account',title,intro,'person','violet')+
    '<div class="actions account-tabs">'+link('Sign in','account',tab==='login'?'':'light')+
    link('Join a class','account/join',signup?'':'light')+link('Reset passphrase','account/recover',recover?'':'light')+'</div>'+
    '<form id="account-form" data-account-mode="'+tab+'" class="panel account-form">'+
    (signup?'<label class="field"><span>Class code</span><input class="search" name="invite" required maxlength="48" autocomplete="off" autocapitalize="off" spellcheck="false"></label>'+
      aliasBuilder()+'<h2>Design your avatar</h2>'+avatarFields(defaultAvatar)+visibilityOption(false):
      recover?'<label class="field"><span>Recovery code</span><input class="search" name="code" required maxlength="48" autocomplete="one-time-code" autocapitalize="off" spellcheck="false"></label>':
        '<label class="field"><span>Your alias</span><input class="search" name="alias" required maxlength="30" autocomplete="username" autocapitalize="off" spellcheck="false" placeholder="CuriousOtter"></label>')+
    passwordField(signup||recover?'New passphrase (12+ characters)':'Passphrase',signup||recover?'new-password':'current-password')+
    '<div class="actions"><button type="submit" class="btn gold">'+(signup?'Create account':recover?'Reset and sign in':'Sign in')+'</button>'+
    link('Play as guest','home','light')+'</div><p class="form-note" role="status">'+e(accountError)+'</p></form></div>';
}
function renderAccountNav() {
  if(!accountsEnabled) return;
  const link=document.querySelector('#account-nav');
  const boardLink=document.querySelector('#leaderboard-nav');
  if(!link||!boardLink) return;
  link.hidden=false;
  boardLink.hidden=false;
  link.innerHTML=account?avatarBadge(account.avatar)+'<span>'+e(account.alias)+'</span>':'<span>Sign in</span>';
}
function leaderboardPage() {
  const description='Earn 10 points the first time you answer each quiz question correctly. Your class sees your alias and avatar if you choose to join.';
  if(!accountsEnabled) return banner('School edition','Class leaderboard','Open the school-hosted app to see the leaderboard.');
  if(!account) return banner('Class account','Class leaderboard',description,'trophy','peach')+link('Sign in to your class','account');
  if(!board&&!boardRequest) queueMicrotask(loadBoard);
  const content=board?.error?'<p class="empty">'+e(board.error)+'</p>':board?.entries.length?
    '<div class="table-wrap"><table class="ranking-table"><thead><tr><th scope="col">Rank</th><th scope="col">Player</th><th scope="col">Quiz points</th></tr></thead><tbody>'+
    board.entries.map(entry=>'<tr'+(entry.isYou?' class="ranking-you"':'')+'><td><span class="rank-number rank-'+Math.min(entry.rank,4)+'">'+entry.rank+'</span></td><td><div class="rank-player">'+
      avatarBadge(entry.avatar)+'<strong>'+e(entry.alias)+'</strong>'+(entry.isYou?tag('You','green'):'')+
      '</div></td><td>'+entry.points+'</td></tr>').join('')+'</tbody></table></div>':
    '<p class="empty">'+(board?'No one has joined the board and scored yet.':'Loading your class leaderboard…')+'</p>';
  return banner(account.className,'Class leaderboard',description,'trophy','peach')+
    '<section class="panel toolbar"><div><strong>Your quiz points</strong><p class="points">'+(board?.points??account.points)+'</p>'+
    '<p class="muted">'+(account.listed?'You’re visible to your class after you score.':'Your ranking is private until you opt in.')+'</p></div>'+
    '<div class="actions">'+link(account.listed?'Edit profile':'Join the leaderboard','account','light')+btn('Refresh rankings','board-refresh','light')+'</div></section>'+
    '<section class="section panel" id="ranking" aria-label="Rankings">'+content+'</section>';
}
async function loadBoard() {
  if(!account||boardRequest) return;
  const student=account.id;
  boardRequest=(async()=>{
    try {
      await flushActivity();
      const results=await accountApi('leaderboard');
      if(account?.id===student) board=results;
    } catch(error) {
      if(account?.id===student) board={error:error.message};
    }
  })();
  try {await boardRequest;} finally {boardRequest=null;}
  if(account?.id===student&&routeParts()[0]==='leaderboard') render(false);
}
function formAvatar(form) {
  return Object.fromEntries(['character','colour','emblem'].map(field=>[field,form.elements[field].value]));
}
function refreshAvatar(form) {
  const preview=form.querySelector('[data-avatar-preview]');
  if(preview) preview.innerHTML=avatarBadge(formAvatar(form),'avatar-large');
  const alias=form.querySelector('[data-alias-preview]');
  if(alias) {
    const {adjective,noun,number}=form.elements;
    alias.textContent=makeAlias(adjective.value,noun.value,number.value)||'Use up to two digits';
  }
}
function randomiseAlias() {
  const form=document.querySelector('#account-form');
  if(!form) return;
  form.elements.adjective.value=aliasAdjectives[Math.floor(Math.random()*aliasAdjectives.length)];
  form.elements.noun.value=aliasNouns[Math.floor(Math.random()*aliasNouns.length)];
  form.elements.number.value='';
  refreshAvatar(form);
}
async function submitAccount(form) {
  if(form.dataset.busy==='1') return;
  const mode=form.dataset.accountMode;
  const data=Object.fromEntries(new FormData(form));
  if(mode==='signup'||mode==='profile') {
    data.avatar=formAvatar(form);
    data.listed=form.elements.listed.checked;
  }
  const payload=mode==='profile'?{avatar:data.avatar,listed:data.listed}:data;
  const submit=form.querySelector('button[type="submit"]');
  const note=form.querySelector('.form-note');
  form.dataset.busy='1';
  submit.disabled=true;
  note.textContent=mode==='profile'?'Saving profile…':'Connecting to your account…';
  try {
    const result=await accountApi(mode,payload);
    if(mode==='profile') {
      account=result.student;
      board=null;
      renderAccountNav();
      const avatar=document.querySelector('#profile-avatar');
      if(avatar) avatar.innerHTML=avatarBadge(account.avatar,'avatar-large');
      note.textContent='Profile saved.';
    } else {
      switchAccount(result);
      go('account');
    }
  } catch(error) {
    note.textContent=error.message;
  } finally {
    form.dataset.busy='0';
    submit.disabled=false;
  }
}
async function signOutAccount() {
  const node=document.querySelector('#account-error');
  const button=document.querySelector('[data-action="account-logout"]');
  if(!account||!button||button.disabled) return;
  button.disabled=true;
  try {
    await flushActivity();
    await accountApi('logout',{});
    switchAccount({student:null});
    go('account');
  } catch(error) {
    node.textContent=error.message;
    button.disabled=false;
  }
}
document.addEventListener('submit',event=>{
  if(event.target.id==='account-form') {
    event.preventDefault();
    submitAccount(event.target);
  }
});
document.addEventListener('input',event=>{
  if(event.target.form?.id==='account-form'&&event.target.type!=='password') refreshAvatar(event.target.form);
});
window.addEventListener('online',()=>flushActivity());
document.addEventListener('visibilitychange',()=>{
  if(document.visibilityState==='hidden'&&account) flushActivity();
});
