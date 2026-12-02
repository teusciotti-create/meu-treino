import {dayKey,plusDays,monday,dayDiff,schedule,activityNames,conventions,measurements,reviews,atDay} from './program.js';
import {effective,finished,sessionDay,sessionKind,isOpen,legacy,summary} from './session.js';
export const mean = values => values.length?values.reduce((a,v)=>a+v,0)/values.length:null;
export const sum = values => values.reduce((a,v)=>a+(v||0),0);
export function groupBy(values,keyFor) {
 const groups=new Map();
 for(const value of values){
  const key=keyFor(value),group=groups.get(key);
  if(group)group.push(value);else groups.set(key,[value]);
 }
 return groups;
}
export const inPeriod = (date,{from='',to=''}={}) => (!from||date>=from)&&(!to||date<=to);
export const byDay = rows => [...rows].sort((a,b)=>a.day.localeCompare(b.day)||(a.createdAt||0)-(b.createdAt||0));
export const actual = r => r.status==='done'||r.status==='partial';
export const number = (n,d=1) => Number.isFinite(n)?n.toLocaleString('pt-BR',{maximumFractionDigits:d}):'—';
export const minutes = n => Number.isFinite(n)?number(n/60,1)+' min':'—';
export const dateText = x => x?atDay(x).toLocaleDateString('pt-BR'):'—';
export const repsFor = r => r.left!=null&&r.right!=null?r.left+r.right:r.reps;
export function trainingMonth(data,month,today=dayKey()){
 const first=month+'-01',start=monday(first);
 const next=atDay(first);next.setMonth(next.getMonth()+1);
 const last=plusDays(dayKey(next),-1);
 const training=['strength','mobility','bjj','bike','run','recreation'];
 const sessions=groupBy(data.sessions.filter(s=>!isOpen(s)&&training.includes(sessionKind(s))&&(finished(s)||(s.results||[]).some(r=>r.kind!=='suspended'))),sessionDay);
 const records=groupBy(data.records.filter(r=>training.includes(r.kind)&&actual(r)),r=>r.day);
 const days=Array.from({length:Math.ceil((dayDiff(last,start)+1)/7)*7},(_,i)=>{
  const day=plusDays(start,i);
  if(day.slice(0,7)!==month)return {day,status:'outside',sessions:[],records:[]};
  if(day>today)return {day,status:'future',sessions:[],records:[]};
  const ss=sessions.get(day)||[],rr=records.get(day)||[];
  const status=ss.some(finished)||rr.some(r=>r.status==='done')?'done':ss.length||rr.length?'partial':'empty';
  return {day,status,sessions:ss,records:rr};
 });
 const trained=days.filter(d=>['done','partial'].includes(d.status));
 const sets=trained.flatMap(d=>d.sessions.filter(s=>sessionKind(s)==='strength').flatMap(s=>(s.results||[]).filter(effective)));
 return {days,trained:trained.length,unlogged:days.filter(d=>d.status==='empty').length,sets:sets.length,rir:mean(sets.map(r=>r.rir).filter(Number.isFinite))};
}
export function exampleTraining(today=dayKey()){
 const distances=[25,22,18,15,12,9,6,3,1];
 return distances.map((distance,i)=>{
  const day=plusDays(today,-distance),startedAt=+atDay(day),load=40+Math.floor(i/2)*5;
  return {id:'example-'+i,schema:2,day,startedAt,endedAt:startedAt+1800000,state:'ended',status:i===4?'partial':'done',
   kind:'strength',name:'Treino de pernas',results:Array.from({length:i===4?2:3},(_,j)=>({
    exerciseId:'leg45',name:'Leg press 45°',muscle:'Quadríceps',set:j+1,kind:'effective',convention:'machine',
    load,reps:10+(i%2)-j,rir:2+(j%2),completedAt:startedAt+60000*(j+1)
   }))};
 });
}
const kgReps = rows => rows.filter(r=>r.load!=null&&repsFor(r)!=null&&!['body','assist','none'].includes(r.convention));
export function performance(sessions,id,convention,period,load) {
 return sessions.filter(s=>!isOpen(s)&&inPeriod(sessionDay(s),period)).sort((a,b)=>a.startedAt-b.startedAt).flatMap(s=>{
  const rows=s.results.filter(r=>effective(r)&&r.exerciseId===id&&(r.convention||'legacy')===convention);
  if(!rows.length)return [];
  const comparable=rows.filter(r=>r.load!=null);
  const loads=comparable.map(r=>r.load), reps=rows.filter(r=>load!==null&&r.load===load).map(repsFor).filter(Number.isFinite);
  const volume=kgReps(rows);
  const best=[...rows].filter(r=>Number.isFinite(repsFor(r))).sort((a,b)=>(b.load??-1)-(a.load??-1)||repsFor(b)-repsFor(a))[0];
  return [{day:sessionDay(s),when:s.startedAt,sessionId:s.id,load:loads.length?(convention==='assist'?Math.min(...loads):Math.max(...loads)):null,
   reps:reps.length?Math.max(...reps):null,best,bestReps:best?repsFor(best):null,maxReps:Math.max(...rows.map(repsFor).filter(Number.isFinite),0)||null,volume:volume.length===rows.length&&convention!=='legacy'?sum(volume.map(r=>r.load*repsFor(r))):null,
   sets:rows.length,rir:mean(rows.map(r=>r.rir).filter(Number.isFinite)),rows,name:s.name,
   complete:finished(s),expected:s.steps?.filter(t=>t.kind==='effective'&&t.exercise.id===id).length||0}];
 });
}
export function metricChange(points,key){
 const last=points.at(-1),previous=points.at(-2);
 const value=Number.isFinite(last?.[key])?last[key]:null;
 const delta=value!==null&&Number.isFinite(previous?.[key])?value-previous[key]:null;
 return {value,delta,day:last?.day,previousDay:previous?.day,count:points.filter(p=>Number.isFinite(p[key])).length};
}
export function progressAdvice(points,convention,recovery) {
 const p=points.at(-1), prev=points.at(-2);
 if(!p)return '';
 if(p.rows.some(r=>r.discomfort))return 'Houve desconforto nesta execução. O registro será mantido como referência.';
 if(recovery&&(recovery.fatigue>=8||(recovery.energy!=null&&recovery.energy<=3)))return 'O registro do dia indica fadiga alta ou disposição baixa. Revise a recuperação antes de avaliar uma progressão.';
 const adequate=p.complete&&p.expected>0&&p.rows.length===p.expected&&p.rows.every(r=>r.kind==='effective'&&r.technique==='adequate'&&r.discomfort===false&&
  (r.left==null&&r.right==null?Number.isFinite(r.reps)&&r.reps>=r.max:Number.isFinite(r.left)&&Number.isFinite(r.right)&&r.left>=r.max&&r.right>=r.max)&&Number.isFinite(r.rir)&&r.rir>=parseInt(r.rirGoal,10)&&r.load!=null&&r.load===p.rows[0].load);
 if(adequate&&!['legacy','assist','body','none'].includes(convention))return 'Todas as séries registradas atingiram o topo da faixa com o RIR planejado, técnica adequada e ausência de desconforto. Avalie um pequeno aumento de carga.';
 if(prev&&p.reps!=null&&prev.reps!=null)return p.reps>prev.reps?'Mais repetições com a carga selecionada.':p.reps===prev.reps?'Repetições mantidas com a carga selecionada.':'Repetições abaixo da referência com a carga selecionada.';
 return 'Os gráficos mostram a evolução com os valores registrados.';
}
export function distribution(sessions,plans,library,day=dayKey()){
 const result={};
 const item=key=>result[key]??={planned:0,done:0,indirect:0,days:new Set()};
 for(const p of Object.values(plans))for(const r of p.rows)if(library[r.id]?.muscle)item(library[r.id].muscle).planned+=r.sets;
 const from=monday(day),to=plusDays(from,6);
 for(const s of sessions.filter(s=>inPeriod(sessionDay(s),{from,to})&&sessionKind(s)==='strength')){
  for(const r of s.results.filter(effective)){
   if(r.muscle){const entry=item(r.muscle);entry.done++;entry.days.add(sessionDay(s));}
   for(const muscle of r.secondary||[])if(muscle!==r.muscle)item(muscle).indirect++;
  }
 }
 return Object.entries(result);
}
export function reviewDates(profile,records,day=dayKey()){
 const cycle=profile.cycleStart?reviews.map(([n,label])=>({key:'cycle-'+profile.cycleStart+'-'+n,label,day:plusDays(profile.cycleStart,n)})):[];
 const measured=records.filter(r=>r.kind==='measurement'&&actual(r));
 const recurrence=(key,label,days,test)=>{
  const last=byDay(measured.filter(test)).at(-1);
  return {key,label,day:last?plusDays(last.day,days):day,recurring:true};
 };
 return [...cycle.filter(x=>!records.some(r=>r.kind==='review'&&r.reviewKey===x.key)),
  recurrence('weight','Pesagem',7,r=>r.weight!=null),recurrence('waist','Cintura',14,r=>r.waist!=null),
  recurrence('measure','Demais medidas',30,r=>Object.keys(measurements).some(k=>k!=='waist'&&r[k]!=null))].sort((a,b)=>a.day.localeCompare(b.day));
}
export function makeReport(data,period) {
 const ss=data.sessions.filter(s=>inPeriod(sessionDay(s),period)), rr=byDay(data.records.filter(r=>inPeriod(r.day,period)));
 const strength=ss.filter(s=>sessionKind(s)==='strength'), completed=strength.filter(finished);
 const rows=strength.flatMap(s=>s.results), planned=period.from&&period.to?Array.from({length:Math.min(dayDiff(period.to,period.from)+1,3700)},(_,i)=>plusDays(period.from,i)).filter(d=>schedule[atDay(d).getDay()]).length:null;
 const out=['# Revisão de treino','',dateText(period.from)+' a '+dateText(period.to),'',
  '## Treino e consistência','', '- Musculação prevista pelo calendário atual: '+number(planned),'- Sessões concluídas: '+completed.length,
  '- Sessões registradas entre completas e parciais: '+strength.length,'- Séries efetivas: '+rows.filter(effective).length,
  '- Duração média registrada: '+minutes(mean(strength.filter(s=>s.endedAt).map(s=>(s.endedAt-s.startedAt)/1000))),
  '- Descanso real médio: '+minutes(mean(strength.flatMap(s=>legacy(s)?s.rests.filter(r=>r.excessSeconds!=null).map(r=>r.actualSeconds):s.rests.map(r=>r.actual)))),'',
  '### Séries diretas por grupo',''];
 const groups=groupBy(rows.filter(r=>effective(r)&&r.muscle),r=>r.muscle);
 out.push(...[...groups].map(([name,list])=>'- '+name+' — '+list.length));
 const exercises=groupBy(rows.filter(effective),r=>r.exerciseId+'|'+(r.convention||'legacy'));
 out.push('','### Desempenho por exercício','');
 for(const list of exercises.values()){
  const r=list[0],points=performance(strength,r.exerciseId,r.convention||'legacy',period,null);
  out.push('- '+r.name+' ('+(conventions[r.convention]||'convenção antiga não informada')+')');
  out.push(...points.map(p=>'  - '+dateText(p.day)+' — '+p.rows.map(x=>number(x.load)+' kg × '+number(repsFor(x),0)).join(' / ')));
  const loads=points.map(p=>p.load).filter(Number.isFinite),reps=points.map(p=>p.maxReps).filter(Number.isFinite),vol=points.map(p=>p.volume).filter(Number.isFinite);
  if(loads.length||reps.length||vol.length)out.push('  - Melhores registros no período — '+(r.convention==='assist'?'menor assistência ':'carga ')+number(loads.length?(r.convention==='assist'?Math.min(...loads):Math.max(...loads)):null)+' kg, '+number(reps.length?Math.max(...reps):null)+' reps, volume '+number(vol.length?Math.max(...vol):null)+' kg·rep.');
 }
 const rides=rr.filter(r=>r.kind==='bike'&&actual(r)),bjj=rr.filter(r=>r.kind==='bjj'&&actual(r));
 const weeks=groupBy(bjj,r=>monday(r.day));
 const runs=rr.filter(r=>r.kind==='run'&&actual(r));
 const doneRuns=ss.filter(s=>s.kind==='run'&&['done','partial'].includes(s.status));
 out.push('','## Atividades complementares','', '- Jiu-jítsu — '+bjj.length+' aulas, '+minutes(sum(bjj.map(r=>(r.duration||0)*60)))+'.',
  ...[...weeks].map(([day,list])=>'  - Semana de '+dateText(day)+' — '+list.length+' aulas.'),'- Bicicleta — '+number(sum(rides.map(r=>r.distance)))+' km registrados.',
  '- Corridas registradas — '+(runs.length+doneRuns.length)+'.',
  ...runs.map(r=>'  - '+dateText(r.day)+' — '+number(r.distance)+' km, '+number(r.duration)+' min.'),
  ...doneRuns.map(s=>'  - '+dateText(sessionDay(s))+' — '+number(s.activity?.distance)+' km, '+minutes(summary(s).active)+'.'));
 out.push('','## Medidas e recuperação','');
 for(const r of rr.filter(r=>['measurement','recovery'].includes(r.kind))){
  const fields=r.kind==='measurement'?{weight:'Peso (kg)',...measurements}:{sleep:'Sono (h)',quality:'Qualidade do sono',energy:'Disposição',fatigue:'Fadiga',stress:'Estresse'};
  out.push('- '+dateText(r.day)+' — '+Object.entries(fields).filter(([k])=>r[k]!=null).map(([k,label])=>label+' '+number(r[k])).join(', ')+(r.note?' · '+r.note:''));
 }
 out.push('','## Desconfortos, suspensões e observações','');
 for(const [name,list] of groupBy(rows.filter(r=>r.kind==='suspended'),r=>r.name))out.push('- '+name+' suspenso '+list.length+' vez(es).');
 for(const s of ss){if(s.note||s.activity?.discomfort)out.push('- '+dateText(sessionDay(s))+' — '+s.name+' — '+[s.note,s.activity?.discomfort].filter(Boolean).join(' · '));for(const r of s.results.filter(r=>r.note||r.discomfort))out.push('- '+r.name+' — '+[r.discomfort?'Desconforto registrado':'',r.note].filter(Boolean).join(' · '));}
 for(const r of rr.filter(r=>r.note||r.painRegion||r.discomfort||r.status==='suspended'||r.techniques||r.difficulties))out.push('- '+dateText(r.day)+' — '+(activityNames[r.kind]||r.kind)+' — '+[r.painRegion,r.painIntensity==null?'':r.painIntensity+'/10',r.painActivity,r.discomfort,r.techniques,r.difficulties,r.note].filter(Boolean).join(' · '));
 return out.join('\n');
}
