import {createSession,legacy} from './session.js';
import {initializeTiming} from './timing.js';

export function resumeLegacy(input,now=Date.now()){
 if(!legacy(input))return structuredClone(input);
 const old=structuredClone(input);
 const embedded=structuredClone(input);
 initializeTiming(old,now);
 const steps=old.steps.map(({exercise,set,round})=>({
  uid:crypto.randomUUID(), exercise:{...exercise,convention:'total'},set,round,kind:'effective',seconds:exercise.seconds,rest:exercise.rest
 }));
 const s=createSession('legacy',old.name,steps,{version:old.version},old.startedAt);
 const state=old.state==='PAUSED'?old.previousState:old.state;
 const names={READY:'ready',ACTIVE_REPS:'active',ACTIVE_TIMED:'active',RESTING:'rest',REST_FINISHED:'rest'};
 s.state=names[state]||'ready';s.index=old.index;s.id=old.id;s.note=old.note;
 s.results=old.results.map((r,i)=>({...r,uid:steps[i].uid,kind:'effective',duration:r.durationSeconds}));
 s.rests=old.rests.map((r,i)=>({uid:steps[r.afterStep]?.uid||steps[i]?.uid,planned:r.plannedSeconds,actual:r.actualSeconds,excess:r.excessSeconds||0}));
 s.intervals=(old.timing?.intervals||[]).map(x=>({...x}));
 const first=s.intervals[0]?.from??old.timing?.since??now;
 if(first>old.startedAt)s.intervals.unshift({kind:'unclassified',from:old.startedAt,to:first});
 s.since=old.timing?.since??now;s.clockKind=old.timing?.kind||'preparation';
 s.legacySnapshot=embedded;s.cardio=old.cardio;
 if(s.state==='rest'){
  s.restPlanned=old.restPlannedSeconds;
  const until=old.state==='PAUSED'?old.pausedAt:s.since;
  s.restElapsedMs=Math.max(0,until-old.restStartedAt-(old.restPauseMs||0));
  s.alerted=old.restAlerted;
 } else if(s.state==='active'){
  const previous=s.intervals.filter(x=>x.kind==='active').reduce((a,x)=>a+Math.max(0,x.to-Math.max(x.from,old.stepStartedAt)),0);
  s.activeMs=previous||0;s.timerEnd=old.timerEnd;
  if(old.draft)for(const k of ['right','left'])if(old.draft[k]!=null)s.draft[k+'Done']=true;
 }
 if(old.state==='PAUSED'){
  s.state='paused';s.previousState=names[state]||'ready';
  s.previousKind=s.previousState==='rest'?'rest':s.previousState==='active'?'active':'preparation';
  s.clockKind='pause';s.timerLeft=state==='ACTIVE_TIMED'?old.timerRemaining:null;
 }
 return s;
}
