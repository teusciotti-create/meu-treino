import {atDay,dayKey,plusDays,monday,dayDiff,activityNames,statusNames,measurements,phases,conventions,running,VERSION} from './program.js';
import {sessionKind,sessionDay,legacy,isOpen,finished,summary,effective} from './session.js';
import {actual,byDay,dateText,mean,minutes,number,sum,inPeriod,performance,progressAdvice,distribution,reviewDates,groupBy,trainingMonth,exampleTraining,metricChange} from './analytics.js';
import {esc,btn,icon,num,field,select,area,opt,empty,clock,chart} from './ui.js';
import {avatar,resultText,timeSummary} from './screens.js';
export const activityTypes={...activityNames};
export const bikeTrips={gym:'Academia',bjj:'Jiu-jítsu',church:'Paróquia',transport:'Outro deslocamento',training:'Treinamento'};
export const bikeLegs={full:'Ida e volta',out:'Ida',return:'Volta'};
export const regions={'':'Selecione',kneeR:'Joelho direito',kneeL:'Joelho esquerdo',shoulders:'Ombros',spine:'Coluna',shins:'Canelas',ankles:'Tornozelos',chest:'Região torácica',other:'Outras regiões'};
const title=(name,message='')=>'<div class="page-title"><h1>'+esc(name)+'</h1>'+(message?'<p>'+esc(message)+'</p>':'')+'</div>';
export const submit = label => '<button type="submit" class="primary">'+esc(label)+'</button>';
const group=(label,body)=>'<section class="panel"><h2>'+esc(label)+'</h2>'+body+'</section>';
const disclosure=(label,body,attributes='')=>'<details class="settings-group" '+attributes+'><summary>'+esc(label)+icon('arrow',17)+'</summary><div class="settings-body">'+body+'</div></details>';
const fdate=(label,name,v)=>field(label,name,v,'type="date" required');
export const urgentText='Interrompa a atividade e procure avaliação médica. Se a dor no peito estiver acontecendo agora, for intensa ou vier com falta de ar, desmaio ou suor frio, procure atendimento de urgência imediatamente. No Brasil, ligue para o SAMU (192).';
const note=r=>area('Observações','note',r.note);
export function recordForm(kind,r={}){
 const day=r.day||dayKey();
 let extra='';
 if(kind==='measurement')extra=num('Peso (kg)','weight',r.weight,500,.01,1)+'<details open><summary>Medidas (cm)</summary><div class="field-grid">'+Object.entries(measurements).map(([key,label])=>num(label,key,r[key],400,.01,1)).join('')+'</div></details>';
 else if(kind==='recovery')extra='<p class="muted">Referência de planejamento do sono: 8 h na maioria das noites e 7h30 nas noites de terça e quinta.</p><div class="field-grid">'+num('Sono (horas)','sleep',r.sleep,24,.1)+['quality','energy','fatigue','stress'].map((key,i)=>num(['Qualidade do sono (1–10)','Disposição (1–10)','Fadiga muscular (1–10)','Estresse (1–10)'][i],key,r[key],10,1,1)).join('')
  +num('Água (litros)','water',r.water,25,.01)+num('Creatina (g)','creatine',r.creatine,50,.1)+'</div><details '+(r.painRegion?'open':'')+'><summary>Registrar desconforto</summary><div class="field-grid">'+select('Região','painRegion',regions,r.painRegion)+num('Intensidade (1–10)','painIntensity',r.painIntensity,10,1,1)+select('Durante qual atividade?','painActivity',{'':'Selecione',...activityNames},r.painActivity)+opt('Ocorreu durante esforço','effort',r.effort)+'</div>'+area('Descreva o desconforto','discomfort',r.discomfort)+'<p class="alert" data-chest-alert hidden>'+urgentText+'</p></details>';
 else if(kind!=='rest'&&kind!=='strength')extra='<div class="field-grid">'+num('Duração efetiva (min)','duration',r.duration,1440,.1,0.1)
  +(['bike','run'].includes(kind)?num('Distância (km)','distance',r.distance,1000,.01,0.01):'')+num('Esforço percebido (1–10)','effort',r.effort,10,1,1)
  +(kind==='bjj'?num('Quantidade de rolas','rolls',r.rolls,100)+num('Tempo de luta (min)','fightTime',r.fightTime,1440,.1):'')
  +(kind==='bike'?select('Tipo de pedal','trip',bikeTrips,r.trip)+select('Trecho','leg',bikeLegs,r.leg):'')+'</div>'
  +(kind==='bike'?'<p class="muted">Referência de deslocamento completo: aproximadamente 4,5 km. Registre a distância percorrida.</p>':'')
  +(kind==='bjj'?area('Técnicas aprendidas','techniques',r.techniques)+area('Dificuldades','difficulties',r.difficulties):'')
  +area('Desconfortos','discomfort',r.discomfort);
 const fixed=['measurement','recovery'].includes(kind);
 return '<form data-form="record" data-kind="'+esc(kind)+'" data-id="'+esc(r.id)+'">'+fdate('Data','day',day)
  +(fixed?'':select('Situação','status',statusNames,r.status||'done'))+extra+note(r)+submit('Salvar registro')+'</form>';
}
export function profileScreen(data,install){
 const {profile:p,prefs:v}=data,weight=byDay(data.records.filter(r=>r.kind==='measurement'&&Number.isFinite(r.weight))).at(-1);
 return title('Perfil')+'<div class="profile-id">'+avatar(p,'large')+'<div><strong>'+esc(p.name||'Seu perfil')+'</strong>'+(weight?'<p>'+number(weight.weight)+' kg · '+dateText(weight.day)+'</p>':'')+'</div></div>'
   +disclosure('Dados pessoais','<form data-form="profile">'+field('Nome','name',p.name,'maxlength="80" placeholder="Mateus Ciotti" required')+'<div class="field-grid">'+num('Idade · opcional','age',p.age,120,1,1)+num('Altura (cm)','height',p.height,260,.1,50)+'</div>'
  +'<details><summary>Faixa de peso estimada · opcional</summary><div class="field-grid">'+num('Mínimo estimado (kg)','estimatedLow',p.estimatedLow,500,.1,1)+num('Máximo estimado (kg)','estimatedHigh',p.estimatedHigh,500,.1,1)+'</div><p class="muted">A faixa fica no perfil. Pesagens são registradas na área de Evolução.</p></details>'
  +area('Objetivos pessoais','goals',p.goals)+field('Foto de perfil','avatar','','type="file" accept="image/png,image/jpeg,image/webp"')+submit('Salvar perfil')+'</form>'+(p.avatar?btn('Remover foto','remove-avatar','quiet'):''))
  +disclosure('Ciclo de treinamento','<form data-form="cycle">'+field('Início efetivo','cycleStart',p.cycleStart,'type="date"')+select('Fase confirmada para novas sessões','phase',phases,p.phase)
  +''+submit('Salvar ciclo')+'</form><div class="actions">'+btn('Avaliações','reviews','secondary',{},'calendar')+btn('Fotografias de evolução','photos','secondary')+'</div>')
  +disclosure('Preferências','<form data-form="prefs"><div class="field-grid">'+select('Aparência','theme',{dark:'Escuro',light:'Claro',default:'Padrão da versão anterior'},v.theme)+select('Referência de carga','reference',{same:'Preferir mesma ficha',global:'Última execução global'},v.reference)
  +num('Passo da carga (kg)','stepKg',v.stepKg,25,.01,.01)+select('Convenção para novos exercícios','defaultConvention',conventions,v.defaultConvention)
  +num('Faixa 120–150 (s)','rangeLong',v.rangeLong,150,1,120)+num('Faixa 60–90 (s)','rangeShort',v.rangeShort,90,1,60)
  +field('Início habitual','start',v.start,'type="time"')+field('Horário limite','deadline',v.deadline,'type="time"')
  +v.warmPercents.map((n,i)=>num('Aquecimento '+(i+1)+' (%)','warm'+i,n,100)).join('')+select('Unidades','units',{'métrico':'kg, km, cm e segundos'},v.units)+'</div>'
  +opt('Manter tela ligada quando disponível','wakeLock',v.wakeLock)+opt('Vibração de alerta','vibration',v.vibration)+select('Padrão de vibração','vibrationMode',{short:'Curta',long:'Longa'},v.vibrationMode)+opt('Som de alerta','sound',v.sound)
  +'<div class="actions">'+submit('Salvar preferências')+btn('Testar alertas','test-alert','secondary')+'</div></form>')
  +disclosure('Cardio de sábado','<form data-form="cardio">'
  +opt('Confirmo liberação profissional para o pedal de treinamento','pedalUnlocked',v.pedalUnlocked)+opt('Confirmo orientação profissional para habilitar corrida','runUnlocked',v.runUnlocked)
  +select('Atividade planejada','saturday',{bike:'Pedal contínuo · 20–30 min',run:'Progressão de corrida'},v.saturday)
  +'<div class="field-grid">'+num('Caminhada inicial (min)','walkIn',v.walkIn,30)+num('Caminhada final (min)','walkOut',v.walkOut,30)+'</div>'+submit('Salvar cardio')+'</form><div class="actions">'+btn('Programa de corrida','running','secondary')+btn('Registrar pedal','record','secondary',{kind:'bike'})+'</div>')
  +disclosure('Backup e exportação','<p class="muted">Dados locais podem ser removidos pelo navegador e não são criptografados pelo aplicativo. Guarde os backups em um local privado.</p>'
  +(data.lastExport?'<p>Última exportação: '+esc(new Date(data.lastExport).toLocaleString('pt-BR'))+'</p>':'')
  +'<form data-form="backup">'+opt('Incluir fotografias e avatar','includePhotos',false)+submit('Exportar backup JSON')+'</form><form data-form="import">'+field('Importar backup','backup','','type="file" accept=".json,application/json" required')+submit('Conferir arquivo')+'</form><div class="actions">'+btn('Treinos em CSV','csv','secondary',{kind:'sessions'})+btn('Medidas em CSV','csv','secondary',{kind:'measurement'})+btn('Relatório de avaliação','report','secondary')+'</div>')
  +disclosure('Aplicativo','<p>Versão '+VERSION+'.</p><div class="actions">'+(install?btn('Instalar aplicativo','install','secondary'):'')+btn('Solicitar armazenamento persistente','persistent','secondary')+'<button class="secondary" data-act="update" id="apply-update" hidden>Aplicar atualização</button></div>');
}
export function historyScreen(data,state){
 const history=state.history||{},month=history.month||dayKey().slice(0,7),kind=history.kind||'all';
 const rows=[...data.sessions.map(s=>({id:s.id,kind:sessionKind(s),day:sessionDay(s),name:s.name,session:s})),...data.records.map(r=>({...r,name:activityNames[r.kind]||'Revisão'})),...data.photos.map(p=>({id:p.id,kind:'measurement',day:p.day,name:'Fotografia de evolução',photo:true}))];
 const filtered=rows.filter(r=>(kind==='all'||kind===r.kind)&&inPeriod(r.day,history)&&(!history.plan||r.session?.snapshot?.id===history.plan)).sort((a,b)=>b.day.localeCompare(a.day));
 const start=month+'-01',first=monday(start);
 const days=Array.from({length:42},(_,i)=>plusDays(first,i)).filter(d=>d.slice(0,7)<=month);
 const calendar='<div class="month-grid">'+['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'].map(d=>'<b>'+d+'</b>').join('')+days.map(d=>{
  const count=filtered.filter(r=>r.day===d).length;
  return '<button class="'+(history.day===d?'chosen ': '')+(d.slice(0,7)!==month?'not-month':'')+'" data-act="history-day" data-day="'+d+'" aria-label="'+dateText(d)+' · '+count+' registros" aria-pressed="'+(history.day===d)+'">'+Number(d.slice(-2))+(count?'<i></i>':'')+'</button>';
 }).join('')+'</div>';
 const filters='<form data-form="history-filter">'+select('Atividade','kind',{all:'Todas',...activityNames,review:'Revisões'},kind)
  +'<div class="field-grid">'+field('De','from',history.from,'type="date"')+field('Até','to',history.to,'type="date"')+'</div>'+submit('Filtrar')+(history.plan?btn('Remover filtro da ficha '+history.plan,'history-reset','quiet'):'')+'</form>';
 const monthNavigation='<div class="section-head"><h2>'+esc(new Date(start+'T12:00').toLocaleDateString('pt-BR',{month:'long',year:'numeric'}))+'</h2><div class="actions">'+btn('Anterior','month','quiet',{delta:-1})+btn('Próximo','month','quiet',{delta:1})+'</div></div>';
 return '<div class="section-head">'+title('Histórico')+btn('Registrar','new-record','quiet',{day:history.day||dayKey()},'plus')+'</div>'
  +disclosure(history.plan?'Filtros · ficha '+history.plan:kind==='all'?'Filtros':('Filtros · '+(activityNames[kind]||'Revisões')),filters)
  +disclosure(history.day?dateText(history.day):'Calendário',monthNavigation+calendar+(history.day?btn('Mostrar todas as datas','history-day','quiet',{day:''}):''),history.calendar?'open':'')
  +'<div class="list">'
  +(filtered.filter(r=>!history.day||r.day===history.day).map(r=>'<button class="list-button" data-act="'+(r.session?'session-detail':r.photo?'photos':'record-detail')+'" data-id="'+esc(r.id)+'"><span class="list-icon">'+icon(r.session?'weights':'activity')+'</span><span><strong>'+esc(r.name)+'</strong><small>'+dateText(r.day)+' · '+esc(r.session?isOpen(r.session)?'Em andamento':finished(r.session)?'Concluída':'Parcial':statusNames[r.status]||'Registro privado')+'</small></span>'+icon('arrow',17)+'</button>').join('')||empty('Nenhum registro encontrado.'))+'</div>';
}
export function detailSession(s){
 const planned=s.snapshot?.plan;
 return title(s.name,dateText(sessionDay(s)))
  +(s.activity?group('Atividade','<p>'+[s.activity.distance!=null?number(s.activity.distance)+' km':'',s.activity.effort!=null?'Esforço '+number(s.activity.effort)+'/10':'',s.activity.discomfort].filter(Boolean).map(esc).join(' · ')+'</p>'):'')
  +(legacy(s)&&s.cardio?group('Cardio da rotina antiga','<p>'+esc(s.cardio.name)+' · '+minutes(s.cardio.actualSeconds)+' realizados</p>'):'')
  +'<section><h2>Séries registradas</h2><div class="list">'+(s.results.map((r,i)=>'<button class="list-button" data-act="edit-result" data-id="'+esc(s.id)+'" data-index="'+i+'"><span><strong>'+esc(r.name)+'</strong><small>Série '+r.set+' · '+(r.kind==='suspended'?'Suspensa':esc(resultText(r)))+'</small>'+(r.note||r.side?'<small>'+esc(r.note||r.side)+'</small>':'')+'</span>'+icon('arrow',18)+'</button>').join('')||empty('Ainda não há séries registradas.'))+'</div></section>'
  +disclosure('Tempos da sessão',timeSummary(s))
  +(planned?disclosure('Ficha aplicada','<p>Treino '+esc(planned.id)+' · versão '+esc(planned.revision)+' · '+esc(planned.focus)+'</p>'):'')
  +disclosure('Observações','<form data-form="session-note" data-id="'+esc(s.id)+'">'+area('Observações da sessão','note',s.note)+submit('Salvar observações')+'</form>')+'<div class="actions">'
  +(isOpen(s)?btn('Continuar sessão','resume','primary',{id:s.id},'play'):'')+(s.kind==='run'?btn('Editar corrida','run-details','secondary',{id:s.id}):'')+btn('Baixar registro','session-export','secondary',{id:s.id})+btn('Excluir sessão','delete','danger',{store:'sessions',id:s.id})+'</div>';
}
const chartCard=(label,points,key,unit)=>group(label,chart(points,key,unit,label));
const intervals={7:'7 dias',30:'30 dias',90:'90 dias',365:'12 meses',all:'Todo o histórico',custom:'Período personalizado'};
function activityCalendar(data,p,demo){
 const today=dayKey();
 const defaultMonth=demo?data.sessions.at(-1).day.slice(0,7):today.slice(0,7);
 const month=p.activityMonth||defaultMonth,stats=trainingMonth(data,month,today);
 const available=stats.days.filter(d=>!['outside','future'].includes(d.status));
 const selected=available.find(d=>d.day===p.activityDay)||available.filter(d=>d.status==='done'||d.status==='partial').at(-1)||available.at(-1);
 const labels={done:'Treino registrado',partial:'Treino parcial',empty:'Sem treino registrado',future:'Data futura'};
 const localized=atDay(month+'-01').toLocaleDateString('pt-BR',{month:'long',year:'numeric'});
 const dateName=localized[0].toLocaleUpperCase('pt-BR')+localized.slice(1);
 const days=stats.days.map(d=>d.status==='outside'?'<span aria-hidden="true"></span>':
  '<button type="button" class="activity-date '+d.status+'" data-act="activity-day" data-day="'+d.day+'" aria-pressed="'+(selected?.day===d.day)+'"'
  +' aria-label="'+dateText(d.day)+' · '+labels[d.status]+'" '+(d.status==='future'?'disabled':'')+'>'+Number(d.day.slice(-2))+'</button>').join('');
 const next=month<today.slice(0,7)?btn('Próximo mês','activity-month','icon-button icon-only',{delta:1,month},'arrow'):'<span class="icon-button" aria-hidden="true"></span>';
 const figures='<div class="activity-stats"><div><strong>'+stats.trained+'</strong><span>Dias com treino</span></div><div><strong>'+stats.sets+'</strong><span>Séries efetivas</span></div><div><strong>'+number(stats.rir)+'</strong><span>RIR médio</span></div></div>';
 const sessions=selected?.sessions.map(s=>demo?'<li><strong>'+esc(s.name)+'</strong><small>'+s.results.filter(effective).length+' séries · '+number(mean(s.results.map(r=>r.rir).filter(Number.isFinite)))+' RIR médio</small></li>':
  '<li>'+btn(s.name,'session-detail','quiet',{id:s.id})+'<small>'+s.results.filter(effective).length+' séries · '+(finished(s)?'Concluído':'Parcial')+'</small></li>').join('')||'';
 const records=selected?.records.map(r=>'<li>'+btn(activityNames[r.kind]||'Atividade','record-detail','quiet',{id:r.id})+'<small>'+esc(statusNames[r.status])+'</small></li>').join('')||'';
 return '<section class="activity-panel"><div class="activity-header">'+btn('Mês anterior','activity-month','icon-button icon-only',{delta:-1,month},'back')
  +'<h2>'+esc(dateName)+'</h2>'+next+'</div><div class="activity-grid" aria-label="Calendário de treino">'
  +['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'].map(d=>'<span class="activity-weekday">'+d+'</span>').join('')+days+'</div>'
  +'<div class="activity-legend"><span><i class="legend-done"></i>Com treino</span><span><i class="legend-partial"></i>Parcial</span><span><i></i>Sem registro</span></div>'
  +figures+'</section>'+(selected?'<section class="activity-detail"><h2>'+dateText(selected.day)+'</h2>'
  +(sessions||records?'<ul>'+sessions+records+'</ul>':'<p>'+labels[selected.status]+'.</p>')+'</section>':'');
}
export function progressScreen(data,state,lib){
 const p=state.progress||{},mode=p.mode||'activity',period=p.period||'30',range=period==='custom'?{from:p.from,to:p.to}:period==='all'?{}:{from:plusDays(dayKey(),1-Number(period)),to:dayKey()};
 const demo=p.demo&&['activity','muscle'].includes(mode);
 if(demo)data={...data,sessions:exampleTraining(),records:[]};
 const records=byDay(data.records.filter(r=>inPeriod(r.day,range)&&actual(r)));
 const show={activity:'Atividade',muscle:'Força',body:'Corpo',cardio:'Cardio',recovery:'Recuperação'};
 let content='';
 if(mode==='activity')content=activityCalendar(data,p,demo);
 else if(mode==='muscle'){
  const ids={...Object.fromEntries(Object.values(lib).map(e=>[e.id,e.name])),...Object.fromEntries(data.sessions.flatMap(s=>s.results).map(r=>[r.exerciseId,r.name]))};
  const entries=data.sessions.flatMap(s=>s.results),lastExercise=[...data.sessions].sort((a,b)=>b.startedAt-a.startedAt).flatMap(s=>s.results).find(effective)?.exerciseId;
  const id=demo?'leg45':Object.hasOwn(ids,p.exercise)?p.exercise:lastExercise||Object.keys(ids)[0];
  const rows=entries.filter(r=>r.exerciseId===id&&effective(r));
  const kinds=Object.fromEntries([...new Set(rows.map(r=>r.convention||'legacy'))].map(k=>[k,conventions[k]||'Histórico sem convenção']));
  if(!Object.keys(kinds).length)kinds[lib[id]?.convention||'total']=conventions[lib[id]?.convention||'total'];
  const convention=Object.hasOwn(kinds,p.convention)?p.convention:Object.keys(kinds)[0];
  const loadValues=[...new Set(rows.filter(r=>(r.convention||'legacy')===convention&&r.load!=null).map(r=>r.load))].sort((a,b)=>a-b);
  const load=loadValues.includes(Number(p.load))&&p.load!==''?Number(p.load):null;
  const points=performance(data.sessions,id,convention,range,load);
  const lastRecovery=records.filter(r=>r.kind==='recovery'&&r.day===points.at(-1)?.day).at(-1);
  const name=convention==='assist'?'Menor assistência':'Maior carga';
  const metrics={load:[name,'kg','Carga'],maxReps:[load===null?'Mais repetições por série':'Repetições com '+number(load)+' kg','reps','Reps'],sets:['Séries efetivas por sessão','séries','Séries'],rir:['RIR médio por sessão','RIR','RIR'],volume:['Volume registrado','kg·rep','Volume']};
  const metric=Object.hasOwn(metrics,p.metric)?p.metric:'load';
  const [metricTitle,unit]=metrics[metric];
  const metricKey=metric==='maxReps'&&load!==null?'reps':metric;
  const change=metricChange(points,metricKey);
  const headline='<div class="metric-overview"><div><span>Última sessão</span><strong>'+number(change.value)+' <small>'+unit+'</small></strong><small>'+dateText(change.day)+'</small></div><div><span>Variação</span><strong>'+(change.delta===null?'—':(change.delta>0?'+':'')+number(change.delta))+' <small>'+(change.delta===null?'':unit)+'</small></strong><small>'+(change.delta===null?'Sem duas sessões comparáveis':'vs. '+dateText(change.previousDay))+'</small></div></div>';
  const metricTabs='<div class="metric-tabs" role="group" aria-label="Métrica">'+Object.entries(metrics).map(([key,[,,label]])=>'<button type="button" data-act="progress-metric" data-metric="'+key+'" aria-pressed="'+(metric===key)+'">'+label+'</button>').join('')+'</div>';
  const maximum=(key,invert=false)=>{const values=points.map(x=>x[key]).filter(Number.isFinite);return values.length?(invert?Math.min(...values):Math.max(...values)):null;};
  const exercise='<form data-form="progress-exercise" data-exercise="'+esc(id)+'" class="exercise-selector">'+(demo?'<h2>Leg press 45°</h2>':select('Exercício','exercise',ids,id))
   +(demo?'':disclosure('Filtros da série',select('Convenção de carga','convention',kinds,convention)+select('Carga para comparar repetições','load',{'':'Escolha uma carga',...Object.fromEntries(loadValues.map(x=>[x,number(x)+' kg']))},load??'')+submit('Aplicar filtros')) )+'</form>';
  const seriesNote=metric==='rir'?'Repetições em reserva. Um RIR menor indica uma série mais perto da falha.':
   metric==='load'&&points.length?(conventions[convention]||'Histórico sem convenção de carga'):'';
  const repFilter=metric==='maxReps'?'<form data-form="progress-exercise" data-exercise="'+esc(id)+'" class="rep-filter"><input type="hidden" name="exercise" value="'+esc(id)+'"><input type="hidden" name="convention" value="'+esc(convention)+'">'+select('Comparar repetições com','load',{'':'Todas as cargas',...Object.fromEntries(loadValues.map(x=>[x,number(x)+' kg']))},load??'')+submit('Comparar')+'</form>':'';
  content=exercise+metricTabs+repFilter
   +group(metricTitle,headline+(seriesNote?'<p class="chart-note">'+esc(seriesNote)+'</p>':'')+chart(points,metricKey,unit,metricTitle)+'<p class="chart-note">'+change.count+' sessões com esta medida · aquecimentos excluídos.</p>')
   +disclosure('Recordes no período','<div class="stat-line"><div><strong>'+number(maximum('load',convention==='assist'))+'</strong><small>'+name+' (kg)</small></div><div><strong>'+number(maximum('maxReps'))+'</strong><small>Repetições</small></div><div><strong>'+number(maximum('volume'))+'</strong><small>Volume (kg·rep)</small></div></div>'+(points.length?'<p>'+esc(progressAdvice(points,convention,lastRecovery))+'</p>':''))
   +disclosure('Mais gráficos',chartCard('Repetições na carga selecionada',points,'reps','reps')+chartCard('Melhor série por sessão',points,'bestReps','reps')+chartCard('Volume na convenção selecionada',points,'volume','kg·rep'))
   +disclosure('Histórico de desempenho',points.length?'<ul>'+points.map(r=>'<li>'+dateText(r.day)+' · '+esc(r.rows.map(resultText).join(' / '))+'</li>').join('')+'</ul>':empty('Ainda não há séries registradas para esta seleção.'))
   +disclosure('Distribuição muscular da semana','<p class="muted">Séries diretas realizadas e previstas na ficha-alvo. Estímulos indiretos aparecem separados.</p><div class="muscles">'+distribution(data.sessions,data.plans,lib).map(([k,v])=>'<div><b>'+esc(k)+'</b><small>'+v.done+' / '+v.planned+' diretas · '+v.indirect+' indiretas · '+v.days.size+' dia(s)</small><progress value="'+v.done+'" max="'+Math.max(1,v.planned,v.done)+'"></progress></div>').join('')+'</div>');
 } else if(mode==='body'){
  const measures=records.filter(r=>r.kind==='measurement'), weights=measures.filter(r=>r.weight!=null);
  const first=weights[0],last=weights.at(-1),prior=weights.at(-2),body=p.body||'waist';
  const trend=weights.length>=6?mean(weights.slice(-3).map(r=>r.weight))-mean(weights.slice(-6,-3).map(r=>r.weight)):null;
  const a=measures.find(x=>x.id===p.compareA)||measures[0],b=measures.find(x=>x.id===p.compareB)||measures.at(-1);
  const choices=Object.fromEntries(measures.map(x=>[x.id,dateText(x.day)]));
  content='<div class="actions">'+btn('Registrar peso e medidas','record','primary',{kind:'measurement'},'plus')+btn('Fotografias privadas','photos','secondary')+'</div>'
   +group('Peso corporal',last?'<div class="stat-line"><div><strong>'+number(last.weight)+' kg</strong><small>'+dateText(last.day)+'</small></div><div><strong>'+number(prior?last.weight-prior.weight:null)+'</strong><small>Diferença (kg)</small></div></div><p>Variação no período: '+number(first!==last?last.weight-first.weight:null)+' kg.</p>'+(trend!=null?'<p>Média das últimas 3 pesagens em relação às 3 anteriores: '+number(trend)+' kg.</p>':''):empty('Aguardando a primeira pesagem.'))
   +disclosure('Histórico de peso',chart(measures,'weight','kg','Histórico de peso'))+disclosure('Comparar medidas','<form data-form="body-chart">'+select('Região','body',measurements,body)+(measures.length?select('Comparar avaliação','compareA',choices,a?.id)+select('Com avaliação','compareB',choices,b?.id):'')+submit('Aplicar comparação')+'</form>'
    +chartCard(measurements[body],measures,body,'cm')
   +(a&&b?group('Comparação de medidas','<dl>'+Object.entries({weight:'Peso',...measurements}).filter(([k])=>a[k]!=null&&b[k]!=null).map(([k,label])=>'<div><dt>'+esc(label)+'</dt><dd>'+number(a[k])+' → '+number(b[k])+' · Δ '+number(b[k]-a[k])+'</dd></div>').join('')+'</dl>'):'') );
 } else if(mode==='cardio'){
  const rides=records.filter(r=>r.kind==='bike'),runs=records.filter(r=>r.kind==='run'),bjj=records.filter(r=>r.kind==='bjj');
  const sessionRuns=data.sessions.filter(s=>s.kind==='run'&&!isOpen(s)&&inPeriod(s.day,range)).map(s=>({day:s.day,...s.activity,duration:summary(s).active/60}));
  const grouped=(list,key,fn)=>[...groupBy(list,key)].map(([day,rows])=>({day,value:fn(rows)}));
  const km=rows=>{const known=rows.filter(r=>r.distance!=null);return known.length?sum(known.map(r=>r.distance)):null;};
  const weekly=grouped(rides,r=>monday(r.day),km),monthly=grouped(rides,r=>r.day.slice(0,7)+'-01',km);
  const speed=rides.filter(r=>r.distance>0&&r.duration>0).map(r=>({...r,speed:r.distance*60/r.duration}));
  content='<div class="actions">'+btn('Registrar pedal','record','primary',{kind:'bike'})+btn('Programa de corrida','running','secondary')+btn('Registrar jiu-jítsu','record','secondary',{kind:'bjj'})+'</div>'
   +group('Ciclismo',rides.length?'<p>'+number(km(rides))+' km · '+number(sum(rides.map(r=>r.duration)))+' min registrados. Média das velocidades registradas: '+number(mean(speed.map(r=>r.speed)))+' km/h.</p>':empty('Nenhum pedal registrado.'))
   +disclosure('Gráficos de ciclismo',chartCard('Distância por semana',weekly,'value','km')+chartCard('Distância por mês',monthly,'value','km')+chartCard('Pedais de treinamento',rides.filter(r=>r.trip==='training'),'duration','min')+chartCard('Velocidade média por pedal',speed,'speed','km/h'))
   +disclosure('Corrida',chart(byDay([...runs,...sessionRuns]),'duration','min','Corrida · duração'))
   +disclosure('Jiu-jítsu','<p>'+bjj.length+' aulas · '+number(sum(bjj.map(r=>r.duration)))+' min registrados.</p>'+chart(grouped(bjj,r=>monday(r.day),r=>r.length),'value','aulas','Aulas por semana')+chart(bjj,'effort','/10','Intensidade percebida')
   +(bjj.some(r=>r.techniques||r.difficulties)?'<ul>'+bjj.filter(r=>r.techniques||r.difficulties).map(r=>'<li>'+dateText(r.day)+' · '+esc([r.techniques,r.difficulties,r.note].filter(Boolean).join(' · '))+'</li>').join('')+'</ul>':''));
 } else {
  const ss=data.sessions.filter(s=>sessionKind(s)==='strength'&&finished(s)&&inPeriod(sessionDay(s),range));
  const dates=[...groupBy(ss,s=>monday(sessionDay(s)))].sort(([a],[b])=>a.localeCompare(b)).map(([day,rows])=>({day,n:new Set(rows.map(sessionDay)).size}));
  const rec=records.filter(r=>r.kind==='recovery');
  content='<div class="actions">'+btn('Registrar recuperação','record','primary',{kind:'recovery'},'plus')+btn('Gerar relatório','report','secondary')+'</div>'
   +chartCard('Dias com musculação concluída por semana',dates,'n','dias')+disclosure('Sono e bem-estar',chartCard('Horas de sono',rec,'sleep','h')+chartCard('Disposição física',rec,'energy','/10')+chartCard('Fadiga muscular',rec,'fatigue','/10'))
   +disclosure('Desconfortos',rec.some(r=>r.painRegion||r.discomfort)?'<ul>'+rec.filter(r=>r.painRegion||r.discomfort).map(r=>'<li>'+dateText(r.day)+' · '+esc([regions[r.painRegion],r.painIntensity?number(r.painIntensity)+'/10':'',r.discomfort].filter(Boolean).join(' · '))+'</li>').join('')+'</ul>':empty('Nenhum desconforto registrado.'));
 }
 const tabs='<div class="category-tabs" role="group" aria-label="Categoria">'+Object.entries(show).map(([key,label])=>'<button type="button" data-act="progress-mode" data-mode="'+key+'" aria-pressed="'+(mode===key)+'">'+label+'</button>').join('')+'</div>';
 const filter='<form data-form="progress-filter">'+select('Período','period',intervals,period)
  +'<details class="quiet-disclosure"><summary>Escolher datas</summary><div class="field-grid">'+field('De','from',p.from,'type="date"')+field('Até','to',p.to,'type="date"')+'</div></details>'+submit('Aplicar período')+'</form>';
 const preview=['activity','muscle'].includes(mode)?'<div class="demo-strip">'+(demo?'<span>Dados de exemplo</span>':'')+btn(demo?'Voltar aos meus dados':'Ver exemplo','progress-demo','quiet')+'</div>':'';
 const shortcuts='<div class="period-tabs" role="group" aria-label="Período">'+Object.entries({7:'7 dias',30:'30 dias',90:'90 dias',all:'Tudo'}).map(([key,label])=>'<button data-act="progress-period" data-period="'+key+'" aria-pressed="'+(period===key)+'">'+label+'</button>').join('')+'</div>';
 return title('Evolução')+tabs+preview+(mode==='activity'?'':shortcuts+disclosure('Período personalizado',filter))+content;
}
export function reviewsScreen(data){
 const photo=byDay(data.photos).at(-1);
 const list=reviewDates(data.profile,data.records);
 list.push({key:'photos',label:'Fotografias mensais',day:photo?plusDays(photo.day,30):dayKey(),recurring:true});
 return title('Avaliações',data.profile.cycleStart?'Revisões contadas desde '+dateText(data.profile.cycleStart)+'.':'Defina o início do ciclo no Perfil para planejar as revisões.')+'<div class="list">'
  +list.map(r=>'<div class="list-item"><span class="list-icon">'+icon('calendar')+'</span><span><strong>'+esc(r.label)+'</strong><small>'+dateText(r.day)+'</small></span>'+(r.recurring?btn('Registrar',r.key==='photos'?'photos':'record','quiet',{kind:'measurement'}):btn('Revisar','review','quiet',{key:r.key,day:r.day}))+'</div>').join('')+'</div><div class="actions">'+btn('Gerar relatório','report','primary')+'</div>';
}
export function photosScreen(data,state){
 const dates=[...new Set(byDay(data.photos).map(p=>p.day))],a=state.photoA||dates[0],b=state.photoB||dates.at(-1);
 const angleNames={front:'Frontal',side:'Lateral',back:'Costas'},choice=Object.fromEntries(dates.map(x=>[x,dateText(x)]));
 return title('Fotografias de evolução','Armazenamento privado neste dispositivo.')
  +group('Adicionar fotografia','<form data-form="photo">'+fdate('Data','day',dayKey())+select('Posição','angle',angleNames,'front')+num('Peso na ocasião (kg) · opcional','weight',null,500,.01,1)+field('Fotografia','photo','','type="file" accept="image/png,image/jpeg,image/webp" required')+area('Observações','note')+submit('Salvar fotografia')+'</form>')
  +(dates.length?group('Comparar datas','<form data-form="compare-photo"><div class="field-grid">'+select('Primeira data','a',choice,a)+select('Segunda data','b',choice,b)+'</div>'+submit('Comparar')+'</form>'
   +Object.entries(angleNames).map(([angle,label])=>'<h3>'+label+'</h3><div class="photo-pair">'+[a,b].map(d=>{
    const p=data.photos.find(r=>r.day===d&&r.angle===angle);
    return p?'<figure><img loading="lazy" src="'+esc(p.image)+'" alt="'+label+' · '+dateText(d)+'"><figcaption>'+dateText(d)+(p.weight!=null?' · '+number(p.weight)+' kg':'')+(p.note?'<p>'+esc(p.note)+'</p>':'')+'<div class="actions">'+btn('Baixar','photo-download','quiet',{id:p.id})+btn('Excluir','delete','danger',{store:'photos',id:p.id})+'</div></figcaption></figure>':'<div class="empty">'+dateText(d)+'<p>Sem foto</p></div>';
   }).join('')+'</div>').join('')):empty('As fotografias que você adicionar aparecerão aqui.'));
}
export function runningScreen(data){
 const v=data.prefs,stage=v.runStage;
 return title('Corrida','Progressão por etapas com confirmação manual.')
  +(!v.runUnlocked?'<div class="alert"><p>Corrida prescrita desabilitada. Confirme a orientação profissional em Perfil → Cardio de sábado.</p>'+btn('Abrir perfil','nav','secondary',{to:'profile'})+'</div>':'')
  +'<form class="panel" data-form="run-stage">'+select('Etapa atual','stage',Object.fromEntries(running.map(([run,walk,cycles],i)=>[i+1,(i+1)+' · '+(i===7?'25–30 min':clock(run))+' corrida'+(walk?' / '+clock(walk)+' caminhada':'')+' × '+cycles])),stage)+opt('Executar 30 minutos na etapa 8','longRun',v.longRun)+submit('Confirmar etapa')+'</form>'
  +'<div class="actions">'+(v.runUnlocked?btn('Preparar corrida','start-run','primary',{},'play'):'')+btn('Registrar corrida já realizada','record','secondary',{kind:'run'})+'</div>';
}
