import {atDay,dayKey,monday,plusDays,plannedActivities,activityNames,statusNames,schedule,phases,conventions,phaseSets,phaseRir} from './program.js';
import {isOpen,finished,sessionDay,sessionKind,legacy,effective,currentStep,restInfo,summary,priorResult,lastLoadResult,workoutClock} from './session.js';
import {number,dateText,sum,reviewDates} from './analytics.js';
import {esc,btn,icon,num,select,area,clock} from './ui.js';

export const pages={home:['Início','home'],plans:['Treinos','weights'],progress:['Evolução','trend'],history:['Histórico','history'],profile:['Perfil','user']};
export const weekdays=['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'];
const dateLong=d=>atDay(d).toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'});
const cap=s=>s[0].toUpperCase()+s.slice(1);
export const avatar = (p,size='')=>'<span class="avatar '+size+'">'+(p.avatar?'<img alt="" src="'+esc(p.avatar)+'">':esc(p.name?p.name.trim().split(/\s+/).slice(0,2).map(x=>x[0]).join('').toUpperCase():'MC'))+'</span>';
const title=(name,sub='')=>'<div class="page-title"><h1>'+esc(name)+'</h1>'+(sub?'<p>'+esc(sub)+'</p>':'')+'</div>';
const orderDays=d=>Array.from({length:7},(_,i)=>plusDays(monday(d),i));
const movement={strength:'weights',mobility:'activity',bjj:'activity',bike:'bike',run:'activity',recreation:'activity',rest:'moon',measurement:'trend',recovery:'moon'};
const compactRecord = (label,meta,act,data={},symbol='activity')=>'<button class="list-button" type="button" data-act="'+act+'" '+Object.entries(data).map(([k,v])=>'data-'+k+'="'+esc(v)+'"').join(' ')+'><span class="list-icon">'+icon(symbol,20)+'</span><span><strong>'+esc(label)+'</strong><small>'+esc(meta)+'</small></span>'+icon('arrow',18)+'</button>';

export function dayActivities(data,day){
 const done=data.records.filter(r=>r.day===day),sessions=data.sessions.filter(s=>sessionDay(s)===day);
 const kinds=plannedActivities(day,data.prefs,data.profile);
 return kinds.map(kind=>{
   const r=done.find(r=>r.kind===kind);
   const matching=sessions.filter(s=>sessionKind(s)===kind);
   const status=matching.some(finished)?'done':r?.status||(matching.some(s=>!isOpen(s))?'partial':'pending');
   return {kind,status,r};
 });
}
export function home(data,state){
 const today=dayKey(),day=state.day||today,dow=atDay(day).getDay(),code=schedule[dow],plan=data.plans[code],p=data.profile;
 const hour=new Date().getHours(),greeting=hour<12?'Bom dia':hour<18?'Boa tarde':'Boa noite';

 const weeks=orderDays(today),activities=dayActivities(data,day),open=data.sessions.find(isOpen);
 const count=plan?.rows.reduce((n,r)=>n+phaseSets(r,p.phase),0);
 const complete=activities.find(a=>a.kind==='strength')?.status==='done';
 const mainKind=plan?'strength':dow===0?'rest':'mobility';
 const heading=plan?.name||(dow===0?'Dia de descanso':'Mobilidade e flexibilidade');
 const meta=plan?count+' séries · até 55 min':dow===0?'': '12–15 min';
 const label=plan?'Treino '+plan.id:dow===0?'Domingo':'Quinta-feira';
 const action=open?btn('Continuar','resume','primary',{id:open.id},'play'):
  plan?btn('Iniciar treino','prepare','primary',{id:plan.id},'play'):
  dow===0?'':btn('Ver mobilidade','mobility','primary',{},'play');
 const extra=activities.filter(a=>a.kind!==mainKind);
 const completed=data.sessions.filter(s=>weeks.includes(sessionDay(s))&&sessionKind(s)==='strength'&&finished(s)).length;
 const review=reviewDates(p,data.records)[0];
 const mainActivity=activities.find(a=>a.kind===mainKind);
 const recordActivity=a=>compactRecord(activityNames[a.kind],a.kind==='bjj'?'20h–21h40'+(a.status==='pending'?'':' · '+statusNames[a.status]):a.status==='pending'?'':statusNames[a.status],
   'day-activity',{kind:a.kind,day,id:a.r?.id||''},movement[a.kind]);
 return '<div class="dashboard"><div class="welcome"><div><p class="date-label">'+esc(cap(dateLong(today)))+'</p><h1>'+greeting+', '+esc(p.name?.trim().split(/\s+/)[0]||'Mateus')+'!</h1></div><button class="avatar-button" type="button" data-act="nav" data-to="profile" aria-label="Abrir perfil">'+avatar(p)+'</button></div>'
  +'<section class="week-panel" aria-label="Calendário semanal"><div class="days">'+weeks.map(d=>{
    const statuses=dayActivities(data,d);
    const marker=statuses.some(a=>a.status==='done')?'done':statuses.some(a=>a.status==='partial')?'partial':statuses.some(a=>a.kind==='rest')?'rest':'pending';
    const name=dateLong(d)+' · '+statuses.map(a=>activityNames[a.kind]+': '+(a.kind==='rest'?'planejado':statusNames[a.status])).join(', ');
    return '<button type="button" class="day '+(d===day?'selected ':'')+(d===today?'today':'')+'" data-act="day" data-day="'+d+'" aria-pressed="'+(day===d)+'" aria-label="'+esc(name)+'"><span>'+weekdays[atDay(d).getDay()]+'</span><b>'+atDay(d).getDate()+'</b><i class="'+marker+'"></i></button>';
  }).join('')+'</div></section>'
  +'<section class="today-card"><div class="hero-content"><div class="card-kicker"><span>'+esc(open?'Em andamento':label)+'</span>'+(complete&&!open?'<span class="done-marker" aria-label="Concluído">'+icon('check',16)+'</span>':'')+(plan?icon('weights',22):icon(dow===0?'moon':'activity',22))+'</div>'
  +'<h2>'+esc(open?open.name:heading)+'</h2>'+(!open&&meta?'<p>'+esc(meta)+'</p>':'')+(action?'<div class="hero-actions">'+action+(plan?btn('Ver ficha','plan','quiet',{id:plan.id}):'')+'</div>':'')+'</div></section>'
  +(extra.length?'<div class="day-extras list">'+extra.map(recordActivity).join('')+'</div>':'')
  +'<div class="dashboard-tiles"><button type="button" class="dashboard-tile" data-act="progress-mode" data-mode="activity"><span>Treinos na semana</span><strong>'+completed+'<small> / 5</small></strong></button>'
  +'<button type="button" class="dashboard-tile" data-act="reviews"><span>Avaliações</span><strong class="tile-date">'+(review?dateText(review.day).slice(0,5):'Ver agenda')+'</strong></button></div>'
  +'<div class="dashboard-links">'+btn('Registrar atividade','new-record','quiet',{day},'plus')
  +(mainActivity?btn('Editar situação','day-activity','icon-button icon-only',{kind:mainKind,day,id:mainActivity.r?.id||''},'more'):'')+'</div></div>';
}
export function plansScreen(data,state,lib){
 const plan=data.plans[state.plan];
 const bjjClass=dow=>{
  const day=plusDays(monday(dayKey()),dow-1),record=data.records.find(r=>r.kind==='bjj'&&r.day===day);
  return compactRecord('Jiu-jítsu',weekdays[dow]+' · 20h–21h40'+(record?' · '+statusNames[record.status]:''),'day-activity',{kind:'bjj',day,id:record?.id||''},'activity');
 };
 if(!plan)return title('Treinos')
  +'<div class="list">'+Array.from({length:7},(_,i)=>(i+1)%7).map(dow=>{
   const id=schedule[dow],p=data.plans[id];
   return p?'<div class="plan-day"><button class="plan-card" data-act="plan" data-id="'+id+'"><span class="plan-letter">'+id+'</span><span><strong>'+esc(p.name)+'</strong><small>'+weekdays[dow]+' · '+sum(p.rows.map(r=>r.sets))+' séries na ficha-alvo</small></span>'+icon('arrow')+'</button>'
    +(dow===2?bjjClass(2):'')+'</div>'
    :dow===4?'<div class="plan-day">'+compactRecord('Mobilidade e flexibilidade','Qui · em casa pela manhã','mobility',{},'activity')+bjjClass(4)+'</div>':compactRecord('Descanso','Dom · recuperação planejada','day-activity',{kind:'rest',day:plusDays(monday(dayKey()),6)},'moon');
  }).join('')+'</div><div class="actions">'+btn('Biblioteca de exercícios','library','secondary',{},'weights')+btn('Fase e ciclo','nav','secondary',{to:'profile'},'calendar')+'</div>';
 const phase=data.profile.phase,last=data.sessions.filter(s=>s.snapshot?.id===plan.id&&finished(s)).sort((a,b)=>b.startedAt-a.startedAt)[0];
 return btn('Treinos','plan-list','quiet',{},'back')+title('Treino '+plan.id,plan.name)
  +btn('Preparar sessão','prepare','primary',{id:plan.id},'play')
  +(plan.id==='B'?'<div class="plan-complement">'+bjjClass(2)+'</div>':'')
  +'<details class="quiet-disclosure"><summary>Opções da ficha</summary><p>'+esc(phases[phase])+' · RIR '+esc(phaseRir(plan,phase))+'</p><p>'+esc(plan.focus)+'</p>'
  +(last?'<p>Última execução em '+dateText(sessionDay(last))+'</p>'+btn('Ver última execução','session-detail','quiet',{id:last.id}):'')
  +(plan.note?'<p>'+esc(plan.note)+'</p>':'')+'<div class="actions">'+btn('Editar ficha','plan-edit','secondary',{id:plan.id},'settings')+btn('Histórico da ficha','history-plan','quiet',{id:plan.id},'history')+'</div></details>'
  +'<details class="quiet-disclosure"><summary>Aquecimento</summary><ol class="rows">'+plan.warmup.map(w=>'<li>'+esc(w.name)+' <small>'+(w.progressive?'2–3 séries progressivas':w.seconds?w.seconds+' s'+(w.unilateral?' por lado':''):w.sets+' × '+w.min)+'</small></li>').join('')+'</ol></details>'
  +'<section><div class="section-head"><h2>Exercícios</h2></div><ol class="rows exercise-rows">'+plan.rows.map(r=>{
   const e=lib[r.id];return '<li><strong>'+esc(e.name)+'</strong><small>'+phaseSets(r,phase)+' × '+(r.seconds?r.seconds+' s':r.min+'–'+r.max+' reps')+(e.unilateral?' por lado':'')+' · '+(Array.isArray(r.rest)?r.rest.join('–'):r.rest)+' s</small>'+(r.alternatives?.length?'<small>Alternativa: '+r.alternatives.map(id=>esc(lib[id].name)).join(' ou ')+'</small>':'')+(e.cue||r.note?'<small>'+esc(r.note||e.cue)+'</small>':'')+'</li>';
  }).join('')+'</ol></section>'+(plan.pair?'<p class="panel">Rosca martelo e tríceps na corda podem ser feitos em supersérie após a readaptação. Descanso de 90 s após o par, quando houver próxima etapa.</p>':'');
}

export function resultText(r){
 const reps=r.right!=null||r.left!=null?'D '+(r.right??'—')+' / E '+(r.left??'—'):r.reps!=null?r.reps+' reps':'';
 const time=r.duration??r.durationSeconds;
 return [r.load!=null?number(r.load)+' kg'+(r.convention?' · '+conventions[r.convention]:''):null,reps,time!=null?clock(time):null,r.rir!=null?'RIR '+r.rir:null].filter(Boolean).join(' · ')||'Valores ainda não informados';
}
const resultKinds={effective:'Efetiva',warmup:'Aquecimento',extra:'Extra',suspended:'Suspensa',mobility:'Mobilidade',run:'Corrida'};

export function resultInputs(r,step,data,{historical=false,quick=false,extras=''}={}){
 const n=(label,key,value,max,increment=1)=>'<div class="step-field">'+num(label,key,value,max,key==='load'?0.01:1)
   +(historical?'':'<div class="steppers">'+btn('−','step-input','stepper',{name:key,by:-increment})+btn('+','step-input','stepper',{name:key,by:increment})+'</div>')+'</div>';
 const unilateral=!step?.side&&(step?.exercise.unilateral||r.left!=null||r.right!=null);
 const measured=(r.duration??r.durationSeconds)!=null||step?.seconds;
 const plannedType=r.kind||'effective';
 const strength=!['mobility','run'].includes(plannedType);
 const reps=measured?'':unilateral?n('Direita','right',r.right,999)+n('Esquerda','left',r.left,999):n('Repetições','reps',r.reps,999);
 const rir=strength?num('RIR','rir',r.rir,20):'';
 return '<div class="field-grid '+(quick&&unilateral?'three-fields':'')+'">'
  +(measured&&historical?n('Duração (s)','duration',r.duration??r.durationSeconds,36000):'')
  +(strength?n('Carga (kg)','load',r.load,2000,data.prefs.stepKg):'')+reps+(quick?'':rir)+'</div>'
  +'<details class="series-options"><summary>'+(quick?'Mais opções':'Mais opções da série')+'</summary><div class="field-grid">'+(quick?rir:'')
  +(strength?select('Tipo da série','kind',Object.fromEntries(Object.entries(resultKinds).filter(([k])=>!['mobility','run'].includes(k))),plannedType)+select('Convenção de carga','convention',conventions,r.convention||'total'):'')
  +select('Técnica','technique',{'':'Não avaliada',adequate:'Adequada',review:'A revisar'},r.technique||'')
  +select('Desconforto','discomfort',{'':'Não avaliado',no:'Ausente',yes:'Presente'},r.discomfort===true?'yes':r.discomfort===false?'no':'')+'</div>'
  +area('Observações','note',r.note)+extras+'</details>';
}
function resultEditor(s,index,data){
 const r=s.results[index],st=s.steps[index];
 if(!r||['run','mobility','suspended'].includes(r.kind))return '';
 const prior=priorResult(data.sessions,s,st,data.prefs.reference);
 const suggestion=s.results.slice(0,index).reverse().find(x=>x.exerciseId===r.exerciseId&&x.kind===r.kind)||(r.kind==='effective'?prior?.result:null);
 const warmLoad=st.percent&&s.workLoads[st.workId]!=null?Math.round(s.workLoads[st.workId]*st.percent/100/data.prefs.stepKg)*data.prefs.stepKg:null;
 const extras=(suggestion?btn('Copiar série anterior','copy-series','secondary',{index,load:suggestion.load??'',reps:suggestion.reps??'',left:suggestion.left??'',right:suggestion.right??'',convention:suggestion.convention||r.convention}):'')
  +(warmLoad!=null?btn('Usar '+number(warmLoad)+' kg sugeridos','copy-series','secondary',{index,load:warmLoad}):'');
 const previous=lastLoadResult(data.sessions,s,{...st,kind:'effective'});
 const comparison='<div class="set-previous"><span>Treino anterior'+(previous?' · '+dateText(previous.day).slice(0,5):'')+'</span><strong>'+(previous?esc(resultText({...previous.result,rir:null})):'Sem carga registrada')+'</strong></div>';
 return '<section class="result-panel quick-result"><div class="result-header"><div><small>Série '+r.set+'</small><h2>'+esc(r.name)+'</h2></div><span class="set-badge">'+esc(resultKinds[r.kind]||'Série')+'</span></div>'+comparison
  +'<form data-form="inline-result" data-index="'+index+'">'+resultInputs(r,st,data,{quick:true,extras})
  +'<output class="save-state" aria-live="polite"></output></form></section>';
}

function workoutOptions(s,extra=''){
 const strength=['strength','legacy'].includes(s.kind);
 const rest=s.state==='rest'?restInfo(s):null;
 const actions=(rest?'<details class="menu-group"><summary>Ajustar descanso</summary><div class="rest-options"><small data-rest-info>'+restLabel(rest)+'</small><div class="actions">'
    +btn('−15 s','rest-adjust','secondary',{delta:-15})+btn('+15 s','rest-adjust','secondary',{delta:15})
    +(!s.restSkipped&&rest.left>0?btn('Encerrar descanso','rest-skip','secondary'):'')+'</div></div></details>':'')
  +(extra?'<details class="menu-group"><summary>Sobre o exercício</summary>'+extra+'</details>':'')
  +(s.kind!=='run'?'<details class="menu-group"><summary>Alterar sessão</summary><div class="menu-actions">'+btn('Editar próximas etapas','session-edit','quiet')
  +(strength?btn('Série extra','extra','quiet'):'')
  +(s.state!=='paused'?btn('Suspender série','suspend','quiet')+(strength?btn('Suspender exercício','skip-exercise','quiet'):''):'')
  +(s.results.length&&['rest','transition','ended'].includes(s.state)?btn('Desfazer conclusão','undo','quiet'):'')+'</div></details>':'')
  +'<div class="menu-end">'+btn('Encerrar sessão','end','danger')+'</div>';
 return '<details class="workout-menu"><summary class="icon-button" aria-label="Opções da sessão">'+icon('more')+'</summary>'
  +'<div class="workout-popover"><h2>Opções da sessão</h2>'+actions+'</div></details>';
}
function workoutDock(action){
 return '<div class="workout-dock">'+action+'</div>';
}
function dial(timer,metadata=''){
 const value=timer.kind==='elapsed'?clock(timer.seconds):signed(timer.seconds);
 return '<div class="focus-clock '+timer.kind+(timer.expired?' expired':'')+'" data-dial>'
  +'<svg class="timer-ring" viewBox="0 0 120 120" aria-hidden="true"><circle class="ring-track" cx="60" cy="60" r="54"/>'
  +(timer.remaining===null?'':'<circle class="ring-fill" cx="60" cy="60" r="54" pathLength="100" stroke-dasharray="100 100" stroke-dashoffset="'+(100*(1-timer.remaining))+'"/>')
  +'</svg><div class="timer-content"><span data-clock-label>'+timer.label+'</span><strong data-clock>'+value+'</strong>'+metadata+'</div></div>';
}
function loadReference(ref){
 if(!ref)return '<div class="last-load is-empty"><small>Última carga</small><span>Nenhuma carga registrada</span></div>';
 const {result:r,day}=ref;
 return '<div class="last-load"><div><small>Última carga</small><strong>'+number(r.load)+' <small>kg</small></strong>'
  +'<span>'+esc([conventions[r.convention],r.reps!=null?r.reps+' reps':null].filter(Boolean).join(' · '))+'</span></div><time datetime="'+esc(day)+'">'+dateText(day).slice(0,5)+'</time></div>';
}
export function execute(s,data){
 const st=currentStep(s),now=Date.now();
 const timer=workoutClock(s,now);
 const resting=timer?.kind==='rest';
 const pause=s.state==='paused',done=s.state==='ended',active=s.state==='active',due=s.state==='due';
 const total=summary(s,now);
 const shortName=s.snapshot?.id?'Treino '+s.snapshot.id:s.name;
 const back=btn('Sair da tela','nav','icon-button icon-only',{to:'home'},'back');
 const toolbar=(extra='')=>'<header class="workout-top">'+back+'<div class="workout-session"><strong>'+esc(shortName)+'</strong>'
  +(!done?'<time data-work-time>'+clock(total.total)+'</time>':'')+'</div>'
  +(done?'':btn(pause?'Retomar':'Pausar',pause?'continue':'pause','icon-button icon-only',{},pause?'play':'pause')+workoutOptions(s,extra))+'</header>';
 if(done)return '<div class="workout-shell">'+toolbar()+title(s.status==='done'?'Sessão concluída':'Sessão parcial')
  +'<p class="workout-summary">'+clock(total.total)+' · '+s.results.filter(effective).length+' séries</p>'
  +resultEditor(s,s.results.length-1,data)+(s.kind==='run'?btn('Registrar detalhes da corrida','run-details','secondary',{id:s.id}):'')
  +'<details class="quiet-disclosure"><summary>Tempos da sessão</summary>'+timeSummary(s)+'</details>'
  +'<div class="actions">'+btn('Ver registros','session-detail','secondary',{id:s.id})+(s.results.length?btn('Desfazer última conclusão','undo','quiet'):'')+'</div>'
  +workoutDock(btn('Voltar ao início','nav','primary',{to:'home'}))+'</div>';
 if(!st)return toolbar()+title('Sessão sem etapas')+btn('Encerrar sessão','end','secondary');
 const e=st.exercise;
 const target=st.seconds?st.seconds+' s':st.min==null?'Repetições livres':st.min+(st.max!==st.min?'–'+st.max:'')+' reps';
 const side=st.side==='right'?'Lado direito':st.side==='left'?'Lado esquerdo':'';
 const setTotal=s.steps.filter(t=>t.exercise.id===e.id&&t.kind===st.kind&&t.side===st.side).length;
 const series=st.kind==='run'?'Etapa '+s.snapshot.stage:'Série '+st.set+' de '+Math.max(st.set,setTotal);
 const progress='<div class="workout-progress"><progress max="'+Math.max(1,s.steps.length)+'" value="'+s.index+'" aria-label="Progresso da sessão"></progress>'
  +(s.kind==='strength'?'<small class="budget-hint" data-budget-hint hidden></small>':'')+'</div>';
 const ref=priorResult(data.sessions,s,st,data.prefs.reference);
 const alternative=ref&&data.prefs.reference==='same'?priorResult(data.sessions,s,st,'global'):null;
 const warm=st.workId?'<form class="warm-load" data-form="workload">'+num('Carga de trabalho (kg)','load',s.workLoads[st.workId],2000,.01)+btn('Aplicar referência','workload','secondary',{id:st.workId})
  +(s.workLoads[st.workId]!=null?'<p>'+st.percent+'% · '+number(Math.round(s.workLoads[st.workId]*st.percent/100/data.prefs.stepKg)*data.prefs.stepKg)+' kg sugeridos</p>':'')+'</form>':'';
 const info='<div class="workout-meta">'+(s.kind==='strength'?'<small data-budget></small>':'')
  +'<small>'+s.index+' de '+s.steps.length+' etapas</small>'
  +(st.rir?'<small>RIR '+esc(st.rir)+'</small>':'')+(e.muscle?'<small>'+esc(e.muscle)+'</small>':'')+(e.convention?'<small>'+esc(conventions[e.convention])+'</small>':'')
  +(st.between?'<small>Supersérie</small>':st.rest?'<small>'+st.rest+' s de descanso</small>':'')
  +(ref?'<p>Anterior · '+dateText(ref.day)+'<br>'+esc(resultText(ref.result))+'</p>':'')
  +(alternative&&alternative.id!==ref.id?'<p>Referência global · '+dateText(alternative.day)+'<br>'+esc(resultText(alternative.result))+'</p>':'')
  +(e.cue?'<p>'+esc(e.cue)+'</p>':'')+(st.note?'<p>'+esc(st.note)+'</p>':'')+warm+'</div>';
 const action=pause?btn('Retomar sessão','continue','primary',{},'play'):
  active||due?btn(s.kind==='run'?'Avançar intervalo':st.seconds&&active?'Concluir antes do tempo':'Concluí a série','complete-step','primary',{},'check'):
  btn(resting?'Iniciar próxima série':s.state==='transition'?'Iniciar próxima etapa':s.kind==='run'?'Iniciar intervalo':'Iniciar série','start-step','primary',{},'play');
 const pauseBanner=pause?'<div class="pause-banner">'+icon('pause',20)+'<div><strong>Sessão pausada</strong><small>Tempo congelado. Retome quando estiver pronto.</small></div></div>':'';
 const shell=toolbar(info)+progress+pauseBanner;
 if(resting){
  const completed=s.steps[s.results.length-1]||st;
  const last=lastLoadResult(data.sessions,s,{...completed,kind:'effective'});
  const editor=resultEditor(s,s.results.length-1,data);
  return '<div class="workout-shell resting" data-rest-key="'+esc(s.id+':'+s.results.length)+'">'+shell
   +'<section class="rest-stage" aria-label="Descanso"><div class="rest-exercise"><small>RECUPERAÇÃO</small><h1>'+esc(completed.exercise.name)+'</h1></div>'
   +'<button class="rest-clock-button" data-act="rest-reveal" aria-label="Mostrar registro e controles do descanso">'+dial(timer)+'</button>'
   +'<div class="rest-reference">'+loadReference(last)+'</div>'
   +'<div class="rest-controls">'+(pause?'':btn('+30 s','rest-adjust','secondary rest-add',{delta:30}))
   +btn(editor?'Registrar série':'Ver próxima etapa','rest-reveal','secondary',{},'weights')+'</div></section>'
   +'<section id="rest-record" class="rest-record" hidden><div class="record-toolbar"><h2>Registrar série</h2>'+btn('Cronômetro','rest-focus','quiet')+'</div>'+editor
   +'<div class="up-next"><small>A seguir</small><strong>'+esc(e.name)+'</strong><span>'+esc(series)+' · '+esc(target)+'</span></div></section>'
   +workoutDock(action)+'</div>';
 }
 const sides=e.unilateral&&!st.side&&!st.seconds&&active?'<div class="actions side-actions">'+['right','left'].map(which=>btn((which==='right'?'Direito':'Esquerdo')+(s.draft[which+'Done']?' ✓':''),'side','secondary',{side:which})).join('')+'</div>':'';
 const context=(st.kind==='warmup'?'Aquecimento · ':'')+series;
 const phase=pause?'Execução pausada':due?'Etapa pronta para concluir':active?'Série em andamento':s.state==='transition'?'Próxima etapa':'Pronto para começar';
 const status=pause?'':'<span class="workout-phase'+(active?' live':'')+'">'+(active?'<i></i>':'')+phase+'</span>';
 const last=lastLoadResult(data.sessions,s,st);
 const setMarks='<div class="set-marks" aria-label="'+esc(series)+'">'+Array.from({length:Math.max(st.set,setTotal)},(_,i)=>'<i class="'+(i+1<st.set?'complete':i+1===st.set?'current':'')+'"></i>').join('')+'</div>';
 return '<div class="workout-shell '+(timer?'workout-live':'workout-ready')+'">'+shell
  +'<section class="exercise-focus"><div class="exercise-card">'+status+'<h1>'+esc(e.name)+'</h1><div class="exercise-prescription"><span>'+esc(target+(side?' · '+side:''))+'</span>'+(st.rir?'<span>RIR '+esc(st.rir)+'</span>':'')+'</div><div class="set-position"><p class="exercise-context">'+esc(context)+'</p>'+setMarks+'</div>'
  +(timer?dial(timer,st.cycle!=null?'<small>'+s.results.filter(r=>r.closesCycle).length+' de '+st.loops+' ciclos</small>':''):'')
  +(['effective','extra'].includes(st.kind)?loadReference(last):'')+sides+'</div></section>'
  +(['transition','paused'].includes(s.state)?resultEditor(s,s.results.length-1,data):'')+workoutDock(action)+'</div>';
}
export const signed=left=>left<=-1?'-'+clock(-left):clock(Math.ceil(left));
export const restLabel=r=>clock(r.planned)+' previsto · '+clock(r.actual)+' real · '+clock(r.excess)+' excedente';
export function timeSummary(s){
 if(legacy(s)){
  const t=s.timing;
  const parts=t?.intervals?.reduce((a,v)=>(a[v.kind]=(a[v.kind]||0)+(v.to-v.from)/1000,a),{})||{};
  return '<div class="panel"><h2>Tempos registrados</h2><dl>'+[['Total',s.endedAt?(s.endedAt-s.startedAt)/1000:null],['Ativo',parts.active],['Descanso',parts.rest],['Preparação',parts.preparation],['Pausas',parts.pause]].map(([label,v])=>'<div><dt>'+label+'</dt><dd>'+(v==null?'—':clock(v))+'</dd></div>').join('')+'</dl><p class="muted">Sessão de uma ficha anterior. Alguns tempos podem estar indisponíveis.</p></div>';
 }
 const t=summary(s);
 return '<div class="panel"><h2>Tempos da sessão</h2><dl>'+[['Total','total'],['Aquecimento','warmup'],['Ativo','active'],['Descanso real','rest'],['Excedente (já incluído no descanso)','excess'],['Transição','transition'],['Preparação','preparation'],['Pausas','pause'],['Sem classificação','unclassified']].map(([label,k])=>'<div><dt>'+label+'</dt><dd>'+clock(t[k])+'</dd></div>').join('')+'</dl><p>'+s.results.filter(r=>r.kind!=='suspended').length+' etapas concluídas · '+(s.steps.length-s.results.filter(r=>r.kind!=='suspended').length)+' não realizadas</p>'
  +(s.rests.length?'<details><summary>Intervalos registrados</summary><ul>'+s.rests.map(r=>'<li>'+restLabel(r)+'</li>').join('')+'</ul></details>':'')+'</div>';
}
