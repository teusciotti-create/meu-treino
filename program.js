export const VERSION = '2.3.0';
export const dayKey = (date = new Date()) => {
  const d = new Date(date);
  return [d.getFullYear(), d.getMonth()+1, d.getDate()].map((n,i)=>i ? String(n).padStart(2,'0') : n).join('-');
};
export const atDay = day => new Date(day+'T12:00:00');
export function plusDays(day,n) {
  const date = atDay(day); date.setDate(date.getDate()+n); return dayKey(date);
}
export const dayDiff = (a,b) => Math.round((atDay(a)-atDay(b))/86400000);
export const monday = day => plusDays(day,-((atDay(day).getDay()+6)%7));
export const schedule = [null,'A','B','C',null,'D','E'];
export const phases = {adapt:'Semanas 1–2 · Readaptação',build:'Semanas 3–4 · Aproximação',target:'Semanas 5–8 · Ficha-alvo',maintain:'Semanas 9–12 · Consolidação',deload:'Semana de recuperação'};
export const conventions = {total:'Carga total',dumbbell:'Por halter',bar:'Por lado da barra',machine:'Indicada na máquina',body:'Peso corporal',assist:'Carga de assistência',none:'Sem carga'};
export const preferences = {
  theme:'dark', vibration:true, vibrationMode:'long', sound:false, wakeLock:true, stepKg:0.5, rangeLong:120, rangeShort:75,
  reference:'same', walkIn:5, walkOut:5, runUnlocked:false, pedalUnlocked:false, runStage:1, saturday:'bike',
  start:'05:10', deadline:'06:30', defaultConvention:'total', warmPercents:[40,60,80], units:'métrico'
};
export const activityNames = {strength:'Musculação', mobility:'Mobilidade e flexibilidade',bjj:'Jiu-jítsu',bike:'Ciclismo',run:'Corrida',rest:'Descanso',recreation:'Recreação',measurement:'Avaliação física',recovery:'Recuperação'};
export const statusNames = {done:'Concluída',partial:'Parcial',delayed:'Adiada',suspended:'Suspensa',pending:'Pendente'};
export const makeExercise = (id,name,muscle,convention='machine',cue='',secondary=[]) => ({id,name,muscle,convention,cue,secondary});
const exercises = [
  makeExercise('leg45','Leg press 45°','Quadríceps','machine','Mantenha quadril e costas apoiados.', ['Glúteos']),
  makeExercise('leg-curl','Cadeira flexora','Posteriores de coxa','machine','Controle a volta do movimento.'),
  makeExercise('hip-lift','Elevação pélvica','Glúteos','total','Estenda o quadril com controle.'),
  makeExercise('adductor','Cadeira adutora','Adutores'), makeExercise('abductor','Cadeira abdutora','Abdutores'),
  makeExercise('standing-calf','Panturrilha em pé','Panturrilhas'), makeExercise('seated-calf','Panturrilha sentado','Panturrilhas'),
  makeExercise('cable-crunch','Abdominal na polia','Abdômen e core'),
  makeExercise('incline-db','Supino inclinado com halteres','Peitoral','dumbbell','Mantenha apoio estável e controle a descida.',['Tríceps','Deltoide anterior']),
  makeExercise('machine-press','Supino horizontal na máquina','Peitoral','machine','Ajuste o banco antes de começar.',['Tríceps','Deltoide anterior']),
  makeExercise('high-crossover','Crossover na polia alta','Peitoral'),makeExercise('side-raise','Elevação lateral','Deltoide lateral','dumbbell'),
  makeExercise('rope-triceps','Tríceps na corda','Tríceps'),makeExercise('reverse-crunch','Abdominal reverso','Abdômen e core','body'),
  makeExercise('lat-pull','Puxada alta','Costas','machine','Evite embalar o tronco.',['Bíceps']),
  makeExercise('chest-row','Remada com apoio no peito','Costas','machine','Mantenha o apoio do peito.',['Bíceps','Deltoide posterior']),
  makeExercise('reverse-fly','Voador inverso','Deltoide posterior'),
  makeExercise('straight-curl','Rosca direta','Bíceps','total'),makeExercise('alt-curl','Rosca alternada','Bíceps','dumbbell'),
  {...makeExercise('pallof','Pallof press na polia','Abdômen e core'),unilateral:true},
  makeExercise('chest-fly','Voador peitoral','Peitoral'),makeExercise('assisted-pull','Barra fixa assistida','Costas','assist','Registre a assistência indicada.',['Bíceps']),
  makeExercise('hammer-curl','Rosca martelo','Bíceps','dumbbell')
];
export const library = Object.fromEntries(exercises.map(e=>[e.id,e]));
const row = (id,sets,min,max,rest,alternatives=[]) => ({id,sets,min,max,rest,alternatives});
const timed = (id,name,seconds,unilateral=false,sets=1) => ({id,name,seconds,unilateral,sets});
const prep = (id,name,sets=1,min=15,max=min,progressive=false) => ({id,name,sets,min,max,progressive});
const opener = timed('chest-stretch','Chest Opener Stretch',15);
const cross = timed('cross-stretch','Cross-Body Shoulder Stretch',15,true);
const overhead = timed('overhead-stretch','Overhead Shoulder Stretch',15,true);
const lat = timed('lat-stretch','Alongamento de dorsais com apoio',15);
const legsWarm = [prep('warm-calf','Elevação de panturrilhas sem carga'),prep('leg45','Leg press · aquecimento progressivo',2,10,10,true)];
const pressWarm = [opener,cross,prep('incline-db','Supino inclinado · aquecimento progressivo',2,10,10,true)];
const makePlan = (id,name,day,focus,warmup,rows,extra={}) => ({id,revision:1,name,day,focus,warmup,rows,...extra});
export const targetPlans = {
 A:makePlan('A','Pernas · Adutores',1,'Pernas, adutores, panturrilhas e abdômen',legsWarm,[row('leg45',4,8,12,[120,150]),row('leg-curl',3,10,15,90),row('hip-lift',2,10,12,90),row('adductor',2,12,20,60),row('standing-calf',3,12,20,[60,90]),row('cable-crunch',2,12,15,60)]),
 B:makePlan('B','Peito · Ombros · Tríceps',2,'Peitoral, ombros, tríceps e abdômen',pressWarm,[row('incline-db',3,8,12,[120,150]),row('machine-press',2,10,12,120),row('high-crossover',2,12,15,[60,90]),row('side-raise',3,12,20,[60,90]),row('rope-triceps',2,10,15,[60,90]),row('reverse-crunch',2,12,20,60)],{rir:3}),
 C:makePlan('C','Costas · Bíceps',3,'Costas, bíceps, deltoide posterior e core',[lat,overhead,prep('lat-pull','Puxada alta · aquecimento progressivo',2,10,10,true)],[row('lat-pull',3,8,12,120),row('chest-row',3,8,12,120),row('reverse-fly',2,12,20,[60,90]),row('straight-curl',2,10,12,90,['alt-curl']),row('pallof',2,10,12,60)]),
 D:makePlan('D','Pernas · Abdutores',5,'Pernas, abdutores, panturrilhas e abdômen',legsWarm,[row('leg45',4,10,12,[120,150]),row('leg-curl',3,10,15,90),row('hip-lift',2,10,15,90),row('abductor',2,12,20,60),row('seated-calf',3,12,20,[60,90]),row('cable-crunch',2,12,15,60)]),
 E:makePlan('E','Superiores completos',6,'Peitoral, costas, ombros e braços',[...pressWarm,prep('chest-row','Remada · preparação leve',1,8,12)],[row('incline-db',3,8,12,120),row('chest-row',3,8,12,120),row('chest-fly',2,12,15,90),row('lat-pull',2,8,12,120,['assisted-pull']),row('side-raise',2,12,20,[60,90]),row('hammer-curl',2,10,12,90),row('rope-triceps',2,10,15,90)],{pair:['hammer-curl','rope-triceps']})
};
export const mobility = [
 timed('hamstring-stretch','Seated Single-Leg Hamstring Stretch',30,true,2),timed('low-lunge','Low Lunge Stretch adaptado em pé',30,true,2),
 prep('glute-bridge','Glute Bridge',2,12),timed('calf-stretch','Alongamento de panturrilhas',30,true,2),
 ...[opener,cross,overhead,lat].map(e=>({...e,seconds:30,sets:2}))
];
export const running = [[30,90,8],[60,120,6],[120,120,5],[180,120,5],[300,120,4],[600,120,2],[1200,0,1],[1500,0,1]];
export const reviews = [[7,'Avaliação operacional'],[14,'Avaliação da readaptação'],[30,'Avaliação física e recuperação'],[60,'Revisão estratégica'],[90,'Revisão completa']];
export const measurements = {waist:'Cintura (altura do umbigo)',chest:'Peitoral',shoulders:'Ombros',armL:'Braço esquerdo',armR:'Braço direito',forearmL:'Antebraço esquerdo',forearmR:'Antebraço direito',hip:'Quadril',thighL:'Coxa esquerda',thighR:'Coxa direita',calfL:'Panturrilha esquerda',calfR:'Panturrilha direita'};
export const restFor = (rest,prefs) => Array.isArray(rest) ? Math.max(rest[0],Math.min(rest[1],rest[0]===120 ? prefs.rangeLong : prefs.rangeShort)) : rest;
export function phaseSets(row,phase) {
 if(phase==='adapt') return Math.min(row.sets,['adductor','abductor','high-crossover'].includes(row.id)?1:2);
 if(phase==='build') return Math.min(row.sets,Math.max(2,row.sets-1));
 if(phase==='deload') return Math.max(1,Math.ceil(row.sets/2));
 return row.sets;
}
export function phaseRir(plan,phase) {
 if(phase==='adapt'||phase==='deload') return '3–4';
 if(plan.rir) return String(plan.rir);
 return phase==='build'?'2–3':'1–3';
}
export function plannedActivities(day,prefs,profile={}) {
 const dow=atDay(day).getDay(), list=[];
 if(schedule[dow]) list.push('strength');
 if(dow===2||dow===4) list.push('bjj');
 if(dow===4||dow===6) list.push('mobility');
 const adapted=profile.cycleStart && dayDiff(day,profile.cycleStart)>=14 && profile.phase!=='adapt';
 if(dow===6 && adapted && prefs.saturday==='run' && prefs.runUnlocked) list.push('run');
 if(dow===6 && adapted && prefs.saturday==='bike' && prefs.pedalUnlocked) list.push('bike');
 if(dow===0) list.push('rest');
 return list;
}
