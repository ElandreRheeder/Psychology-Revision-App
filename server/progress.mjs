import { courses, examTasks, lessonMap, questionMap, sequences } from './catalogue.mjs';

const clockDay = new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'});
const dayOffset = (now,offset=0) => clockDay.format(new Date(now+offset*86400000));
const eventId = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const privateAwards=new Map([
  ...examTasks.map(item=>['exam:'+item.id,[item.marks*3]]),
  ...sequences.map((_,index)=>['sequence:'+index,[14,24]]),
  ...courses.map(item=>['boss:'+item.id,[45]]),
  ...Array.from(lessonMap.values()).flatMap(item=>item.terms.map((_,i)=>['card:'+item.id+'-'+i,[3]]))
]);

function dailyAward(key,day,points) {
  if(key==='daily:'+day) return points===20;
  return key.startsWith('match:'+day+':') && points===24 &&
    ['all',...courses.map(course=>course.id)].includes(key.split(':')[2]) &&
    key.split(':').length===3;
}
function award(state,key,points,day) {
  const before=state.earned[key]||0;
  state.earned[key]=Math.max(before,points);
  state.xp+=Math.max(0,points-before);
  state.days[day]=true;
}
function cleanDay(raw,now) {
  if(typeof raw!=='string'||!/^\d{4}-\d\d-\d\d$/.test(raw)) return dayOffset(now);
  if(raw<dayOffset(now,-31)||raw>dayOffset(now,1)||Number.isNaN(Date.parse(raw))) return dayOffset(now);
  return raw;
}

export function activityValidator(db) {
  const recordSolve=db.prepare('INSERT OR IGNORE INTO quiz_solves (student_id,question_id) VALUES (?,?)');
  const recordEvent=db.prepare('INSERT OR IGNORE INTO received_events (student_id,id) VALUES (?,?)');
  return (state,student,events,now) => {
    if(!Array.isArray(events)||events.length<1||events.length>50) return false;
    for(const entry of events) {
      if(!entry||typeof entry!=='object'||typeof entry.id!=='string'||!eventId.test(entry.id)) return false;
      const day=cleanDay(entry.day,now);
      const {key,points}=entry;
      const lesson=typeof key==='string'?lessonMap.get(key):null;
      const question=typeof key==='string'?questionMap.get(key):null;
      let selected;
      switch(entry.kind) {
        case 'visit':
          if(!lesson) return false;
          break;
        case 'bookmark':
          if(!lesson||typeof entry.active!=='boolean') return false;
          break;
        case 'answer':
          if(!question||typeof entry.hint!=='boolean'||!Number.isInteger(entry.combo)||
            entry.combo<0||entry.combo>Math.max(12,lessonMap.get(question.lessonId).questions.length)) return false;
          selected=entry.choice;
          if(![question.correct,...question.wrong].includes(selected)) return false;
          break;
        case 'lesson':
          if(!lesson||!Number.isInteger(points)||points<0||points>lesson.questions.length) return false;
          break;
        case 'award':
          if(typeof key!=='string'||key.length>100||
            !(privateAwards.get(key)?.includes(points)||dailyAward(key,day,points))) return false;
          break;
        default:
          return false;
      }

      if(!recordEvent.run(student.id,entry.id).changes) continue;
      switch(entry.kind) {
        case 'visit':
          state.visited[key]=true;
          state.last=key;
          break;
        case 'bookmark':
          if(entry.active) state.starred[key]=true;
          else delete state.starred[key];
          break;
        case 'answer': {
          const correct=selected===question.correct;
          const previous=state.recalls[key];
          const step=correct?Math.min(3,(previous?.step??-1)+1):0;
          const gap=correct?[1,3,7,14][step]:0;
          const due=new Date(Date.parse(day)+gap*86400000).toISOString().slice(0,10);
          state.recalls[key]={step,due,correct,itemId:question.lessonId};
          state.stats.total++;
          state.days[day]=true;
          if(correct) {
            state.stats.correct++;
            state.stats.combo=Math.max(state.stats.combo,entry.combo);
            award(state,'question:'+key,entry.hint?6:10,day);
            recordSolve.run(student.id,key);
          }
          break;
        }
        case 'lesson':
          state.best[key]=Math.max(state.best[key]||0,points);
          award(state,'lesson:'+key,points===lesson.questions.length?20:5,day);
          break;
        case 'award':
          award(state,key,points,day);
          break;
      }
    }
    return true;
  };
}
