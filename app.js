import {VERSION,dayKey,plusDays,dayDiff,library,targetPlans,plannedActivities,makeExercise,activityNames,statusNames,measurements,conventions,phases} from './program.js';
import {openDB,loadData,put,remove,writeSession,savePlan,validPlan,validDay,validateBackup,restore} from './db.js';
import {workoutSteps,mobilitySteps,runSteps,createSession,currentStep,startStep,completeStep,updateTime,pauseSession,resumeSession,endSession,undoSet,restInfo,summary,editResult,isOpen,legacy,sessionDay,effective,workoutClock,missingPreviousLoad} from './session.js';
import {resumeLegacy} from './legacy.js';
import {pages,home,plansScreen,execute,resultInputs,signed,restLabel} from './screens.js';
import {profileScreen,historyScreen,detailSession,progressScreen,reviewsScreen,photosScreen,runningScreen,recordForm,activityTypes,bikeTrips,bikeLegs,regions,urgentText,submit} from './tracking.js';
import {planForm,exerciseRow,prepareForm,libraryForm,sessionEditForm} from './editors.js';
import {esc,btn,icon,num,field,select,area,opt,clock,empty} from './ui.js';
import {dateText,number,minutes,makeReport,reviewDates} from './analytics.js';

const app=document.getElementById('app'),notice=document.getElementById('notice');
const dialog=document.getElementById('dialog'),modalBody=document.getElementById('dialog-body');
const state={page:'home',day:dayKey(),history:{},progress:{}};
let data,session,registration,installPrompt,wake,wakePending,audio,timer,trash,busy=false,queuedEdit=Promise.resolve(),touchUpdate=false;
let temporaryPlan,backupCandidate,loadDebounce,pendingSaveError;
let loadGate;
function askPreviousLoad(){
 const missing=missingPreviousLoad(session);
 if(!missing)return false;
 loadGate={id:session.id,index:missing.index,uid:missing.result.uid,confirmed:false};
 modal('Falta registrar a carga','<p>'+esc(missing.result.name)+' · série '+missing.result.set+'</p><form data-form="load-before-start">'
  +num('Carga (kg)','load',null,2000,.01)+'<p class="muted">'+esc(conventions[missing.result.convention]||'Carga utilizada')+'. Use 0 se não adicionou peso.</p>'
  +submit('Salvar e iniciar próxima série')+'</form><div class="gate-actions">'+btn('Voltar ao registro','load-return','secondary')+btn('Continuar sem carga','load-skip','quiet')+'</div>');
 return true;
}
function checkLoadGate(){
 if(!loadGate||session?.id!==loadGate.id||session.results[loadGate.index]?.uid!==loadGate.uid||!['rest','transition'].includes(session.state))throw Error('A série mudou. Feche esta janela e confira o registro.');
}
async function beginStep(){navigator.vibrate?.(0);await mutate(startStep,{scroll:true});}
async function intro(){
 if(sessionStorage.getItem('mt-intro'))return;
 sessionStorage.setItem('mt-intro','1');
 const hour=new Date().getHours(),greeting=hour<12?'Bom dia':hour<18?'Boa tarde':'Boa noite';
 const welcome=document.createElement('section');welcome.className='app-intro';welcome.setAttribute('aria-label','Boas-vindas');
 welcome.innerHTML='<div class="intro-brand"><img src="./assets/mt-mark.svg" alt="Meu Treino" width="88" height="88"></div><div class="intro-greeting"><h1>'+greeting+', '+esc(localName().trim().split(/\s+/)[0])+'</h1><p>Bem-vindo a mais um treino.</p></div><button class="quiet intro-skip">Ir para o app</button>';
 app.inert=true;document.body.append(welcome);welcome.querySelector('button').focus();
 await new Promise(resolve=>{let timer;const finish=()=>{clearTimeout(timer);welcome.remove();app.inert=false;resolve();};welcome.querySelector('button').onclick=finish;timer=setTimeout(finish,matchMedia('(prefers-reduced-motion: reduce)').matches?400:2800);});
}
const restView={key:null,open:false,idle:false,touched:Date.now()};
function syncRestView(){
 const shell=app.querySelector('.resting');
 if(!shell){document.body.classList.remove('rest-mode','rest-overdue');restView.key=null;return;}
 document.body.classList.add('rest-mode');
 if(restView.key!==shell.dataset.restKey)Object.assign(restView,{key:shell.dataset.restKey,open:false,idle:false,touched:Date.now()});
 shell.classList.toggle('rest-idle',restView.idle);
 shell.classList.toggle('record-open',restView.open);
 shell.querySelector('#rest-record').hidden=!restView.open;
 for(const el of shell.querySelectorAll('.workout-top,.workout-progress,.rest-controls,.workout-dock'))el.inert=restView.idle;
 shell.querySelector('[data-act="rest-reveal"]').setAttribute('aria-expanded',String(restView.open));
}
function showRestRecord(open){
 Object.assign(restView,{open,idle:false,touched:Date.now()});syncRestView();
 if(open)app.querySelector('#rest-record')?.scrollIntoView({block:'start'});
 else window.scrollTo(0,0);
}
function restActivity(){
 if(!app.querySelector('.resting'))return;
 restView.touched=Date.now();
}
function restIdle(){
 const shell=app.querySelector('.resting');
 if(!shell||restView.idle||session?.state!=='rest'||Date.now()-restView.touched<10000)return;
 if(dialog.open||shell.querySelector('.workout-menu[open]')||shell.querySelector('input:focus,textarea:focus,select:focus')||loadDebounce||pendingSaveError)return;
 Object.assign(restView,{idle:true,open:false});syncRestView();window.scrollTo(0,0);
}
const getNum=(f,k)=>f.get(k)==null||f.get(k)===''?null:Number(f.get(k));
const str=(f,k)=>String(f.get(k)??'').trim();
const libraryNow=()=>({...library,...data.custom});
const findSession=id=>data.sessions.find(s=>s.id===id);
const findRecord=id=>data.records.find(r=>r.id===id);
const currentOpen=()=>data.sessions.filter(isOpen).sort((a,b)=>b.startedAt-a.startedAt)[0];
const localName=()=>data.profile.name||'Mateus';
function say(message){
 const target=dialog.open?dialog.querySelector('.dialog-notice'):notice;
 target.textContent=message;clearTimeout(timer);timer=setTimeout(()=>{target.textContent='';},4500);
}
function modal(title,body){
 document.getElementById('dialog-title').textContent=title;modalBody.innerHTML='<output class="dialog-notice" role="status"></output>'+body;
 if(!dialog.open)dialog.showModal();dialog.scrollTop=0;
}
function closeModal(){if(dialog.open)dialog.close();}
function download(name,body,type){
 const a=document.createElement('a'),url=URL.createObjectURL(body instanceof Blob?body:new Blob([body],{type}));
 a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);
}
async function refresh(){data=await loadData();}
async function commit(next,exclusive=false){
 const conflict=await writeSession(next,exclusive);
 if(conflict){
  await refresh();render();
  throw Error('Já existe uma sessão em andamento. Retome-a antes de iniciar outra.');
 }
 const ix=data.sessions.findIndex(s=>s.id===next.id);
 if(ix<0)data.sessions.push(next);else data.sessions[ix]=next;
 if(session?.id===next.id)session=next;
 return next;
}
function go(page) {
 if(state.page==='progress'&&page!=='progress')state.progress.demo=false;
 state.page=page;closeModal();render();window.scrollTo(0,0);
}
function render(){
 if(!data)return;
 document.documentElement.dataset.theme=data.prefs.theme==='light'?'light':'dark';
 if(data.prefs.theme==='default' && state.page!=='execute')document.documentElement.dataset.theme='light';
 document.querySelector('meta[name="theme-color"]')?.setAttribute('content',document.documentElement.dataset.theme==='light'?'#f0f2f3':'#0d0f10');
 const open=currentOpen(), view=state.page;
 document.body.classList.toggle('executing',view==='execute');
 document.body.classList.toggle('session-paused',view==='execute'&&session?.state==='paused');
 const content=({
  home:()=>home(data,state),plans:()=>plansScreen(data,state,libraryNow()),execute:()=>session?execute(session,data):empty('Nenhuma sessão selecionada.'),
  history:()=>historyScreen(data,state),progress:()=>progressScreen(data,state,libraryNow()),profile:()=>profileScreen(data,installPrompt),
  reviews:()=>reviewsScreen(data),photos:()=>photosScreen(data,state),running:()=>runningScreen(data),
  detail:()=>findSession(state.detail)?detailSession(findSession(state.detail)):empty('Registro indisponível.')
 })[view]();
 const navPage=({reviews:'profile',photos:'profile',detail:'history',running:'plans'})[view]||view;
 const update=registration?.waiting&&!open&&view!=='execute'?btn('Atualização disponível','update','quiet'):'';
 const undo=trash&&view!=='execute'?btn('Desfazer exclusão','restore-delete','quiet'):'';
 app.innerHTML=(update||undo?'<div class="header-actions">'+update+undo+'</div>':'')
  +(open&&!['home','execute'].includes(view)?'<div class="return-banner"><div><span>'+esc(open.name)+'</span></div>'+btn('Continuar','resume','primary',{id:open.id},'play')+'</div>':'')
  +'<main id="main">'+content+'</main>'
  +(view==='execute'?'':'<nav aria-label="Navegação principal">'+Object.entries(pages).map(([id,[label,symbol]])=>'<button data-act="nav" data-to="'+id+'" '+(navPage===id?'aria-current="page"':'')+'>'+icon(symbol)+'<span>'+label+'</span></button>').join('')+'</nav>');
 const apply=app.querySelector('#apply-update');if(apply)apply.hidden=!registration?.waiting;
 syncRestView();updateClock();keepScreen();
}
async function mutate(fn,{scroll=false}={}){
 if(!session)throw Error('Abra uma sessão primeiro.');
 await flushEdit();
 const transient=structuredClone(session);
 fn(transient,Date.now());
 await commit(transient,true);render();
 if(scroll)window.scrollTo(0,0);
}
async function newSession(s){
 await commit(s,true);session=s;go('execute');
}
async function resumeAction(id){
 const found=findSession(id);if(!found)return;
 let s=legacy(found)?resumeLegacy(found):structuredClone(found);
 if(isOpen(s)&&updateTime(s))touchUpdate=true;
 if(legacy(found)||touchUpdate)await commit(s,true);
 touchUpdate=false;session=s;go('execute');
}
const alertPattern=()=>data.prefs.vibrationMode==='short'?[100,50,100]:[300,200,300,200,300,200,300,200,300,200,300,200,300];
function armSound(){
 if(!data?.prefs.sound||!(window.AudioContext||window.webkitAudioContext))return;
 audio ||= new (window.AudioContext||window.webkitAudioContext)();
 audio.resume().catch(()=>{});
}
function signal(){
 if(data.prefs.vibration)navigator.vibrate?.(alertPattern());
 if(data.prefs.sound&&audio?.state==='running'){
  const oscillator=audio.createOscillator(),gain=audio.createGain();
  oscillator.frequency.value=650;gain.gain.setValueAtTime(.12,audio.currentTime);gain.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.35);
  oscillator.connect(gain);gain.connect(audio.destination);oscillator.start();oscillator.stop(audio.currentTime+.36);
 }
}
function updateClock(){
 if(!session||state.page!=='execute')return;
 const now=Date.now(),start=app.querySelector('[data-work-time]'),budget=app.querySelector('[data-budget]'),hint=app.querySelector('[data-budget-hint]');
 const t=(now-session.startedAt)/1000,delta=3300-t;
 if(start)start.textContent=clock(t);
 if(budget)budget.textContent=delta>=0?clock(delta)+' até 55 min':clock(-delta)+' além dos 55 min';
 if(hint){
  hint.hidden=delta>600;
  hint.textContent=delta>=0?clock(delta)+' até 55 min':'55 min atingidos';
 }
 const dial=app.querySelector('[data-dial]');
 const timer=dial&&workoutClock(session,now);
 document.body.classList.toggle('rest-overdue',timer?.kind==='rest'&&!!timer.expired&&session.state!=='paused');
 document.querySelector('meta[name="theme-color"]')?.setAttribute('content',session.state==='paused'?'#142a40':timer?.kind==='rest'&&timer.expired?'#ad2026':document.documentElement.dataset.theme==='light'?'#f0f2f3':'#0d0f10');
 if(!timer)return;
 const display=timer.kind==='elapsed'?clock(timer.seconds):signed(timer.seconds);
 const digits=dial.querySelector('[data-clock]');
 if(digits.textContent!==display)digits.textContent=display;
 dial.querySelector('[data-clock-label]').textContent=session.state==='paused'?(timer.kind==='elapsed'?'Tempo da série':timer.kind==='rest'?'Descanso':'Tempo restante'):timer.label;
 dial.classList.toggle('expired',!!timer.expired);
 if(timer.remaining!==null)dial.querySelector('.ring-fill')?.setAttribute('stroke-dashoffset',String(100*(1-timer.remaining)));
 if(timer.kind==='rest'){
  const r=restInfo(session,now);
  const info=app.querySelector('[data-rest-info]');if(info)info.textContent=restLabel(r);
  const skip=app.querySelector('[data-act="rest-skip"]');if(skip)skip.hidden=r.left<=0;
 }
}
async function tick(){
 if(!session||busy)return;
 restIdle();
 updateClock();
 const now=Date.now(),alarm=session.state==='rest'&&!session.alerted&&!session.restSkipped&&restInfo(session,now).left<=0;
 const timed=session.state==='active'&&session.timerEnd&&now>=session.timerEnd;
 if(!alarm&&!timed)return;
 busy=true;
 try{
  await flushEdit();
  const next=structuredClone(session);
  if(alarm)next.alerted=true;
  if(timed)updateTime(next,now);
  await commit(next,true);
  if(timed&&state.page==='execute')render();else updateClock();
  if(!document.hidden)signal();
 }catch(error){say(error.message||'O cronômetro não pôde salvar a transição.');}
 finally{busy=false;}
}
async function keepScreen(){
 const active=data?.prefs.wakeLock&&!document.hidden&&session&&['active','rest','transition','due'].includes(session.state);
 if(!active&&wake){const current=wake;wake=null;await current.release().catch(()=>{});}
 if(active&&!wake&&!wakePending&&navigator.wakeLock){
  wakePending=true;
  try{const handle=await navigator.wakeLock.request('screen');wake=handle;handle.addEventListener('release',()=>{if(wake===handle)wake=null;});}
  catch{ /* Sistema ou navegador pode recusar. */ }
  finally{wakePending=false;}
 }
}
function resultValues(form){
 const f=new FormData(form),x={};
 for(const key of ['load','reps','left','right','rir','duration'])if(f.has(key))x[key]=getNum(f,key);
 for(const key of ['kind','convention','technique','note'])if(f.has(key))x[key]=str(f,key);
 if(f.has('discomfort'))x.discomfort=str(f,'discomfort')===''?null:f.get('discomfort')==='yes';
 return x;
}
function queueInline(form){
 const row=Number(form.dataset.index),out=form.querySelector('.save-state');
 if(!form.checkValidity()){out.textContent='Confira os campos antes de continuar.';return;}
 const values=resultValues(form),id=session.id;out.textContent='Salvando…';
 if(loadDebounce)clearTimeout(loadDebounce.timer);
 const save=()=>{
  loadDebounce=null;
  queuedEdit=queuedEdit.catch(()=>{}).then(async()=>{
   const source=findSession(id);
   if(!source?.results[row])return;
   const copy=structuredClone(source);editResult(copy.results[row],values);await commit(copy);
   const badge=form.closest('.quick-result')?.querySelector('.set-badge');
   if(badge)badge.textContent={effective:'Efetiva',warmup:'Aquecimento',extra:'Extra',suspended:'Suspensa'}[copy.results[row].kind]||'Série';
   if(out.isConnected)out.textContent='Salvo neste dispositivo.';
   pendingSaveError=null;
  }).catch(error=>{
   pendingSaveError=error;
   if(out.isConnected){
    out.textContent='Falha ao salvar. Confira o armazenamento e edite o campo para tentar novamente. ';
    out.insertAdjacentHTML('beforeend',btn('Descartar edição','discard-edit','quiet'));
   }
   say(error.message);
  });
 };
 loadDebounce={timer:setTimeout(save,180),save};
}
async function flushEdit(){
 if(loadDebounce){clearTimeout(loadDebounce.timer);loadDebounce.save();}
 await queuedEdit;
 if(pendingSaveError)throw pendingSaveError;
}
function updateChest(form){
 const alert=form.querySelector('[data-chest-alert]');
 if(alert)alert.hidden=!(form.elements.painRegion.value==='chest'&&(form.elements.effort.checked||['strength','bike','run','bjj','mobility','recreation'].includes(form.elements.painActivity.value)));
}
async function compress(file,limit=1200){
 if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>20e6)throw Error('Escolha uma imagem JPG, PNG ou WebP de até 20 MB.');
 const url=URL.createObjectURL(file);
 try {
  const img=new Image();img.src=url;await img.decode();
  const ratio=Math.min(1,limit/Math.max(img.width,img.height));
  const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.width*ratio));canvas.height=Math.max(1,Math.round(img.height*ratio));
  const ctx=canvas.getContext('2d');ctx.fillStyle='#171717';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
  return canvas.toDataURL('image/jpeg',.82);
 }finally{URL.revokeObjectURL(url);}
}
function recordDialog(kind,extra={}){
 modal(activityNames[kind]||'Atividade',recordForm(kind,extra));
 updateChest(modalBody.querySelector('form'));
}
function detailsRecord(r){
 const labels={weight:'Peso (kg)',...measurements,duration:'Duração (min)',distance:'Distância (km)',effort:'Esforço percebido',rolls:'Rolas',fightTime:'Luta (min)',techniques:'Técnicas',difficulties:'Dificuldades',discomfort:'Desconforto',sleep:'Sono (h)',quality:'Qualidade do sono',energy:'Disposição',fatigue:'Fadiga',stress:'Estresse',water:'Água (L)',creatine:'Creatina (g)',painIntensity:'Intensidade',note:'Observações'};
 const fields={...r,painRegion:regions[r.painRegion],painActivity:activityNames[r.painActivity],trip:bikeTrips[r.trip],leg:bikeLegs[r.leg]};
 const rows=Object.entries({...labels,painRegion:'Região',painActivity:'Atividade associada',trip:'Tipo de pedal',leg:'Trecho'}).filter(([key])=>fields[key]!=null&&fields[key]!==''&&typeof fields[key]!=='boolean');
 const speed=r.kind==='bike'&&r.duration>0&&r.distance>0?'<p>Velocidade média: '+number(r.distance*60/r.duration)+' km/h.</p>':'';
 modal(activityNames[r.kind]||'Revisão','<p>'+dateText(r.day)+' · '+statusNames[r.status]+'</p><dl>'+rows.map(([k,l])=>'<div><dt>'+esc(l)+'</dt><dd>'+esc(typeof fields[k]==='number'?number(fields[k],2):fields[k])+'</dd></div>').join('')+'</dl>'+speed
  +(r.painRegion==='chest'&&r.effort?'<p class="alert">'+urgentText+'</p>':'')
  +'<div class="actions">'+(r.kind==='review'?'':btn('Corrigir registro','record-edit','secondary',{id:r.id}))+btn('Exportar registro','record-export','secondary',{id:r.id})+btn('Excluir','delete','danger',{store:'records',id:r.id})+'</div>');
}
function collectPlan(form){
 if(!form.reportValidity())throw Error('Confira os campos da ficha.');
 const f=new FormData(form),base=data.plans[form.dataset.id],p=structuredClone(base);
 p.name=str(f,'name');p.focus=str(f,'focus');p.note=str(f,'note');
 p.rows=[...form.querySelectorAll('[data-plan-row]')].map(el=>{
  const v=Object.fromEntries([...el.querySelectorAll('[name]')].map(n=>[n.name,n.value]));
  const old=base.rows.find(r=>r.id===v.exercise);
  const rest=old&&Array.isArray(old.rest)&&restForCurrent(old.rest)===Number(v.rest)?old.rest:Number(v.rest);
  return {id:v.exercise,sets:Number(v.sets),min:Number(v.min),max:Number(v.max),rest,seconds:Number(v.seconds)||undefined,note:v.note,alternatives:old?.alternatives||[]};
 });
 if(!p.name||!p.focus||!validPlan(p,libraryNow()))throw Error('Confira os exercícios, séries e faixas de repetições.');
 return p;
}
const restForCurrent=range=>range[0]===120?data.prefs.rangeLong:data.prefs.rangeShort;
function csv(kind){
 const cell=x=>{let s=String(x??'');if(typeof x==='string'&&/^[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
 const rows=kind==='sessions'?[['Data','Sessão','Exercício','Série','Tipo','Carga (kg)','Convenção','Repetições','Direita','Esquerda','RIR','Duração (s)','Observações'],...data.sessions.flatMap(s=>s.results.map(r=>[sessionDay(s),s.name,r.name,r.set,r.kind,r.load,conventions[r.convention],r.reps,r.right,r.left,r.rir,r.duration??r.durationSeconds,r.note]))]:
 [['Data','Peso (kg)',...Object.values(measurements),'Observações'],...data.records.filter(r=>r.kind==='measurement').map(r=>[r.day,r.weight,...Object.keys(measurements).map(k=>r[k]),r.note])];
 download('meu-treino-'+kind+'.csv','\ufeff'+rows.map(r=>r.map(cell).join(';')).join('\r\n'),'text/csv;charset=utf-8');
}

const actions={
 nav:el=>go(el.dataset.to),day:el=>{state.day=el.dataset.day;render();},close:closeModal,
 plan:el=>{state.plan=el.dataset.id;go('plans');},'plan-list':()=>{state.plan=null;render();},
 prepare:el=>{if(currentOpen())return say('Retome a sessão em andamento antes de iniciar outra.');temporaryPlan=null;const p=data.plans[el.dataset.id];modal('Preparar treino '+p.id,prepareForm(p,{...data,library:libraryNow()}));},
 'plan-edit':el=>modal('Editar treino '+el.dataset.id,planForm(data.plans[el.dataset.id],libraryNow(),data.prefs)),
 'temporary-plan':el=>{if(currentOpen())throw Error('Já existe uma sessão em andamento.');temporaryPlan=collectPlan(el.form);modal('Preparar sessão personalizada',prepareForm(temporaryPlan,{...data,library:libraryNow()}));},
 library:()=>modal('Biblioteca de exercícios',libraryForm(libraryNow(),data.prefs)),
 'add-plan-row':el=>{const ids=Object.fromEntries(Object.values(libraryNow()).map(e=>[e.id,e.name]));el.form.querySelector('[data-plan-rows]').insertAdjacentHTML('beforeend',exerciseRow({id:Object.keys(ids)[0],sets:2,min:8,max:12,rest:90},ids,data.prefs));},
 'move-row':el=>{const row=el.closest('fieldset'),neighbor=Number(el.dataset.delta)<0?row.previousElementSibling:row.nextElementSibling;if(!neighbor)return;if(Number(el.dataset.delta)<0)neighbor.before(row);else neighbor.after(row);},
 'remove-row':el=>el.closest('fieldset').remove(),
 'history-plan':el=>{state.history={kind:'strength',plan:el.dataset.id};go('history');},
 'history-reset':()=>{state.history={};render();},
 'history-day':el=>{state.history.day=state.history.day===el.dataset.day?'':el.dataset.day;state.history.calendar=true;render();},
 month:el=>{const d=new Date((state.history.month||dayKey().slice(0,7))+'-01T12:00');d.setMonth(d.getMonth()+Number(el.dataset.delta));state.history.month=dayKey(d).slice(0,7);state.history.day='';state.history.calendar=true;render();},
 'progress-mode':el=>{state.progress.mode=el.dataset.mode;if(state.page!=='progress')go('progress');else render();},
 'progress-period':el=>{state.progress.period=el.dataset.period;render();},
 'progress-metric':el=>{state.progress.metric=el.dataset.metric;render();app.querySelector('[data-act="progress-metric"][aria-pressed="true"]')?.focus();},
 'activity-day':el=>{state.progress.activityDay=el.dataset.day;render();app.querySelector('.activity-grid [aria-pressed="true"]')?.focus();},
 'activity-month':el=>{
  const current=el.dataset.month;
  const d=new Date(current+'-01T12:00');d.setMonth(d.getMonth()+Number(el.dataset.delta));
  state.progress.activityMonth=dayKey(d).slice(0,7);state.progress.activityDay='';render();
  app.querySelector('[data-act="activity-month"][data-delta="'+el.dataset.delta+'"]')?.focus();
 },
 'progress-demo':()=>{
  state.progress.demo=!state.progress.demo;state.progress.activityMonth='';state.progress.activityDay='';
  render();app.querySelector('[data-act="progress-demo"]')?.focus();
 },
 'session-detail':el=>{state.detail=el.dataset.id;go('detail');},
 'session-export':el=>{ const s=findSession(el.dataset.id);download('meu-treino-sessao-'+sessionDay(s)+'.json',JSON.stringify(s,null,2),'application/json');},
 'record-export':el=>{const r=findRecord(el.dataset.id);download('meu-treino-atividade-'+r.day+'.json',JSON.stringify(r,null,2),'application/json');},
 resume:el=>resumeAction(el.dataset.id),
 'start-step':()=>{if(!askPreviousLoad())return beginStep();},
 'load-return':()=>{closeModal();loadGate=null;if(app.querySelector('.resting'))showRestRecord(true);app.querySelector('.quick-result input[name="load"]')?.focus();},
 'load-skip':()=>{checkLoadGate();loadGate.confirmed=true;modal('Iniciar sem registrar?','<p>A carga desta série ficará em branco e não será usada nas comparações de carga.</p><div class="gate-actions">'+btn('Registrar carga','load-return','primary')+btn('Confirmar e iniciar sem carga','load-skip-confirm','secondary')+'</div>');},
 'load-skip-confirm':async()=>{checkLoadGate();if(!loadGate.confirmed)return;closeModal();loadGate=null;await beginStep();},
 'complete-step':()=>mutate((s,now)=>{
  if(s.kind==='run'&&s.state==='active') {
   if(updateTime(s,now))return;
   completeStep(s,now);if(currentStep(s))startStep(s,now);return;
  }
  updateTime(s,now);if(!completeStep(s,now))throw Error('Confirme a conclusão de ambos os lados.');
 },{scroll:true}),
 side:el=>mutate(s=>{s.draft[el.dataset.side+'Done']=!s.draft[el.dataset.side+'Done'];}),
 pause:()=>mutate(pauseSession),continue:()=>mutate(resumeSession),undo:()=>mutate((s,now)=>{if(!undoSet(s,now))throw Error('Desfaça a conclusão antes de iniciar a próxima série.');}),
 'rest-reveal':()=>showRestRecord(true),
 'rest-focus':()=>showRestRecord(false),
 'rest-adjust':el=>mutate(s=>{if(s.state==='rest'){s.restSkipped=false;s.restPlanned=Math.min(900,Math.max(0,s.restPlanned+Number(el.dataset.delta)));if(restInfo(s).left>0)s.alerted=false;}}),
 'rest-skip':()=>mutate(s=>{if(s.state==='rest')s.restSkipped=true;}),
 'session-edit':()=>modal('Editar sessão',sessionEditForm(session,libraryNow())),
 extra:()=>mutate(s=>{const st=currentStep(s);if(!st||!['strength','legacy'].includes(s.kind))throw Error('Adicione etapas pelo editor.');s.steps.splice(s.index+1,0,{...st,uid:crypto.randomUUID(),set:1+Math.max(...s.steps.filter(t=>t.exercise.id===st.exercise.id).map(t=>t.set)),kind:'extra',between:false});}),
 suspend:()=>mutate((s,now)=>{if(!completeStep(s,now,true))throw Error('Retome a sessão para suspender a etapa.');}),
 'skip-exercise':()=>{
  if(!confirm('Suspender todas as séries restantes deste exercício nesta sessão?'))return;
  return mutate((s,now)=>{
   const id=currentStep(s).exercise.id;
   const remaining=s.steps.slice(s.index),skipped=remaining.filter(st=>st.exercise.id===id);
   s.steps.splice(s.index,remaining.length,...skipped,...remaining.filter(st=>st.exercise.id!==id));
   for(let i=0;i<skipped.length;i++)if(!completeStep(s,now,true))throw Error('Retome a sessão antes de suspender o exercício.');
  });
 },
 end:()=>{if(confirm('Encerrar e guardar o que já foi realizado?'))return mutate(endSession,{scroll:true});},
 workload:el=>{const f=el.form;if(!f.reportValidity())return;return mutate(s=>{s.workLoads[el.dataset.id]=getNum(new FormData(f),'load');});},
 'step-input':el=>{const input=el.form.elements[el.dataset.name];input.value=String(Math.round(Math.min(+input.max,Math.max(+input.min,(Number(input.value)||0)+Number(el.dataset.by)))*100)/100);input.dispatchEvent(new Event('input',{bubbles:true}));},
 'discard-edit':()=>{if(confirm('Descartar os valores ainda não gravados?')){pendingSaveError=null;render();}},
 'copy-series':el=>{for(const k of ['reps','right','left','load','convention'])if(el.form.elements[k]&&el.dataset[k]!==undefined)el.form.elements[k].value=el.dataset[k];queueInline(el.form);},
 'edit-result':el=>{const s=findSession(el.dataset.id),index=Number(el.dataset.index),r=s.results[index];modal('Editar '+r.name,'<form data-form="edit-result" data-id="'+esc(s.id)+'" data-index="'+index+'">'+resultInputs(r,s.steps[index],data,{historical:true})+submit('Salvar correção')+'</form>');},
 'new-record':el=>modal('Registrar atividade','<div class="actions">'+Object.entries(activityTypes).map(([kind,label])=>btn(kind==='run'?'Corrida já realizada':label,'record','secondary',{kind,day:el.dataset.day||dayKey()})).join('')+'</div>'),
 record:el=>recordDialog(el.dataset.kind,{day:el.dataset.day}),
 'record-detail':el=>detailsRecord(findRecord(el.dataset.id)),
 'record-edit':el=>{const r=findRecord(el.dataset.id);recordDialog(r.kind,r);},
 'day-activity':el=>{const {kind,day,id}=el.dataset,r=findRecord(id);modal(activityNames[kind],'<div class="actions">'+(kind==='mobility'?btn('Executar mobilidade','mobility','primary'):'')
   +(kind==='run'?btn('Programa de corrida','running','primary'):'')+(r?btn('Ver registro','record-detail','secondary',{id}):'')+'</div>'+recordForm(kind,r||{day}));},
 mobility:()=>modal('Mobilidade e flexibilidade','<p>12–15 minutos planejados. Confirme manualmente cada lado ou etapa.</p><ol>'+mobilitySteps(libraryNow(),data.prefs).filter((s,i,a)=>a.findIndex(x=>x.exercise.id===s.exercise.id)===i).map(s=>'<li>'+esc(s.exercise.name)+' · 2 × '+(s.seconds?s.seconds+' s'+(s.side?' por lado':''):s.min+' reps')+'</li>').join('')+'</ol>'+btn('Criar sessão de mobilidade','start-mobility','primary',{},'play')),
 'start-mobility':()=>newSession(createSession('mobility','Mobilidade e flexibilidade',mobilitySteps(libraryNow(),data.prefs))),
 running:()=>go('running'),
 'start-run':()=>{if(!data.prefs.runUnlocked)throw Error('Corrida ainda desabilitada.');return newSession(createSession('run','Corrida · etapa '+data.prefs.runStage,runSteps(data.prefs.runStage,data.prefs,data.prefs.longRun),{stage:data.prefs.runStage}));},
 'run-details':el=>{const s=findSession(el.dataset.id),x=s.activity||{};modal('Detalhes da corrida','<form data-form="run-details" data-id="'+esc(s.id)+'">'+num('Distância (km)','distance',x.distance,1000,.01)+num('Esforço (1–10)','effort',x.effort,10,1,1)+area('Desconfortos','discomfort',x.discomfort)+area('Observações','note',s.note)+submit('Salvar detalhes')+'</form>');},
 reviews:()=>go('reviews'),
 review:el=>modal('Registrar revisão','<form data-form="review" data-key="'+esc(el.dataset.key)+'">'+field('Data','day',dayKey(),'type="date" required')+area('Observações','note')+submit('Concluir revisão')+'</form>'+btn('Gerar relatório','report','secondary',{to:el.dataset.day})),
 photos:()=>go('photos'),
 'photo-download':el=>{const p=data.photos.find(r=>r.id===el.dataset.id),a=document.createElement('a');a.href=p.image;a.download='meu-treino-'+p.day+'-'+p.angle+'.jpg';a.click();},
 'remove-avatar':async()=>{const p={...data.profile};delete p.avatar;await put('local',p,'profile');data.profile=p;render();},
 delete:async el=>{
  const {store,id}=el.dataset,source=data[store]?.find(r=>r.id===id);
  if(!source||!confirm('Excluir este registro? Você pode desfazer nesta tela.'))return;
  await remove(store,id);trash={store,source};if(session?.id===id)session=null;
  await refresh();go(store==='photos'?'photos':'history');say('Registro excluído.');
 },
 'restore-delete':async()=>{if(!trash)return;const {store,source}=trash;if(store==='sessions')await commit(source,true);else await put(store,source);trash=null;await refresh();render();say('Registro restaurado.');},
 report:el=>{const to=el.dataset.to||dayKey(),from=data.profile.cycleStart&&data.profile.cycleStart<=to?data.profile.cycleStart:plusDays(to,-29);
  modal('Relatório de avaliação','<form data-form="report"><div class="field-grid">'+field('De','from',from,'type="date" required')+field('Até','to',to,'type="date" required')+'</div>'+submit('Gerar relatório')+'</form><div id="report-output"></div>');},
 'report-copy':async()=>{const output=document.querySelector('#report-text');try{await navigator.clipboard.writeText(output.value);say('Relatório copiado.');}catch{output.select();say('Texto selecionado para copiar.');}},
 'report-download':()=>download('meu-treino-avaliacao-'+dayKey()+'.md',document.querySelector('#report-text').value,'text/markdown;charset=utf-8'),
 csv:el=>csv(el.dataset.kind),
 'test-alert':el=>{
  const f=el.form;const original=data.prefs;data.prefs={...original,sound:f.elements.sound.checked,vibration:f.elements.vibration.checked,vibrationMode:f.elements.vibrationMode.value};
  armSound();signal();data.prefs=original;say('Teste enviado ao dispositivo.');
 },
 persistent:async()=>{const approved=await navigator.storage?.persist?.();say(approved?'O navegador concedeu armazenamento persistente.':'Armazenamento persistente indisponível ou não concedido.');},
 install:async()=>{if(!installPrompt)return;await installPrompt.prompt();installPrompt=null;render();},
 update:()=>{
  if(currentOpen())throw Error('Conclua a sessão em andamento antes de atualizar.');
  if(!registration?.waiting)throw Error('Nenhuma atualização aguardando.');
  registration.waiting.postMessage('SKIP_WAITING');
 },
 chart:el=>{
  const wrap=el.closest('.chart-wrap');
  wrap.querySelector('[aria-pressed="true"]')?.setAttribute('aria-pressed','false');
  el.setAttribute('aria-pressed','true');wrap.querySelector('.chart-value').textContent=el.dataset.value;
 }
};
const forms={
 async 'load-before-start'(form,f){
  checkLoadGate();const load=getNum(f,'load');if(load===null)throw Error('Informe a carga ou escolha continuar sem carga.');
  const index=loadGate.index;
  await mutate((s,now)=>{editResult(s.results[index],{load});startStep(s,now);},{scroll:true});
  loadGate=null;closeModal();
 },
 async prepare(form,f){
  const plan=structuredClone(temporaryPlan||data.plans[form.dataset.id]);
  for(const [i,row] of plan.rows.entries()){
   const alt=str(f,'alt'+i);
   if(row.alternatives?.includes(alt))row.id=alt;
  }
  const options={phase:data.profile.phase,warm:f.has('warm'),third:f.has('third'),superset:f.has('superset')};
  await newSession(createSession('strength','Treino '+plan.id+' · '+plan.name,workoutSteps(plan,libraryNow(),data.prefs,options),{id:plan.id,plan,options}));
  temporaryPlan=null;
 },
 async 'plan-edit'(form){
  const plan=collectPlan(form);
  if(!confirm('Salvar esta versão na ficha permanente?'))return;
  const previous=data.plans[plan.id];plan.revision=previous.revision+1;
  const plans={...data.plans,[plan.id]:plan};
  await savePlan(plans,plan,previous);data.plans=plans;closeModal();render();say('Nova versão da ficha salva.');
 },
 async 'exercise-library'(form,f){
  const name=str(f,'name'),muscle=str(f,'muscle');
  if(!name||!muscle)throw Error('Informe o exercício e o grupo muscular.');
  if(Object.values(libraryNow()).some(e=>e.name.toLocaleLowerCase('pt-BR')===name.toLocaleLowerCase('pt-BR')))throw Error('Já existe um exercício com esse nome.');
  const id=crypto.randomUUID(),exercise={...makeExercise(id,name,muscle,str(f,'convention'),str(f,'cue')),unilateral:f.has('unilateral')};
  const custom={...data.custom,[id]:exercise};await put('local',custom,'library');data.custom=custom;actions.library();say('Exercício salvo.');
 },
 async 'session-edit'(form,f){
  await mutate((s,now)=>{
   const start=Number(form.dataset.start),before=s.steps.slice(0,start),lib=libraryNow();
   const rows=[...form.querySelectorAll('[data-session-row]')].map(el=>{
    const old=s.steps.find(st=>st.uid===el.dataset.uid);
    const v=Object.fromEntries([...el.querySelectorAll('[name]')].map(n=>[n.name,n.value]));
    const min=v.min===''?undefined:Number(v.min),max=v.max===''?undefined:Number(v.max);
    if(min!=null&&max!=null&&max<min)throw Error('A repetição máxima deve ser maior ou igual à mínima.');
    const changed=v.exercise&&v.exercise!==old.exercise.id;
    return {...old,exercise:changed?structuredClone(lib[v.exercise]):old.exercise,rest:Number(v.rest),min,max,
      ...(changed?{side:undefined,between:false,pair:undefined}: {})};
   });
   const count=getNum(f,'addCount'),e=lib[str(f,'addExercise')];
   const kind=f.get('addType')==='warmup'?'warmup':'extra';
   if(count&&e)for(let i=0;i<count;i++)rows.push({uid:crypto.randomUUID(),exercise:e,kind,set:1+Math.max(0,...[...before,...rows].filter(t=>t.exercise.id===e.id).map(t=>t.set)),rest:getNum(f,'addRest')||0});
   if(!before.length&&!rows.length)throw Error('A sessão precisa de pelo menos uma etapa.');
   s.steps=[...before,...rows];
   for(let i=start;i<s.steps.length;i++){const st=s.steps[i];if(st.between&&s.steps[i+1]?.pair!==st.pair)st.between=false;}
   if(!currentStep(s))endSession(s,now);
  });
  closeModal();
 },
 async 'edit-result'(form){
  const s=structuredClone(findSession(form.dataset.id)),index=Number(form.dataset.index);
  const values=resultValues(form);
  editResult(s.results[index],values);
  if(legacy(s)&&'duration'in values)s.results[index].durationSeconds=values.duration;
  await commit(s);closeModal();render();say('Registro corrigido.');
 },
 async 'session-note'(form,f){
  const s=structuredClone(findSession(form.dataset.id));s.note=str(f,'note');
  await commit(s);say('Observações salvas.');
 },
 async profile(form,f){
  const name=str(f,'name');if(!name)throw Error('Informe um nome.');
  const p={...data.profile,name,age:getNum(f,'age'),height:getNum(f,'height'),goals:str(f,'goals'),estimatedLow:getNum(f,'estimatedLow'),estimatedHigh:getNum(f,'estimatedHigh')};
  if(p.estimatedLow!=null&&p.estimatedHigh!=null&&p.estimatedHigh<p.estimatedLow)throw Error('Confira a faixa de peso estimada.');
  if(f.get('avatar')?.size)p.avatar=await compress(f.get('avatar'),384);
  await put('local',p,'profile');data.profile=p;render();say('Perfil salvo.');
 },
 async onboarding(form,f){
  const name=str(f,'name');if(!name)throw Error('Informe um nome.');
  const profile={...data.profile,name,configured:true};
  await put('local',profile,'profile');data.profile=profile;closeModal();render();
 },
 async cycle(form,f){
  const cycleStart=str(f,'cycleStart'),phase=str(f,'phase');
  if(cycleStart&&!validDay(cycleStart))throw Error('Data inválida.');
  if(!Object.hasOwn(phases,phase))throw Error('Fase inválida.');
  const p={...data.profile,cycleStart,phase};await put('local',p,'profile');data.profile=p;render();say('Ciclo salvo.');
 },
 async prefs(form,f){
  const p={...data.prefs};
  for(const k of ['theme','reference','defaultConvention','vibrationMode','units','start','deadline'])if(f.get(k))p[k]=str(f,k);
  for(const k of ['stepKg','rangeLong','rangeShort'])p[k]=getNum(f,k)??p[k];
  p.warmPercents=p.warmPercents.map((x,i)=>getNum(f,'warm'+i)??x);
  for(const k of ['sound','vibration','wakeLock'])p[k]=f.has(k);
  await put('settings',p,'preferences');data.prefs=p;armSound();render();say('Preferências salvas.');
 },
 async cardio(form,f){
  const p={...data.prefs,pedalUnlocked:f.has('pedalUnlocked'),runUnlocked:f.has('runUnlocked'),saturday:str(f,'saturday'),walkIn:getNum(f,'walkIn')??0,walkOut:getNum(f,'walkOut')??0};
  await put('settings',p,'preferences');data.prefs=p;render();say('Preferências de cardio salvas.');
 },
 async 'run-stage'(form,f){
  const stage=Number(f.get('stage'));if(stage<1||stage>8||!Number.isInteger(stage))throw Error('Etapa inválida.');
  const p={...data.prefs,runStage:stage,longRun:stage===8&&f.has('longRun')};await put('settings',p,'preferences');data.prefs=p;render();say('Etapa confirmada.');
 },
 async 'run-details'(form,f){
  const s=structuredClone(findSession(form.dataset.id));
  s.activity={distance:getNum(f,'distance'),effort:getNum(f,'effort'),discomfort:str(f,'discomfort')};
  s.note=str(f,'note');await commit(s);closeModal();render();say('Corrida registrada.');
 },
 async record(form,f){
  const {kind,id}=form.dataset,existing=id&&findRecord(id),day=str(f,'day'),status=str(f,'status')||'done';
  if(!validDay(day)||!Object.hasOwn(activityNames,kind)||!Object.hasOwn(statusNames,status))throw Error('Confira a atividade e a data.');
  const r={id:id||crypto.randomUUID(),day,kind,status,createdAt:existing?.createdAt||Date.now(),note:str(f,'note')};
  const nums=['weight',...Object.keys(measurements),'sleep','quality','energy','fatigue','stress','water','creatine','painIntensity','duration','distance','rolls','fightTime'];
  for(const k of nums)if(f.has(k))r[k]=getNum(f,k);
  for(const k of ['painRegion','painActivity','trip','leg','techniques','difficulties','discomfort'])if(f.has(k))r[k]=str(f,k);
  if(kind==='recovery')r.effort=f.has('effort')||['strength','bike','run','bjj','mobility','recreation'].includes(r.painActivity);
  else if(f.has('effort'))r.effort=getNum(f,'effort');
  if(kind==='measurement'&&[r.weight,...Object.keys(measurements).map(k=>r[k])].every(x=>x==null))throw Error('Informe uma pesagem ou ao menos uma medida.');
  if(status==='suspended'&&!r.note&&!r.discomfort)throw Error('Informe o motivo da suspensão.');
  if(kind==='bike'&&['done','partial'].includes(status)&&data.records.some(x=>x.id!==r.id&&x.kind==='bike'&&x.day===day&&x.trip===r.trip&&['done','partial'].includes(x.status)&&(x.leg===r.leg||x.leg==='full'||r.leg==='full'))){
   throw Error('Já existe um registro desse deslocamento no dia. Corrija o registro anterior ou use outro tipo de deslocamento.');
  }
  await put('records',r);await refresh();render();
  if(r.painRegion==='chest'&&r.effort)detailsRecord(r);else closeModal();
  say('Atividade salva.');
 },
 async review(form,f){
  const day=str(f,'day');if(!validDay(day))throw Error('Data inválida.');
  const reviewKey=form.dataset.key;
  await put('records',{id:reviewKey,kind:'review',status:'done',day,reviewKey,note:str(f,'note'),createdAt:Date.now()});
  await refresh();closeModal();render();say('Revisão registrada.');
 },
 async photo(form,f){
  const day=str(f,'day'),angle=str(f,'angle');
  if(!validDay(day)||!['front','side','back'].includes(angle))throw Error('Data ou posição inválida.');
  const previous=data.photos.find(p=>p.day===day&&p.angle===angle);
  if(previous&&!confirm('Substituir a fotografia desta data e posição?'))return;
  const image=await compress(f.get('photo'));
  await put('photos',{id:previous?.id||crypto.randomUUID(),day,angle,image,note:str(f,'note'),weight:getNum(f,'weight')});
  state.photoB=day;await refresh();render();say('Fotografia salva no dispositivo.');
 },
 'compare-photo'(form,f){state.photoA=str(f,'a');state.photoB=str(f,'b');render();},
 'history-filter'(form,f){
  const from=str(f,'from'),to=str(f,'to');if(from&&to&&to<from)throw Error('Confira o período.');
  state.history={...state.history,kind:str(f,'kind'),from,to,day:''};render();
 },
 'progress-filter'(form,f){
  const from=str(f,'from'),to=str(f,'to');if(from&&to&&to<from)throw Error('Confira o período.');
  state.progress={...state.progress,period:str(f,'period'),from,to};render();
 },
 'progress-exercise'(form,f){
  const exercise=str(f,'exercise'),changed=exercise!==form.dataset.exercise;
  state.progress={...state.progress,exercise,convention:changed?undefined:str(f,'convention'),load:changed?'':str(f,'load')};render();
 },
 'body-chart'(form,f){state.progress={...state.progress,body:str(f,'body'),compareA:str(f,'compareA'),compareB:str(f,'compareB')};render();},
 report(form,f){
  const from=str(f,'from'),to=str(f,'to');
  if(!validDay(from)||!validDay(to)||to<from||dayDiff(to,from)>3699)throw Error('Escolha um período válido de até 10 anos.');
  const out=document.querySelector('#report-output');
  out.innerHTML='<label>Relatório<textarea id="report-text" rows="12" readonly></textarea></label><div class="actions">'+btn('Copiar relatório','report-copy','primary')+btn('Baixar Markdown','report-download','secondary')+'</div>';
  out.querySelector('textarea').value=makeReport(data,{from,to});
 },
 async backup(form,f){
  const exportedAt=Date.now(),include=f.has('includePhotos'),profile=structuredClone(data.profile);
  if(!include)delete profile.avatar;
  const b={format:'meu-treino',schema:2,exportedAt,settings:data.prefs,profile,plans:data.plans,library:data.custom,sessions:data.sessions,records:data.records,photos:include?data.photos:[],versions:data.versions};
  download('meu-treino-backup-'+dayKey()+'.json',JSON.stringify(b,null,2),'application/json');
  await put('local',exportedAt,'lastExport');data.lastExport=exportedAt;render();
 },
 async import(form,f){
  const file=f.get('backup');if(!file?.size||file.size>70e6)throw Error('Selecione um backup JSON de até 70 MB.');
  let b;try{b=JSON.parse(await file.text());}catch{throw Error('O arquivo não contém JSON válido.');}
  backupCandidate=validateBackup(b);
  modal('Conferir backup','<p>Esquema '+b.schema+' · '+(b.sessions?.length||0)+' sessões · '+(b.records?.length||0)+' registros · '+(b.photos?.length||0)+' fotografias.</p><p>IDs já existentes são preservados na mesclagem. Exporte uma cópia antes de substituir os dados.</p><form data-form="restore">'
    +select('Modo','mode',{merge:'Mesclar novos registros',replace:'Substituir os dados locais'},'merge')+submit('Aplicar importação')+'</form>');
 },
 async restore(form,f){
  const replace=f.get('mode')==='replace';
  if(replace&&!confirm('Substituir sessões, registros, fichas, fotos e preferências pelos dados do backup?'))return;
  if(currentOpen())throw Error('Encerre a sessão em andamento antes de importar.');
  await restore(backupCandidate,replace);
  backupCandidate=null;session=null;await refresh();go('profile');say('Backup importado.');
 }
};
let restPointer;
document.addEventListener('pointerdown',event=>{
 restActivity();
 restPointer=event.target.closest('.rest-stage')&&!event.target.closest('.rest-controls')?{x:event.clientX,y:event.clientY}:null;
},{passive:true});
document.addEventListener('pointerup',event=>{
 if(restPointer&&event.clientY-restPointer.y>55&&Math.abs(event.clientX-restPointer.x)<80)showRestRecord(true);
 restPointer=null;
},{passive:true});
for(const type of ['keydown','input','wheel','touchmove'])document.addEventListener(type,restActivity,{passive:true});
document.addEventListener('click',async event=>{
 if(event.target.closest('.resting')&&!event.target.closest('button,input,textarea,select,summary,a,.rest-record,.workout-top')){
  showRestRecord(true);return;
 }
 restActivity();
 const menu=app.querySelector('.workout-menu[open]');
 if(menu&&!menu.contains(event.target))menu.open=false;
 const el=event.target.closest('[data-act]');if(!el)return;
 event.preventDefault();
 if(busy||!actions[el.dataset.act])return;
 busy=true;
 try{armSound();if(el.dataset.act!=='discard-edit')await flushEdit();await actions[el.dataset.act](el);}
 catch(error){say(error.message||'Não foi possível concluir a ação.');}
 finally{busy=false;}
});
document.addEventListener('submit',async event=>{
 const form=event.target.closest('[data-form]');if(!form)return;
 event.preventDefault();
 if(busy||!forms[form.dataset.form])return;
 busy=true;
 try{await flushEdit();await forms[form.dataset.form](form,new FormData(form));}
 catch(error){say(error.message||'Não foi possível salvar.');}
 finally{busy=false;}
});
document.addEventListener('input',event=>{
 const form=event.target.closest('form');
 if(form?.dataset.form==='inline-result')queueInline(form);
 if(form?.dataset.form==='record')updateChest(form);
});
document.addEventListener('change',event=>{
 const select=event.target.closest('form[data-form="progress-exercise"] select[name="exercise"]');
 if(select)select.form.requestSubmit();
});
document.addEventListener('keydown',event=>{
 if(event.key==='Escape'&&!dialog.open){
  const menu=app.querySelector('.workout-menu[open]');
  if(menu){menu.open=false;menu.querySelector('summary').focus();return;}
 }
 const target=event.target.closest('svg [data-act="chart"]');
 if(target&&['Enter',' '].includes(event.key)){event.preventDefault();actions.chart(target);}
});
document.addEventListener('visibilitychange',()=>{keepScreen();if(document.hidden)flushEdit().catch(()=>{});else tick();});
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();installPrompt=event;if(state.page==='profile')render();});
window.addEventListener('appinstalled',()=>{installPrompt=null;if(state.page==='profile')render();});
async function setupWorker(){
 if(!navigator.serviceWorker)return;
 let wasControlled=!!navigator.serviceWorker.controller;
 navigator.serviceWorker.addEventListener('controllerchange',()=>{
  if(!wasControlled){wasControlled=true;return;}
  if(!currentOpen())location.reload();
 });
 try{
  registration=await navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'});
  registration.addEventListener('updatefound',()=>{
   const working=registration.installing;
   working?.addEventListener('statechange',()=>{if(working.state==='installed'&&registration.waiting&&data&&!currentOpen())render();});
  });
  if(registration.waiting&&!currentOpen())render();
 }catch{say('O cache offline não pôde ser preparado.');}
}
try {
 await openDB();await refresh();
 const active=currentOpen();
 if(active)await resumeAction(active.id);else{
  render();await intro();
  if(!data.profile.name&&!sessionStorage.getItem('mt-onboarding')) {
   sessionStorage.setItem('mt-onboarding','1');
   modal('Meu Treino','<p>Como você quer ser chamado?</p><form data-form="onboarding">'+field('Nome','name','Mateus Ciotti','maxlength="80" required')+submit('Salvar e continuar')+'</form>'+btn('Agora não','close','quiet'));
  }
 }
 setInterval(tick,250);
 setupWorker();
}catch(error){app.innerHTML='<main><h1>Não foi possível abrir os dados</h1><p>'+esc(error.message)+'</p><p>Verifique se o navegador permite armazenamento neste endereço e recarregue.</p></main>';}
