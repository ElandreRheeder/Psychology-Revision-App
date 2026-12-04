'use strict';
const main = document.querySelector('#main');
const storageKey = 'psychology-quest-ia2-v1';
const a2 = lessons.filter(item=>item.course!=='year1');
const questionBank = lessons.flatMap(item=>item.questions);
const lessonById = new Map(lessons.map(item=>[item.id,item]));
const courseById = new Map(courses.map(item=>[item.id,item]));
const examById = new Map(examTasks.map(item=>[item.id,item]));
const emptyState = () => ({xp:0, visited:{}, best:{}, recalls:{}, days:{}, earned:{}, written:{}, starred:{}, last:'', stats:{correct:0,total:0,combo:0}});
let storageWorks = true;
function readState() {
  try {
    const found = JSON.parse(localStorage.getItem(storageKey));
    return found && typeof found==='object' ? {...emptyState(),...found} : emptyState();
  } catch {
    storageWorks = false;
    return emptyState();
  }
}
let state = readState();
let run = null;
let ticker = null;
let exercise = '';
let examTimer = 0;
let revealed = false;
let filter = 'all';
let searchTerm = '';
let arcadeCourse = 'all';

function updateXp() {document.querySelector('#top-xp').textContent=state.xp+' XP';}
function save() {
  if(account) saveAccountDrafts();
  else {
    try {localStorage.setItem(storageKey,JSON.stringify(state));}
    catch {storageWorks=false;}
  }
  updateXp();
}
const e = value => String(value ?? '').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const localDay = (date=new Date()) => [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
const dateFromNow = days => { const date=new Date(); date.setDate(date.getDate()+days); return date; };
const streak = () => {
  let offset=state.days[localDay()]?0:1;
  let count=0;
  while (state.days[localDay(dateFromNow(-offset))]) { count++; offset++; }
  return count;
};
function earn(key,points) {
  state.days[localDay()] = true;
  const alreadyEarned = state.earned[key] || 0;
  const added = Math.max(0,points-alreadyEarned);
  state.earned[key] = Math.max(points,alreadyEarned);
  state.xp += added;
  if(added&&!key.startsWith('question:')&&!key.startsWith('lesson:')) {
    trackActivity('award',key,{points});
  }
  save();
  return added;
}
function shuffle(values,random=Math.random) {
  const list=[...values];
  for(let i=list.length-1;i>0;i--) {
    const j=Math.floor(random()*(i+1));
    [list[i],list[j]]=[list[j],list[i]];
  }
  return list;
}
function dailyRandom() {
  let seed=Number(localDay().replaceAll('-',''));
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
}
const byCourse = id => lessons.filter(item=>item.course===id);
const activeCourseLessons = () => arcadeCourse==='all' ? a2 : byCourse(arcadeCourse);
const cleared = item => state.best[item.id]===item.questions.length;
const mastery = list => list.filter(cleared).length;
const due = () => questionBank.filter(question=>state.recalls[question.id]?.due<=localDay());
const go = route => { if(location.hash==='#'+route) render(); else location.hash=route; };
const btn = (label,action,style='',value='') => '<button type="button" class="btn '+style+'" data-action="'+e(action)+'" data-value="'+e(value)+'">'+e(label)+'</button>';
const link = (label,url,style='')=>'<a class="btn '+style+'" href="#'+e(url)+'">'+e(label)+'</a>';
const tag = (content,style='')=>'<span class="tag '+style+'">'+e(content)+'</span>';
const back = (label,url)=>'<a class="back" href="#'+e(url)+'">'+e(label)+'</a>';
const list = items=>'<ul>'+items.map(item=>'<li>'+e(item)+'</li>').join('')+'</ul>';
const progress = (now,total) => '<div class="progress-bar" role="progressbar" aria-label="Mastery" aria-valuemin="0" aria-valuemax="'+total+'" aria-valuenow="'+now+'"><span style="width:'+(now/total*100)+'%"></span></div>';
const banner = (kicker,title,description) => '<div class="page-banner"><div class="eyebrow">'+e(kicker)+'</div><h1>'+e(title)+'</h1><p class="muted">'+e(description)+'</p></div>';
const sectionTitle = (title,description='') => '<div class="section-head"><h2>'+e(title)+'</h2>'+(description?'<p class="muted">'+e(description)+'</p>':'')+'</div>';
const activeDays = () => Object.keys(state.days).length;
const badges = [
 ['First steps','Complete your first lesson quiz.',()=>Object.keys(state.best).length>0],
 ['Development detective','Master every Developmental Psychology lesson.',()=>mastery(byCourse('development'))===byCourse('development').length],
 ['Case closed','Master every Criminological Psychology lesson.',()=>mastery(byCourse('crime'))===byCourse('crime').length],
 ['Clinical investigator','Master every Clinical Psychology lesson.',()=>mastery(byCourse('clinical'))===byCourse('clinical').length],
 ['Methods specialist','Master every Psychological Skills lesson.',()=>mastery(byCourse('skills'))===byCourse('skills').length],
 ['On a roll','Get five answers right in a row during a quiz.',()=>state.stats.combo>=5],
 ['Steady focus','Study on three different days.',()=>activeDays()>=3],
 ['Daily challenger','Complete a Daily Mix.',()=>Object.keys(state.earned).some(key=>key.startsWith('daily:'))],
 ['Memory matcher','Clear a study-match board.',()=>Object.keys(state.earned).some(key=>key.startsWith('match:'))],
 ['Time traveller','Solve a timeline on your first try.',()=>Object.keys(state.earned).some(key=>key.startsWith('sequence:')&&state.earned[key]===24)],
 ['Exam strategist','Write and self-check three exam responses.',()=>Object.keys(state.earned).filter(key=>key.startsWith('exam:')).length>=3],
 ['Final boss','Write and self-check the 20-mark synoptic challenge.',()=>Boolean(state.earned['exam:synoptic'])]
];

function statsGrid() {
  const currentLevel = 1+Math.floor(state.xp/100);
  return '<div class="grid stat-grid">'+[[state.xp+' XP','Total experience'],['Level '+currentLevel,'Next level in '+(100-state.xp%100)+' XP'],[mastery(a2)+' / '+a2.length,'A2 lessons mastered'],[streak()+' day'+(streak()===1?'':'s'),'Study streak']].map(([number,label])=>'<div class="panel stat"><b>'+e(number)+'</b><span>'+e(label)+'</span></div>').join('')+'</div>';
}
function worldCard(course) {
  const group = byCourse(course.id);
  const count = mastery(group);
  return '<a class="panel world '+course.theme+'" href="#world/'+course.id+'"><div class="world-top"><span class="world-icon" aria-hidden="true">'+course.icon+'</span>'+tag(course.paper+' · '+course.key)+'</div><h3>'+e(course.title)+'</h3><p class="muted">'+e(course.description)+'</p>'+progress(count,group.length)+'<small>'+count+' of '+group.length+' mastered</small></a>';
}
function home() {
  const next = a2.find(item=>!cleared(item));
  const resume = state.last && lessonById.has(state.last) && !cleared(lessonById.get(state.last)) ? lessonById.get(state.last) : next;
  return '<section class="hero"><div><div class="eyebrow">Your Year 2 revision game</div><h1>Psychology Quest</h1><p>Follow your lessons, test what you remember and take on exam bosses for Units 3 and 4.</p><div class="actions">'+link(resume?(state.last?'Continue quest':'Start with attachment'):'Revisit the quest map',resume?'lesson/'+resume.id:'world/development','gold')+link('Open the arcade','arcade','ghost')+'</div></div><div class="orbit" aria-hidden="true"><i class="ring"></i><i class="ring"></i><i class="ring"></i><span class="core">Ψ</span><span class="orb one">✿</span><span class="orb two">⌕</span><span class="orb three">✚</span><span class="orb four">◇</span><span class="spark s1">✧</span><span class="spark s2">✦</span><span class="spark s3">✧</span></div></section>'+
    '<section class="section" aria-label="Your progress">'+statsGrid()+'</section><section class="section">'+sectionTitle('The quest map','Follow the teaching sequence or jump to the chapter you need.')+'<div class="grid worlds">'+courses.slice(0,4).map(worldCard).join('')+'</div></section>'+
    '<section class="section grid two"><div class="panel soft"><div class="eyebrow">Synoptic revision</div><h2>Year 1 toolkit</h2><p class="muted">Refresh the social, cognitive, biological and learning research you can use in A2 answers.</p>'+link('Open Year 1 toolkit','world/year1','light')+'</div><div class="panel dark"><div class="eyebrow">Spaced practice</div><h2>'+ (due().length?due().length+' questions due':'Daily Mix') +'</h2><p>'+ (due().length?'Revisit questions based on your previous answers.':'Play six mixed questions across A2, with a fresh set each day.') +'</p>'+btn(due().length?'Review questions':'Play Daily Mix',due().length?'review':'daily','gold')+'</div></section>';
}
function world(course) {
  const group=byCourse(course.id);
  const count=mastery(group);
  const tasks=examTasks.filter(task=>task.course===course.id);
  return back('Quest map','home')+banner(course.paper+' · Topic '+course.key,course.title,course.description)+
    '<div class="panel toolbar"><div><strong>'+count+' of '+group.length+' mastered</strong><p class="muted">Answer every question correctly in a lesson quiz to master it.</p></div>'+link('Find exam practice','exam/'+course.id,'light')+'</div>'+
    '<section class="section">'+sectionTitle('Lessons')+'<ol class="road">'+group.map((item,index)=>{
      const status=cleared(item)?tag('Mastered','green'):state.best[item.id]!==undefined?tag('Practised','gold'):state.visited[item.id]?tag('Opened'):tag('Ready');
      return '<li><a class="panel click-card" href="#lesson/'+item.id+'"><span class="number" aria-hidden="true">'+(index+1)+'</span><div><h3>'+e(item.title)+'</h3><p class="muted">Specification '+e(item.spec)+'</p></div>'+status+'</a></li>';
    }).join('')+'</ol></section>'+
    (tasks.length?'<section class="section">'+sectionTitle('Chapter challenge')+'<div class="grid two"><div class="panel dark"><h3>Boss quiz</h3><p>Up to eight questions across this chapter. Score at least 75% to clear it.</p>'+btn('Challenge the boss','boss','gold',course.id)+'</div><div class="panel"><h3>Exam practice</h3><p class="muted">Write an answer, reveal the plan and check it against the assessment objectives.</p>'+link('Open exam tasks','exam/'+course.id,'light')+'</div></div></section>':'');
}
function lessonPage(item) {
  if(!state.visited[item.id] || state.last!==item.id) {state.visited[item.id]=true;state.last=item.id;trackActivity('visit',item.id);save();}
  const course=courseById.get(item.course);
  const group=byCourse(item.course);
  const next=group[group.indexOf(item)+1];
  return back(course.title,'world/'+course.id)+banner(course.paper+' · '+item.spec,item.title,course.title)+
    '<div class="lesson-grid"><article class="panel"><h2>What to remember</h2>'+list(item.notes)+'<div class="study-block"><h3>Evaluate the evidence</h3>'+list(item.evaluation)+'</div><div class="memory"><strong>Exam tip</strong><p>'+e(item.tip)+'</p></div><p class="source-note">Read alongside '+e(item.source)+'.</p></article>'+
    '<aside class="panel"><h2>Recall cards</h2><p class="muted">Say the definition before revealing it.</p>'+item.terms.map(([term,definition])=>'<details class="study-block"><summary>'+e(term)+'</summary><p>'+e(definition)+'</p></details>').join('')+
    '<div class="actions">'+btn('Play lesson quiz','lesson-quiz','',item.id)+btn(state.starred[item.id]?'Remove bookmark':'Bookmark lesson','star','light',item.id)+'</div></aside></div>'+
    (item.id==='debates'?'<section class="section panel"><h2>Debate examples</h2><div class="table-wrap"><table><thead><tr><th>Debate</th><th>Developmental link</th><th>Comparison</th><th>Question to consider</th></tr></thead><tbody>'+debateTopics.map(row=>'<tr>'+row.map(cell=>'<td>'+e(cell)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div></section>':'')+
    '<section class="section toolbar">'+link('Back to chapter','world/'+course.id,'light')+(next?link('Next lesson', 'lesson/'+next.id,'light'):link('Take the chapter challenge','world/'+course.id,'light'))+'</section>';
}
const games = [
 ['✦','Daily Mix','Six questions from across the A2 chapters. Play a new set each day.','daily','Play Daily Mix'],
 ['◈','Recall Sprint','Eight mixed questions, instant feedback and an in-run streak.','sprint','Start sprint'],
 ['☍','Study Match','Pair psychological terms with their definitions.','match','Play matching game'],
 ['↕','Timeline','Put stages and processes into their correct order.','sequence','Play timeline'],
 ['◫','Flashcards','Say the answer, reveal it and decide whether to keep the card in rotation.','cards','Review flashcards'],
 ['↻','Spaced Review','Practise questions that are due based on your past answers.','review','Review due questions']
];
function arcade() {
  const choices = '<label for="game-course"><strong>Topic for Sprint, Match and Flashcards</strong></label><select class="search" id="game-course">'+[['all','All A2 topics'],...courses.map(course=>[course.id,course.title])].map(([id,name])=>'<option value="'+id+'"'+(arcadeCourse===id?' selected':'')+'>'+e(name)+'</option>').join('')+'</select>';
  return banner('Practice games','The arcade','Switch up your revision. Each game trains a different kind of recall.')+'<div class="panel toolbar">'+choices+'</div><section class="section grid three">'+games.map(([icon,title,description,action,label])=>'<div class="panel game-card"><span class="game-icon" aria-hidden="true">'+icon+'</span><h3>'+e(title)+'</h3><p class="muted">'+e(description)+'</p>'+btn(action==='review'?label+' ('+due().length+')':label,action,action==='daily'?'gold':'')+'</div>').join('')+'</section>';
}
function quizTitle(mode,source) {
  if(mode==='lesson') return lessonById.get(source).title;
  if(mode==='boss') return courseById.get(source).title+' boss quiz';
  return {daily:'Daily Mix',sprint:'Recall Sprint',review:'Spaced Review'}[mode];
}
function beginQuiz(mode,source='') {
  let pool;
  if(mode==='lesson') pool=lessonById.get(source).questions;
  if(mode==='boss') pool=shuffle(byCourse(source).flatMap(item=>item.questions)).slice(0,8);
  if(mode==='sprint') pool=shuffle(activeCourseLessons().flatMap(item=>item.questions)).slice(0,8);
  if(mode==='daily') {
    const rng=dailyRandom();
    const groups=courses.slice(0,4).map(course=>shuffle(byCourse(course.id).flatMap(item=>item.questions),rng));
    pool=shuffle([...groups.map(group=>group.shift()),...shuffle(groups.flat(),rng).slice(0,2)],rng);
  }
  if(mode==='review') pool=due().slice(0,12);
  const destination=mode==='lesson'?'lesson/'+source:mode==='boss'?'world/'+source:'arcade';
  run={kind:'quiz',mode,source,title:quizTitle(mode,source),destination,index:0,score:0,combo:0,maxCombo:0,gain:0,finish:false,hint:false,chosen:null,wrong:[],
    pool:pool.map(question=>({...question,options:shuffle([question.correct,...question.wrong])}))};
  go('play');
}
function answer(index) {
  if(run?.kind!=='quiz'||run.finish||run.chosen!==null) return;
  const item=run.pool[run.index];
  if(!item?.options[index]) return;
  run.chosen=index;
  const correct=item.options[index]===item.correct;
  state.stats.total++;
  const previous=state.recalls[item.id];
  const step=correct?Math.min(3,(previous?.step??-1)+1):0;
  const gap=correct?[1,3,7,14][step]:0;
  state.recalls[item.id]={step,due:localDay(dateFromNow(gap)),correct,itemId:item.lessonId};
  if(correct) {
    state.stats.correct++;
    run.score++;
    run.combo++;
    run.maxCombo=Math.max(run.maxCombo,run.combo);
    state.stats.combo=Math.max(state.stats.combo,run.combo);
    run.gain+=earn('question:'+item.id,run.hint?6:10);
  } else {
    run.wrong.push(item);
    run.combo=0;
    state.days[localDay()]=true;
    save();
  }
  trackActivity('answer',item.id,{choice:item.options[index],hint:run.hint,combo:run.combo});
  render(false);
  document.querySelector('#quiz-feedback')?.focus();
}
function advanceQuiz() {
  if(run?.kind!=='quiz'||run.chosen===null||run.finish) return;
  if(run.index+1<run.pool.length) {
    run.index++;
    run.hint=false;
    run.chosen=null;
    render(false);
    document.querySelector('#question-prompt')?.focus();
    return;
  }
  run.finish=true;
  if(run.mode==='lesson') {
    trackActivity('lesson',run.source,{points:run.score});
    state.best[run.source]=Math.max(state.best[run.source]||0,run.score);
    run.gain+=earn('lesson:'+run.source,run.score===run.pool.length?20:5);
  }
  if(run.mode==='daily') run.gain+=earn('daily:'+localDay(),20);
  if(run.mode==='boss'&&run.score/run.pool.length>=.75) run.gain+=earn('boss:'+run.source,45);
  save();
  render(false);
  document.querySelector('#result-title')?.focus();
}
function quiz() {
  const prefix=back(run.mode==='lesson'?'Back to lesson':run.mode==='boss'?'Back to chapter':'Back to arcade',run.destination);
  if(!run.pool.length) return '<div class="practice">'+prefix+banner('Spaced practice','You’re caught up','Play a lesson quiz or a sprint to add questions to your review schedule.')+link('Open the quest map','home')+'</div>';
  if(run.finish) {
    const passed=run.mode==='boss'?run.score/run.pool.length>=.75:run.score===run.pool.length;
    const result=run.mode==='boss'?(passed?'Boss cleared':'Boss rematch available'):passed?'Perfect round':'Round complete';
    const related = run.mode==='lesson'?lessonById.get(run.source):null;
    const chapter = related?byCourse(related.course):[];
    const next = related?chapter[chapter.indexOf(related)+1]:null;
    return '<div class="practice">'+prefix+'<section class="panel finished"><div class="eyebrow">'+e(run.title)+'</div><h1 id="result-title" tabindex="-1">'+result+'</h1><div class="chips">'+tag(run.score+' / '+run.pool.length+' correct','green')+tag('+'+run.gain+' XP','gold')+tag('Best streak '+run.maxCombo)+'</div>'+
      (run.wrong.length?'<h2>Revisit these</h2><ul>'+run.wrong.map(item=>'<li><strong>'+e(item.correct)+'</strong> · '+e(item.why)+' <a class="inline" href="#lesson/'+item.lessonId+'">Review lesson</a></li>').join('')+'</ul>':'<p>Correct answers return later for spaced practice.</p>')+
      '<div class="actions">'+btn('Play again','replay','light')+(next?link('Next lesson','lesson/'+next.id):link('View progress','progress'))+'</div></section></div>';
  }
  const item=run.pool[run.index];
  const answered=run.chosen!==null;
  const correct=answered&&item.options[run.chosen]===item.correct;
  return '<div class="practice">'+prefix+'<section class="panel"><div class="toolbar"><div class="eyebrow">'+e(run.title)+'</div><div class="chips">'+tag((run.index+1)+' / '+run.pool.length)+tag('Streak '+run.combo,'gold')+'</div></div>'+progress(run.index+(answered?1:0),run.pool.length)+
    '<h1 id="question-prompt" tabindex="-1">'+e(item.prompt)+'</h1><div class="option-list">'+item.options.map((option,index)=>'<button type="button" class="option'+(answered&&option===item.correct?' good':answered&&index===run.chosen?' bad':'')+'" data-action="answer" data-value="'+index+'" '+(answered?'disabled':'')+'><kbd>'+(index+1)+'</kbd><span>'+e(option)+'</span></button>').join('')+'</div>'+
    (!answered&&!run.hint?btn('Get a hint','hint','light'):'')+
    (run.hint&&!answered?'<div id="quiz-feedback" class="feedback" tabindex="-1"><strong>Hint.</strong> '+e(item.hint)+'</div>':'')+
    (answered?'<div id="quiz-feedback" class="feedback '+(correct?'good':'bad')+'" tabindex="-1"><strong>'+(correct?'Correct.':'Answer: '+e(item.correct)+'.')+'</strong> '+e(item.why)+'</div>'+btn(run.index+1===run.pool.length?'See results':'Next question','advance'):'')+'</section></div>';
}
function startMatch() {
  const sample=shuffle(activeCourseLessons()).slice(0,4);
  const pairs=sample.map(item=>shuffle(item.terms)[0]);
  run={kind:'match',pairs,right:shuffle(pairs.map((_,i)=>i)),matched:[],selected:null,attempts:0,message:'Choose a term to begin.',gain:0};
  go('play');
}
function matchPick(side,index) {
  if(run.kind!=='match'||run.matched.includes(index)) return;
  if(side==='left') {run.selected=index;run.message='Now choose its definition.';}
  else if(run.selected===null) {run.message='Choose a term first.';}
  else {
    run.attempts++;
    const term=run.pairs[run.selected][0];
    if(run.selected===index) {
      run.matched.push(index);
      run.message='Matched '+term+'.';
      run.selected=null;
      if(run.matched.length===run.pairs.length) run.gain=earn('match:'+localDay()+':'+arcadeCourse,24);
    } else {run.message='That definition does not match '+term+'. Try another.';}
  }
  render(false);
  document.querySelector('#game-feedback')?.focus();
}
function matchPage() {
  const done=run.matched.length===run.pairs.length;
  const option=(side,index,label)=>'<button type="button" class="option '+(run.matched.includes(index)?'good':side==='left'&&run.selected===index?'selected':'')+'" data-action="match-'+side+'" data-value="'+index+'" '+(run.matched.includes(index)?'disabled':'')+'>'+e(label)+'</button>';
  return '<div class="practice">'+back('Back to arcade','arcade')+banner('Matching game','Study Match','Select a term on the left and its definition on the right.')+'<div class="panel"><div class="toolbar"><strong>'+run.matched.length+' / '+run.pairs.length+' matched</strong>'+tag(run.attempts+' attempts')+'</div>'+
    '<div class="match"><div><h3>Terms</h3>'+run.pairs.map(([term],i)=>option('left',i,term)).join('')+'</div><div><h3>Definitions</h3>'+run.right.map(i=>option('right',i,run.pairs[i][1])).join('')+'</div></div>'+
    '<p id="game-feedback" tabindex="-1" class="feedback '+(done?'good':'')+'">'+e(done?'Board cleared. +'+run.gain+' XP.':run.message)+'</p>'+(done?btn('New board','match'):'')+'</div></div>';
}
function startSequence(index) {
  const previous=run?.kind==='sequence'?run.index:-1;
  const next=Number.isInteger(index)?index:(previous+1)%sequences.length;
  const item=sequences[next];
  run={kind:'sequence',index:next,item,options:shuffle(item.items),selected:[],attempts:0,checked:false,solved:false,gain:0};
  go('play');
}
function checkSequence() {
  if(run.selected.length!==run.item.items.length||run.solved) return;
  run.attempts++;
  run.checked=true;
  run.solved=run.selected.every((value,index)=>value===run.item.items[index]);
  if(run.solved) run.gain=earn('sequence:'+run.index,run.attempts===1?24:14);
}
function sequencePage() {
  return '<div class="practice">'+back('Back to arcade','arcade')+banner('Ordering game','Timeline','Select each item in the order it should appear.')+'<div class="panel"><div class="toolbar"><h2>'+e(run.item.title)+'</h2>'+tag((run.index+1)+' of '+sequences.length)+'</div><div class="order">'+
      run.options.map((item,index)=>'<button type="button" class="option '+(run.selected.includes(item)?'selected':'')+'" data-action="sequence-pick" data-value="'+index+'" '+(run.solved||run.selected.includes(item)?'disabled':'')+'>'+e(item)+'</button>').join('')+'</div><h3>Your order</h3>'+
      (run.selected.length?'<ol>'+run.selected.map(item=>'<li>'+e(item)+'</li>').join('')+'</ol>':'<p class="muted">Choose the first item.</p>')+
      (run.checked?'<p id="game-feedback" tabindex="-1" class="feedback '+(run.solved?'good':'bad')+'">'+e(run.solved?run.item.why+' +'+run.gain+' XP.':'Some items are out of order. Undo a choice or start again.')+'</p>':'')+
      '<div class="actions">'+(run.solved?btn('Next timeline','sequence'):btn('Check order','sequence-check').replace('<button ',run.selected.length===run.item.items.length?'<button ':'<button disabled ')+btn('Undo last','sequence-undo','light').replace('<button ',run.selected.length?'<button ':'<button disabled ')+btn('Clear order','sequence-clear','light').replace('<button ',run.selected.length?'<button ':'<button disabled ')+btn('Skip puzzle','sequence','light'))+'</div></div></div>';
}
function startCards() {
  const pool=shuffle(activeCourseLessons().flatMap(item=>item.terms.map(([term,definition],index)=>({term,definition,id:item.id+'-'+index,lessonId:item.id})))).slice(0,10);
  run={kind:'cards',pool,revealed:false,known:0,missed:[],gain:0};
  go('play');
}
function gradeCard(known) {
  if(!run.revealed||!run.pool.length) return;
  const card=run.pool.shift();
  run.revealed=false;
  if(known) {run.known++;run.gain+=earn('card:'+card.id,3);}
  else run.missed.push(card);
}
function cardsPage() {
  const card=run.pool[0];
  return '<div class="practice">'+back('Back to arcade','arcade')+banner('Active recall','Flashcards','Say the answer before revealing it.')+'<section class="panel">'+
    (card?'<div class="toolbar">'+tag(run.pool.length+' left')+tag(run.known+' remembered','green')+'</div><h2>'+e(card.term)+'</h2>'+
      (run.revealed?'<p id="game-feedback" tabindex="-1" class="feedback">'+e(card.definition)+'</p><a class="inline" href="#lesson/'+card.lessonId+'">Review the lesson</a><div class="actions">'+btn('I remembered','card-known')+btn('Show me again','card-repeat','light')+'</div>':btn('Reveal definition','card-flip')) :
      '<h2>Deck complete</h2><p>'+run.known+' remembered · '+run.missed.length+' to revisit · +'+run.gain+' XP</p><div class="actions">'+(run.missed.length?btn('Retry missed cards','cards-missed'):'')+btn('New deck','cards','light')+'</div>')+'</section></div>';
}
const docsBase='https://qualifications.pearson.com/content/dam/pdf/International-Advanced-Level/Psychology/2015/';
const sources=[
 ['Pearson Edexcel IAL Psychology specification · Issue 6','https://qualifications.pearson.com/content/dam/pdf/International%20Advanced%20Level/psychology/2015/specification-and-sample-assessments/ial-psychology-specification-assessment-jan-2026.pdf'],
 ['Pearson resources and Student Book page mapping','https://qualifications.pearson.com/content/dam/pdf/International%20Advanced%20Level/psychology/2015/Teaching-and-learning-materials/resource-mapping-ial-psychology.pdf'],
 ['Pearson November 2026 assessment guidance','https://qualifications.pearson.com/en/news-policy/subject-updates/psychology/november-2026-psychology-subject-update.html'],
 ['WPS03 June 2024 question paper','https://pmt.physicsandmathstutor.com/download/Psychology/A-level/Past-Papers/Edexcel-IAL/New-Spec-Paper-3/QP/June%202024%20QP.pdf'],
 ['WPS03 June 2024 mark scheme',docsBase+'Exam-materials/wps03-01-rms-20240815.pdf'],
 ['WPS04 June 2024 question paper',docsBase+'Exam-materials/wps04-01-que-20240612.pdf'],
 ['WPS04 June 2024 mark scheme',docsBase+'Exam-materials/wps04-01-rms-20240815.pdf'],
 ['O’Connor et al. (2013) · Study abstract','https://pubmed.ncbi.nlm.nih.gov/23020146/'],
 ['Bradbury and Williams (2013) · Study abstract','https://doi.org/10.1177/0095399712459729']
];
function examResults() {
  const match=task=>[task.title,task.prompt,task.format,courseById.get(task.course).title].join(' ').toLowerCase().includes(searchTerm);
  const shown=examTasks.filter(task=>(filter==='all'||filter===task.course)&&match(task));
  return shown.length?shown.map(task=>'<a class="panel result-card click-card" href="#write/'+task.id+'"><div class="chips">'+tag(courseById.get(task.course).paper)+tag(task.marks+' marks','gold')+(state.earned['exam:'+task.id]?tag('Self-checked','green'):'')+'</div><h3>'+e(task.title)+'</h3><p class="muted">'+e(task.format)+'</p><p>'+e(task.ao)+'</p></a>').join(''):'<p class="empty">No practice tasks match these filters.</p>';
}
function examPage() {
  return banner('Exam practice','Exam lab','Try an original exam-style prompt. Reveal a suggested plan and self-check your response.')+
    '<div class="grid two"><section class="panel"><h2>Unit 3 · WPS03</h2><p>90 minutes · 64 marks</p><p class="muted">Section A is Developmental Psychology (32). For this route, answer Criminological Psychology in Section B (32). Both sets include short answers and two extended 8-mark questions.</p></section>'+
    '<section class="panel"><h2>Unit 4 · WPS04</h2><p>120 minutes · 96 marks</p><p class="muted">Answer all sections. A and B cover Clinical Psychology (32 + 16). C, D and E cover methods (20), a key question (8) and a synoptic essay (20).</p></section></div>'+
    '<section class="section">'+sectionTitle('Practice tasks')+'<div class="filters" aria-label="Filter exam tasks">'+[['all','All topics'],...courses.slice(0,4).map(course=>[course.id,course.title])].map(([id,title])=>'<button type="button" class="btn light" data-action="exam-filter" data-value="'+id+'" aria-pressed="'+(filter===id)+'">'+e(title)+'</button>').join('')+'<label class="sr" for="exam-search">Search practice tasks</label><input id="exam-search" type="search" class="search" placeholder="Search practice tasks" value="'+e(searchTerm)+'"></div><div id="exam-results" class="grid three">'+examResults()+'</div></section>'+
    '<section class="section panel"><h2>Command words</h2><div class="table-wrap"><table><thead><tr><th>Command</th><th>What to do</th></tr></thead><tbody><tr><td>Describe</td><td>Give accurate features or steps in sufficient detail.</td></tr><tr><td>Explain</td><td>Make a point and show how or why it follows. Use scenario details when required.</td></tr><tr><td>Discuss</td><td>In the IAL 8-mark discussion format, apply accurate knowledge throughout. Develop alternative relevant ideas where appropriate. Focus the response on knowledge and application.</td></tr><tr><td>Evaluate / Assess</td><td>Use evidence and reasoning to weigh the claim, then give a justified judgement. Check the mark split for the question.</td></tr></tbody></table></div></section>';
}
function timerText() {
  const seconds=Math.max(0,Math.ceil((examTimer-Date.now())/1000));
  return seconds?Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')+' remaining':'Time’s up · you can keep writing';
}
function updateTimer() {
  const time=document.querySelector('#exam-timer');
  if(time) {
    time.hidden=!examTimer;
    time.textContent=examTimer?timerText():'';
  }
  if(!examTimer||examTimer<=Date.now()) {clearInterval(ticker);ticker=null;}
}
function writePage(task) {
  const done=Boolean(state.earned['exam:'+task.id]);
  const draft=state.written[task.id];
  return '<div class="practice">'+back('Back to exam lab','exam/'+task.course)+banner(task.format,task.title,task.ao)+
    '<section class="panel"><div class="toolbar"><div class="chips">'+tag(task.marks+' marks','gold')+tag(task.time+' min suggested')+(done?tag('Self-checked','green'):'')+'</div><div class="actions">'+btn(examTimer?'Restart timer':'Start timer','timer','light')+'<span id="exam-timer" class="tag gold timer" '+(examTimer?'':'hidden')+'>'+e(examTimer?timerText():'')+'</span></div></div>'+
    '<h2>'+e(task.prompt)+'</h2><details class="study-block"><summary>Show a hint</summary><p>'+e(task.hint)+'</p></details>'+
    '<label for="exam-draft"><strong>Your answer</strong></label><textarea id="exam-draft" maxlength="16000" placeholder="Write your response or plan here…">'+e(draft)+'</textarea><p class="source-note">Drafts stay in this browser. The checklist is for self-assessment.</p>'+
    (revealed?'<div class="study-block"><h3>Suggested plan</h3><ol>'+task.plan.map(point=>'<li>'+e(point)+'</li>').join('')+'</ol></div><fieldset class="checklist"><legend><strong>Check your answer</strong></legend>'+task.check.map((point,index)=>'<label><input type="checkbox" data-check="'+index+'" '+(done?'checked disabled':'')+'><span>'+e(point)+'</span></label>').join('')+'</fieldset>'+
    (done?'<p class="feedback good" role="status">Practice logged. +'+state.earned['exam:'+task.id]+' XP.</p>':btn('Log self-checked practice','exam-done','',task.id)+'<p id="exam-note" class="muted" role="status"></p>'):btn('Reveal answer plan','exam-reveal','light'))+'</section></div>';
}
function progressPage() {
  const saved=lessons.filter(item=>state.starred[item.id]);
  return banner('Your activity','Progress','Track your mastery, revisit topics and see how many badges you have earned.')+statsGrid()+
    '<section class="section grid two"><div class="panel"><h2>Spaced-review queue</h2><p class="muted">'+due().length+' due now · '+state.stats.correct+' of '+state.stats.total+' quiz answers correct</p>'+btn('Review due questions','review')+'</div>'+
    '<div class="panel"><h2>Bookmarked lessons</h2>'+(saved.length?'<ul>'+saved.map(item=>'<li><a class="inline" href="#lesson/'+item.id+'">'+e(item.title)+'</a></li>').join('')+'</ul>':'<p class="muted">Bookmark any lesson to find it here.</p>')+'</div></section>'+
    '<section class="section">'+sectionTitle('Badges',badges.filter(item=>item[2]()).length+' of '+badges.length+' earned')+'<div class="grid badge-grid">'+badges.map(([name,description,unlocked])=>'<div class="panel badge '+(unlocked()?'':'locked')+'">'+tag(unlocked()?'Earned':'To unlock',unlocked()?'green':'')+'<p><b>'+e(name)+'</b></p><p class="muted">'+e(description)+'</p></div>').join('')+'</div></section>'+
    '<section class="section panel"><h2>How progress is saved</h2><p class="muted">'+(account?'Signed-in progress and bookmarks sync to your account. Exam drafts stay in this browser.':storageWorks?'Guest progress, bookmarks and drafts stay in this browser.':'Storage is unavailable in this browser. Progress is available for the current session.')+' Quiz answers earn up to 10 XP per question. Revisit a missed answer today or a correct answer after a spaced interval.</p></section>';
}
function sourcesPage() {
  return banner('Teacher and student reference','Sources and course scope','Pearson Edexcel International A Level Psychology, specification Issue 6 for assessment from January 2026.')+
    '<div class="grid two"><section class="panel"><h2>Course route</h2><p>The main route is Developmental Psychology, Criminological Psychology, Clinical Psychology and Psychological Skills. It uses the school’s Criminological Psychology route and Anorexia Nervosa choice. Health Psychology and depression study options are outside this route.</p><p>Unit 3 study-choice lessons introduce both available alternatives. Revise your class choice in depth. The Year 1 toolkit focuses on A2 synoptic connections.</p></section>'+
    '<section class="panel"><h2>Local teaching sources</h2><p>Student Book 2 by Mandy Wood and Karren Smith, the Unit 3 scheme of work, the Year 2 lesson decks and relevant A-Level teaching slides informed the sequence and content.</p><p>Unit 3 question papers and schemes from June 2021–2024 informed question formats. Unit 4 uses Pearson’s June 2024 question paper and mark scheme. Questions and cases inside the app are original revision activities.</p></section></div>'+
    '<section class="section panel"><h2>Official materials and study references</h2><ul>'+sources.map(([name,url])=>'<li><a class="inline" href="'+url+'" target="_blank" rel="noopener noreferrer">'+e(name)+'</a></li>').join('')+'</ul></section>';
}
function playPage() {
  if(!run) return banner('Practice games','Start a new round','Pick a game or a lesson to begin.')+link('Open the arcade','arcade');
  return {quiz,match:matchPage,sequence:sequencePage,cards:cardsPage}[run.kind]();
}
function routeParts() {return location.hash.slice(1).split('/');}
function render(navigate=true) {
  const [page,id]=routeParts();
  const task=examById.get(id);
  if(page!=='write'||id!==exercise) {
    exercise=page==='write'?id:'';
    revealed=false;
    examTimer=0;
    clearInterval(ticker);
    ticker=null;
  }
  if(navigate&&page==='exam') {
    filter=courses.slice(0,4).some(item=>item.id===id)?id:'all';
    searchTerm='';
  }
  const pages={
    home,
    world:()=>courseById.has(id)?world(courseById.get(id)):home(),
    lesson:()=>lessonById.has(id)?lessonPage(lessonById.get(id)):home(),
    arcade,
    play:playPage,
    exam:examPage,
    write:()=>task?writePage(task):examPage(),
    progress:progressPage,
    account:accountPage,
    leaderboard:leaderboardPage,
    sources:sourcesPage
  };
  main.innerHTML=(Object.hasOwn(pages,page)?pages[page]:home)();
  renderAccountNav();
  const section=page==='play'?'arcade':page==='write'?'exam':['world','lesson',''].includes(page)?'home':page;
  for(const a of document.querySelectorAll('.top nav a')) {
    if(a.hash==='#'+section) a.setAttribute('aria-current','page');
    else a.removeAttribute('aria-current');
  }
  if(navigate) {
    window.scrollTo(0,0);
    main.focus({preventScroll:true});
  }
}
function focusFeedback() {document.querySelector('#quiz-feedback,#game-feedback')?.focus();}
const actions = {
  star:id=>{if(state.starred[id]) delete state.starred[id]; else state.starred[id]=true;trackActivity('bookmark',id,{active:!!state.starred[id]});save();render(false);document.querySelector('[data-action="star"]')?.focus();},
  'random-alias':randomiseAlias,
  'account-logout':signOutAccount,
  'account-sync':()=>flushActivity(),
  'board-refresh':()=>loadBoard(),
  'lesson-quiz':id=>beginQuiz('lesson',id),
  boss:id=>beginQuiz('boss',id),
  daily:()=>beginQuiz('daily'),
  sprint:()=>beginQuiz('sprint'),
  review:()=>beginQuiz('review'),
  answer:value=>answer(Number(value)),
  advance:advanceQuiz,
  replay:()=>beginQuiz(run.mode,run.source),
  hint:()=>{run.hint=true;render(false);focusFeedback();},
  match:startMatch,
  'match-left':value=>matchPick('left',Number(value)),
  'match-right':value=>matchPick('right',Number(value)),
  sequence:()=>startSequence(),
  'sequence-pick':value=>{run.selected.push(run.options[Number(value)]);run.checked=false;render(false);document.querySelector('.order .option:not(:disabled)')?.focus();if(run.selected.length===run.item.items.length) document.querySelector('[data-action="sequence-check"]')?.focus();},
  'sequence-check':()=>{checkSequence();render(false);focusFeedback();},
  'sequence-undo':()=>{run.selected.pop();run.checked=false;render(false);document.querySelector('[data-action="sequence-undo"]')?.focus();},
  'sequence-clear':()=>{run.selected=[];run.checked=false;render(false);document.querySelector('.order button')?.focus();},
  cards:startCards,
  'card-flip':()=>{run.revealed=true;render(false);focusFeedback();},
  'card-known':()=>{gradeCard(true);render(false);document.querySelector('[data-action="card-flip"]')?.focus();},
  'card-repeat':()=>{gradeCard(false);render(false);document.querySelector('[data-action="card-flip"]')?.focus();},
  'cards-missed':()=>{run.pool=run.missed;run.missed=[];render(false);document.querySelector('[data-action="card-flip"]')?.focus();},
  'exam-filter':value=>{filter=value;render(false);document.querySelector('[data-action="exam-filter"][aria-pressed="true"]')?.focus();},
  'exam-reveal':()=>{revealed=true;render(false);document.querySelector('.checklist input')?.focus();},
  timer:()=>{const task=examById.get(exercise);examTimer=Date.now()+task.time*60000;clearInterval(ticker);ticker=setInterval(updateTimer,300);render(false);},
  'exam-done':value=>{
    const box=document.querySelector('#exam-note');
    if(!(state.written[value]||'').trim()) {box.textContent='Write your answer or a short plan before logging practice.';return;}
    const checks=[...document.querySelectorAll('[data-check]')];
    if(!checks.every(input=>input.checked)) {box.textContent='Review each checklist point and update your draft where needed.';return;}
    earn('exam:'+value,examById.get(value).marks*3);
    render(false);
    document.querySelector('[role="status"]')?.setAttribute('tabindex','-1');
    document.querySelector('[role="status"]')?.focus();
  }
};
document.addEventListener('click',event=>{
  const target=event.target.closest('button[data-action],button[data-go]');
  if(!target) return;
  if(target.dataset.go) go(target.dataset.go);
  else actions[target.dataset.action]?.(target.dataset.value);
});
document.addEventListener('input',event=>{
  if(event.target.id==='exam-draft'&&exercise) {state.written[exercise]=event.target.value;save();}
  if(event.target.id==='exam-search') {searchTerm=event.target.value.trim().toLowerCase();document.querySelector('#exam-results').innerHTML=examResults();}
});
document.addEventListener('change',event=>{if(event.target.id==='game-course') arcadeCourse=event.target.value;});
document.addEventListener('keydown',event=>{
  if(routeParts()[0]!=='play'||run?.kind!=='quiz'||run.finish||run.chosen!==null||event.altKey||event.ctrlKey||event.metaKey) return;
  if(/^[1-4]$/.test(event.key)) {event.preventDefault();answer(Number(event.key)-1);}
});
window.addEventListener('hashchange',()=>render());
save();
render();
initialiseAccounts();
