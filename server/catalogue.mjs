import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const source = name => readFileSync(new URL('../src/'+name,import.meta.url),'utf8');
const catalogue = runInNewContext(source('content.js')+'\n'+source('identity.js')+
  '\n({lessons,courses,examTasks,sequences,makeAlias,validAvatar})',{}, {timeout:1000});
export const {lessons,courses,examTasks,sequences,makeAlias,validAvatar}=catalogue;
export const lessonMap=new Map(lessons.map(item=>[item.id,item]));
export const questionMap=new Map(lessons.flatMap(item=>
  item.questions.map(question=>[question.id,question])));
export const emptyProgress=()=>({
  xp:0,visited:{},best:{},recalls:{},days:{},earned:{},starred:{},last:'',
  stats:{correct:0,total:0,combo:0}
});
