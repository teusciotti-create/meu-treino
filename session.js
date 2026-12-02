import {dayKey,phaseSets,phaseRir,restFor,running,mobility,conventions} from './program.js';

const step = (exercise,kind,set,extra={}) => ({uid:crypto.randomUUID(),exercise:structuredClone(exercise),kind,set,...extra});
const chunks = (items,kind,lib,prefs,options={}) => items.flatMap(item=>{
  const n=item.progressive && options.third ? 3 : item.sets;
  return Array.from({length:n},(_,i)=>{
    const e={...lib[item.id],...item};
    const extra={min:item.min,max:item.max,seconds:item.seconds,rest:0};
    if(item.progressive) {
      extra.min=[10,5,2][i];extra.max=[10,5,3][i];
      extra.percent=prefs.warmPercents[i];extra.workId=item.id;
    }
    return (item.unilateral&&item.seconds?['right','left']:[null]).map(side=>step(e,kind,i+1,{...extra,side}));
  }).flat();
});

export function workoutSteps(plan,lib,prefs,{phase='adapt',superset=true,warm=true,third=false}={}) {
 const prep=warm ? chunks(plan.warmup,'warmup',lib,prefs,{third}):[];
 const entries=plan.rows.map(row=>Array.from({length:phaseSets(row,phase)},(_,i)=>step(lib[row.id],'effective',i+1,{min:row.min,max:row.max,seconds:row.seconds,rest:restFor(row.rest,prefs),rir:phaseRir(plan,phase)})));
 const tail=plan.rows.slice(-2).map(row=>row.id);
 if(superset && !['adapt','deload'].includes(phase) && plan.pair?.join('|')===tail.join('|')) {
  const [a,b]=entries.splice(-2);
  for(let i=0;i<Math.max(a.length,b.length);i++){
   if(a[i]&&b[i]) {a[i].between=true;a[i].pair=i+1;b[i].pair=i+1;b[i].rest=90;}
   entries.push([a[i],b[i]].filter(Boolean));
  }
 }
 return [...prep,...entries.flat()];
}
export const mobilitySteps = (lib,prefs) => chunks(mobility,'mobility',lib,prefs);
export function runSteps(stage,prefs,longRun=false){
 const [run,walk,loops]=running[stage-1];
 const make=(name,seconds,cycle,closesCycle=false)=>step({id:name,name,convention:'none'},'run',cycle,{seconds,rest:0,cycle,loops,closesCycle});
 const steps=[];
 if(prefs.walkIn) steps.push(make('Caminhada de aquecimento',prefs.walkIn*60,0));
 for(let i=1;i<=loops;i++){steps.push(make('Corrida',stage===8&&longRun?1800:run,i,!walk));if(walk)steps.push(make('Caminhada',walk,i,true));}
 if(prefs.walkOut)steps.push(make('Caminhada de desaceleração',prefs.walkOut*60,loops+1));
 return steps;
}
export function createSession(kind,name,steps,snapshot={},now=Date.now()) {
 return {schema:2,id:crypto.randomUUID(),kind,name,day:dayKey(now),startedAt:now,steps,snapshot:structuredClone(snapshot),
 index:0,results:[],intervals:[],rests:[],state:'ready',since:now,clockKind:'preparation',workLoads:{},draft:{},status:'pending'};
}
export const currentStep = s => s.steps[s.index];
export function missingPreviousLoad(s){
 if(!s||!['rest','transition'].includes(s.state))return null;
 const index=s.results.length-1,r=s.results[index],st=s.steps[index];
 if(!r||!['effective','extra','warmup'].includes(r.kind)||Number.isFinite(r.load))return null;
 if(['body','none'].includes(r.convention||st?.exercise.convention))return null;
 return {index,result:r};
}
function switchClock(s,kind,now) {
 const end=Math.max(s.since,now);
 if(end>s.since)s.intervals.push({kind:s.clockKind,from:s.since,to:end});
 s.clockKind=kind;s.since=end;
}
export function restInfo(s,now=Date.now()){
 const ms=s.restElapsedMs+(s.state==='rest'?Math.max(0,now-s.since):0);
 return {planned:s.restPlanned,actual:ms/1000,excess:Math.max(0,ms/1000-s.restPlanned),left:s.restPlanned-ms/1000};
}
function closeRest(s,now){
 if (s.state!=='rest' && !(s.state==='paused'&&s.previousState==='rest'))return;
 const {planned,actual,excess}=restInfo(s,now);
 s.rests.push({uid:s.results.at(-1)?.uid,planned,actual,excess});
}
export function startStep(s,now=Date.now()){
 if(!['ready','rest','transition','due'].includes(s.state)||!currentStep(s))return false;
 closeRest(s,now);
 const st=currentStep(s);
 switchClock(s,st.kind==='warmup'?'warmup':'active',now);
 s.state='active';s.activeMs=0;s.stepSince=now;s.timerEnd=st.seconds?now+st.seconds*1000:null;s.draft={};return true;
}
export const elapsedStep = (s,now=Date.now()) => (s.activeMs+(s.state==='active'?Math.max(0,now-s.since):0))/1000;
export function workoutClock(s,now=Date.now()){
 const paused=s.state==='paused';
 const state=paused?s.previousState:s.state;
 if(state==='rest'){
  const info=restInfo(s,now),skipped=s.restSkipped&&info.left>0;
  return {kind:'rest',seconds:skipped?0:info.left,remaining:skipped||!info.planned?0:Math.min(1,Math.max(0,info.left/info.planned)),
   label:paused?'Descanso pausado':skipped?'Descanso antecipado':info.left<=0?'Descanso excedido':'Descanso',expired:info.left<=0};
 }
 if(!['active','due'].includes(state))return null;
 const step=currentStep(s);
 if(!step?.seconds)return {kind:'elapsed',seconds:elapsedStep(s,now),remaining:null,label:paused?'Execução pausada':'Tempo da série'};
 const left=state==='due'?0:Math.max(0,paused?s.timerLeft/1000:(s.timerEnd-now)/1000);
 const side=step.side==='right'?'Lado direito':step.side==='left'?'Lado esquerdo':'Tempo restante';
 return {kind:'countdown',seconds:left,remaining:Math.min(1,left/step.seconds),label:paused?'Execução pausada':state==='due'?'Tempo concluído':side};
}
export function completeStep(s,now=Date.now(),suspended=false){
 if(s.state!=='active'&&s.state!=='due'&&!(suspended&&['ready','rest','transition'].includes(s.state)))return false;
 const st=currentStep(s);
 if(st.exercise.unilateral && !st.side && !suspended && !(s.draft.rightDone && s.draft.leftDone))return false;
 const active=s.state==='due'?s.activeMs/1000:s.state==='active'?elapsedStep(s,now):null;
 closeRest(s,now);
 const kind=suspended?'suspended':st.kind;
 const result={uid:st.uid,exerciseId:st.exercise.id,name:st.exercise.name,muscle:st.exercise.muscle,
 secondary:st.exercise.secondary,kind,set:st.set,side:st.side,load:null,reps:null,left:null,right:null,rir:null,
 convention:st.exercise.convention||'none',duration:st.seconds&&!suspended?active:null,activeSeconds:active,
 completedAt:now,min:st.min,max:st.max,rirGoal:st.rir,...(s.draft.note?{note:s.draft.note}:{})};
 if(st.closesCycle&&!suspended)result.closesCycle=true;
 s.results.push(result);s.index++;s.draft={};s.timerEnd=null;
 if(!currentStep(s)) {
  if(s.kind==='strength'||s.kind==='legacy') endSession(s,now);
  else {switchClock(s,'transition',now);s.state='ready';endSession(s,now);}
 } else if(st.rest&&!st.between&&!suspended){
  switchClock(s,'rest',now);s.state='rest';s.restElapsedMs=0;s.restPlanned=st.rest;s.alerted=false;s.restSkipped=false;
 } else {
  switchClock(s,'transition',now);s.state='transition';
 }
 return true;
}
export function updateTime(s,now=Date.now()){
 if(s.state!=='active'||!s.timerEnd||now<s.timerEnd)return false;
 if(s.kind==='run'){
  // The user starts the run once; subsequent intervals share the exact boundary.
  while(s.state==='active'&&s.timerEnd&&now>=s.timerEnd){
   const boundary=s.timerEnd;
   completeStep(s,boundary);
   if(currentStep(s))startStep(s,boundary);
  }
  return true;
 }
 s.activeMs=elapsedStep(s,s.timerEnd)*1000;
 switchClock(s,'transition',s.timerEnd);s.state='due';return true;
}
export function pauseSession(s,now=Date.now()){
 updateTime(s,now);
 if(['paused','ended'].includes(s.state))return;
 if(s.state==='active'){s.activeMs=elapsedStep(s,now)*1000;s.timerLeft=s.timerEnd?Math.max(0,s.timerEnd-now):null;}
 if(s.state==='rest')s.restElapsedMs=restInfo(s,now).actual*1000;
 s.previousState=s.state;s.previousKind=s.clockKind;
 switchClock(s,'pause',now);s.state='paused';
}
export function resumeSession(s,now=Date.now()){
 if(s.state!=='paused')return;
 switchClock(s,s.previousKind,now);s.state=s.previousState;
 if(s.state==='active')s.timerEnd=s.timerLeft==null?null:now+s.timerLeft;
}
export function endSession(s,now=Date.now()){
 if(s.state==='ended')return;
 if(s.state==='active')updateTime(s,now);
 if(s.state==='ended')return;
 closeRest(s,now);
 switchClock(s,'closed',now);s.state='ended';s.endedAt=now;
 s.status=s.index===s.steps.length && !s.results.some(r=>r.kind==='suspended')?'done':'partial';
}
export function undoSet(s,now=Date.now()){
 if(!s.results.length||!['rest','transition','ended'].includes(s.state))return false;
 const result=s.results.pop();
 if(s.rests.at(-1)?.uid===result.uid)s.rests.pop();
 if(s.state==='ended'&&s.intervals.at(-1)?.kind==='rest')s.intervals.at(-1).kind='transition';
 if(s.state==='rest')s.clockKind='transition';
 if(s.state==='ended')s.clockKind='transition';
 switchClock(s,'transition',now);s.index--;s.state='transition';s.status='pending';delete s.endedAt;
 return true;
}
export function summary(s,now=Date.now()){
 const out={total:((s.endedAt??now)-s.startedAt)/1000};
 for(const span of [...s.intervals,...(s.state==='ended'?[]:[{kind:s.clockKind,from:s.since,to:now}])]){
  out[span.kind]=(out[span.kind]||0)+Math.max(0,span.to-span.from)/1000;
 }
 out.excess=s.rests.reduce((n,r)=>n+r.excess,0);return out;
}
export function editResult(r,values) {
 for(const [key,value] of Object.entries(values)){
  const max={load:2000,reps:999,right:999,left:999,rir:20,duration:36000}[key];
  if (max!=null && value!==null && (!Number.isFinite(value)||value<0||value>max||(['reps','left','right'].includes(key)&&!Number.isInteger(value)))) throw Error('Confira os valores da série.');
  if(key==='convention'&&!Object.hasOwn(conventions,value))throw Error('Convenção inválida.');
  if(key==='kind'&&!['warmup','effective','extra','suspended'].includes(value))throw Error('Tipo de série inválido.');
  if(max!=null||['note','convention','kind','technique','discomfort'].includes(key))r[key]=value;
 }
}
export const legacy = s => s.schema!==2;
export const sessionDay = s => s.day||dayKey(s.startedAt);
export const isOpen = s => legacy(s) ? !s.finalized && s.state!=='COMPLETED' : s.state!=='ended';
export const effective = r => !r.kind||['effective','extra'].includes(r.kind);
export const sessionKind = s => s.kind||(s.workoutKey?'strength':'bike');
export const finished = s => s.status==='done'||s.status==='concluído';
export function lastLoadResult(sessions,current,step){
 if(!['effective','extra'].includes(step.kind))return null;
 const eligible=sessions.filter(s=>s.id!==current.id&&!isOpen(s)&&s.startedAt<current.startedAt);
 const previous=eligible.sort((a,b)=>b.startedAt-a.startedAt).find(s=>s.results?.some(r=>effective(r)&&r.exerciseId===step.exercise.id));
 if(!previous)return null;
 const rows=previous.results.filter(r=>effective(r)&&r.exerciseId===step.exercise.id&&Number.isFinite(r.load));
 const result=rows.find(r=>r.set===step.set&&(!step.side||r.side===step.side))||rows.at(-1);
 return result?{result,day:sessionDay(previous)}:null;
}
export function priorResult(sessions,current,st,reference='same'){
 const list=sessions.filter(s=>s.id!==current.id && finished(s) && s.startedAt<current.startedAt).sort((a,b)=>b.startedAt-a.startedAt);
 const match=s=>s.results?.some(r=>r.exerciseId===st.exercise.id&&effective(r));
 const selected=(reference==='same'&&list.find(s=>s.snapshot?.id===current.snapshot.id&&match(s)))||list.find(match);
 if(!selected)return null;
 const rows=selected.results.filter(r=>r.exerciseId===st.exercise.id&&effective(r));
 return {id:selected.id,day:sessionDay(selected),name:selected.name,result:rows.find(r=>r.set===st.set)||rows.at(-1),rows};
}
