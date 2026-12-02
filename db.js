import {conventions,phases,preferences,library,targetPlans} from './program.js';
import {isOpen} from './session.js';
let db;
export const openDB = () => new Promise((resolve,reject)=>{
 const request=indexedDB.open('meu-treino',2);
 request.onupgradeneeded=()=>{
  const d=request.result;
  for(const name of ['sessions','records','versions','photos'])if(!d.objectStoreNames.contains(name))d.createObjectStore(name,{keyPath:'id'});
  for(const name of ['settings','local'])if(!d.objectStoreNames.contains(name))d.createObjectStore(name);
 };
 request.onerror=()=>reject(request.error);
 request.onblocked=()=>reject(Error('Feche as outras abas do Meu Treino e tente novamente.'));
 request.onsuccess=()=>{db=request.result;db.onversionchange=()=>db.close();resolve();};
});
function transact(names,mode,fn) {
 return new Promise((resolve,reject)=>{
  const tx=db.transaction(names,mode);let out;
  tx.oncomplete=()=>resolve(out);
  tx.onabort=()=>reject(tx.error||Error('O armazenamento cancelou a gravação.'));
  const stores=Object.fromEntries(names.map(n=>[n,tx.objectStore(n)]));
  try{fn(stores,value=>out=value,tx);}catch(error){tx.abort();reject(error);}
 });
}
export const getAll = name => transact([name],'readonly',(s,set)=>{const r=s[name].getAll();r.onsuccess=()=>set(r.result);});
export const get = (name,key) => transact([name],'readonly',(s,set)=>{const r=s[name].get(key);r.onsuccess=()=>set(r.result);});
export const put = (name,value,key) => transact([name],'readwrite',s=>key===undefined?s[name].put(value):s[name].put(value,key));
export const remove = (name,key) => transact([name],'readwrite',s=>s[name].delete(key));
export function writeSession(data,exclusive=false) {
 return transact(['sessions'],'readwrite',(s,set)=>{
  if(!exclusive){s.sessions.put(data);return;}
  const r=s.sessions.getAll();
  r.onsuccess=()=>{
   const previous=r.result.find(item=>item.id===data.id);
   const opening=isOpen(data)&&(!previous||!isOpen(previous));
   const found=opening&&r.result.find(item=>item.id!==data.id&&isOpen(item));
   if(found)set(found);else s.sessions.put(data);
  };
 });
}
export const savePlan = (plans,plan,previous) => transact(['local','versions'],'readwrite',s=>{
 if(previous){const key=previous.id+'-'+previous.revision,r=s.versions.getKey(key);r.onsuccess=()=>{if(r.result==null)s.versions.add({id:key,plan:previous});};}
 s.local.put(plans,'plans');s.versions.put({id:plan.id+'-'+plan.revision,plan,date:Date.now()});
});
export async function loadData() {
 const [sessions,settings,user,plans,custom,records,photos,versions,lastExport]=await Promise.all([
  getAll('sessions'),get('settings','preferences'),get('local','profile'),get('local','plans'),get('local','library'),getAll('records'),getAll('photos'),getAll('versions'),get('local','lastExport')
 ]);
 return {sessions,prefs:{...preferences,...settings},profile:{name:'',phase:'adapt',...user},plans:{...targetPlans,...plans},custom:custom||{},records,photos,versions,lastExport};
}
const plain = x => x && typeof x==='object' && !Array.isArray(x);
const str = x => typeof x==='string'&&x.length<=20000;
const id = x => typeof x==='string'&&x.length>0&&x.length<=160 && !['__proto__','prototype','constructor'].includes(x);
const num = (x,max=1e13) => typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=max;
export const validDay = x => typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const validExercise = e => plain(e)&&id(e.id)&&str(e.name)&&(!e.convention||Object.hasOwn(conventions,e.convention))
 &&(e.secondary==null||(Array.isArray(e.secondary)&&e.secondary.every(str)))&&(e.muscle==null||str(e.muscle));
export function validPlan(p,lib) {
 return plain(p)&&/^[A-E]$/.test(p.id)&&str(p.name)&&str(p.focus)&&[1,2,3,5,6].includes(p.day)&&Number.isSafeInteger(p.revision)
  &&Array.isArray(p.warmup)&&p.warmup.length<=50&&p.warmup.every(e=>validExercise(e)&&Number.isInteger(e.sets)&&e.sets>=1&&e.sets<=20&&(!e.seconds||num(e.seconds,3600)))
  &&Array.isArray(p.rows)&&p.rows.length>0&&p.rows.length<=30&&p.rows.every(r=>plain(r)&&Object.hasOwn(lib,r.id)&&Number.isInteger(r.sets)&&r.sets>=1&&r.sets<=20&&Number.isInteger(r.min)&&num(r.min,999)&&Number.isInteger(r.max)&&r.max>=r.min&&r.max<=999
  &&(num(r.rest,900)||(Array.isArray(r.rest)&&r.rest.length===2&&r.rest.every(t=>num(t,900))))&&(!r.seconds||num(r.seconds,3600))&&(!r.alternatives||Array.isArray(r.alternatives)&&r.alternatives.every(x=>Object.hasOwn(lib,x))));
}
const validResult = r => plain(r)&&id(r.exerciseId)&&str(r.name)&&['load','reps','left','right','activeSeconds','duration','durationSeconds','rir'].every(k=>r[k]==null||num(r[k],1e8));
function validSession(s) {
 if(!plain(s)||!id(s.id)||!str(s.name)||!num(s.startedAt)||!Array.isArray(s.steps)||s.steps.length>700||!Array.isArray(s.results)||s.results.length>700||!s.results.every(validResult))return false;
 if(!s.steps.every(t=>plain(t)&&validExercise(t.exercise)&&Number.isInteger(t.set)&&(!t.seconds||num(t.seconds,10800))&&(!t.rest||num(t.rest,900))))return false;
 if(!Number.isInteger(s.index)||s.index<0||s.index>s.steps.length||s.results.length!==s.index)return false;
 if(s.schema===2)return validDay(s.day)&&['strength','legacy','mobility','run'].includes(s.kind)&&['ready','rest','transition','active','due','paused','ended'].includes(s.state)&&plain(s.snapshot)&&num(s.since)&&Array.isArray(s.rests)&&s.rests.every(r=>plain(r)&&num(r.planned)&&num(r.actual)&&num(r.excess))&&Array.isArray(s.intervals)&&s.intervals.length<=10000&&s.intervals.every((v,i)=>plain(v)&&num(v.from)&&num(v.to)&&v.from<=v.to&&(!i||v.from>=s.intervals[i-1].to));
 return ['READY','RESTING','REST_FINISHED','ACTIVE_REPS','ACTIVE_TIMED','PAUSED','COMPLETED'].includes(s.state)&&plain(s.settings)&&plain(s.cardio)&&Array.isArray(s.rests);
}
const validImage = x => typeof x==='string'&&/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(x)&&x.length<2500000;
const validPhoto = p => plain(p)&&id(p.id)&&validDay(p.day)&&['front','side','back'].includes(p.angle)&&validImage(p.image)&&(p.weight==null||num(p.weight,500));
const validRecord = r => plain(r)&&id(r.id)&&validDay(r.day)&&['bjj','bike','run','mobility','measurement','recreation','recovery','strength','rest','review'].includes(r.kind)&&['done','partial','delayed','suspended','pending'].includes(r.status)&&Object.values(r).every(v=>v==null||str(v)||num(v)||typeof v==='boolean');
function validPreferences(p) {
 if(!plain(p))return false;
 if(p.theme!=null&&!['dark','light','default'].includes(p.theme))return false;
 if(p.runStage!=null&&(!Number.isInteger(p.runStage)||p.runStage<1||p.runStage>8))return false;
 return ['stepKg','rangeLong','rangeShort','walkIn','walkOut'].every(k=>p[k]==null||(num(p[k],900)&&(k!=='stepKg'||p[k]>0)))
 &&(!p.warmPercents||Array.isArray(p.warmPercents)&&p.warmPercents.length===3&&p.warmPercents.every(x=>num(x,100)));
}
function validProfile(p) {
 return plain(p)&&(!p.cycleStart||validDay(p.cycleStart))&&(!p.phase||Object.hasOwn(phases,p.phase))&&(!p.avatar||validImage(p.avatar))
 &&(p.name==null||str(p.name))&&(p.goals==null||str(p.goals))&&['estimatedLow','estimatedHigh','age','height'].every(key=>p[key]==null||num(p[key],500));
}
export function validateBackup(b) {
 if(!plain(b)||b.format!=='meu-treino'||![1,2].includes(b.schema)||!validPreferences(b.settings))throw Error('Formato ou configurações do backup incompatíveis.');
 const lib=b.library||{},plans=b.plans||{};
 if(!plain(lib)||!Object.entries(lib).every(([key,e])=>key===e.id&&validExercise(e))||!plain(plans)||!Object.values(plans).every(p=>validPlan(p,{...library,...lib})))throw Error('Biblioteca ou fichas inválidas.');
 const checks={sessions:validSession,records:validRecord,photos:validPhoto,versions:v=>plain(v)&&id(v.id)&&validPlan(v.plan,{...library,...lib})};
 for(const [name,fn] of Object.entries(checks)){
  const items=b[name]??[];
  if(!Array.isArray(items)||items.length>20000||!items.every(fn)||new Set(items.map(x=>x.id)).size!==items.length)throw Error('Registros inválidos ou duplicados em '+name+'.');
 }
 if(b.profile&&!validProfile(b.profile))throw Error('Perfil inválido.');
 return b;
}
export function restore(input,replace=false){
 const b=validateBackup(input),collections=['sessions','records','photos','versions'];
 const groups=[...collections,'settings','local'];
 return transact(groups,'readwrite',(s,set,tx)=>{
  const existing=s.sessions.getAll();
  existing.onsuccess=()=>{
   const candidates=replace?new Map():new Map(existing.result.map(row=>[row.id,row]));
   for(const row of b.sessions||[])if(replace||!candidates.has(row.id))candidates.set(row.id,row);
   if([...candidates.values()].filter(isOpen).length>1){tx.abort();return;}
   for(const name of collections){
    if(replace)s[name].clear();
    for(const row of b[name]||[]){
     if(replace)s[name].put(row);
     else {const request=s[name].getKey(row.id);request.onsuccess=()=>{if(request.result==null)s[name].add(row);};}
    }
   }
   if(replace||b.settings){const r=s.settings.get('preferences');r.onsuccess=()=>{if(replace||!r.result)s.settings.put(b.settings,'preferences');};}
   for(const [key,value] of Object.entries({profile:b.profile,library:b.library,plans:b.plans})){
    const r=s.local.get(key);r.onsuccess=()=>{
     if(replace){if(value)s.local.put(value,key);else s.local.delete(key);}
     else if(value)s.local.put(key==='profile'?(r.result||value):{...value,...r.result},key);
    };
   }
   set(true);
  };
 });
}
