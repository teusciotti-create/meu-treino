import {conventions,dayKey,phases,phaseSets,phaseRir,restFor} from './program.js';
import {esc,btn,field,select,num,area,opt} from './ui.js';
import {submit} from './tracking.js';
export function planForm(plan,lib,prefs){
 const ids=Object.fromEntries(Object.values(lib).map(e=>[e.id,e.name]));
 const rows=plan.rows.map(r=>exerciseRow(r,ids,prefs)).join('');
 return '<form data-form="plan-edit" data-id="'+plan.id+'">'+field('Nome','name',plan.name,'maxlength="100" required')+field('Grupos musculares','focus',plan.focus,'maxlength="200" required')+area('Observações','note',plan.note)
  +'<div data-plan-rows>'+rows+'</div>'+btn('Adicionar exercício','add-plan-row','secondary',{},'plus')+
  '<div class="actions">'+submit('Salvar na ficha permanente')+btn('Usar apenas nesta sessão','temporary-plan','secondary')+'</div></form>';
}
export function exerciseRow(r,ids,prefs){
 return '<fieldset data-plan-row><legend>Exercício</legend>'+select('Movimento','exercise',ids,r.id)
  +'<div class="field-grid">'+num('Séries','sets',r.sets,20,1,1)+num('Repetições mínimas','min',r.min)+num('Repetições máximas','max',r.max)
  +num('Descanso (s)','rest',restFor(r.rest,prefs),900)+num('Tempo por série (s) · opcional','seconds',r.seconds,3600)+'</div>'
  +area('Observação técnica','note',r.note)+'<div class="actions">'+btn('Subir','move-row','quiet',{delta:-1})+btn('Descer','move-row','quiet',{delta:1})+btn('Remover','remove-row','danger')+'</div></fieldset>';
}
export function prepareForm(plan,data){
 const phase=data.profile.phase;
 return '<p>'+esc(phases[phase])+' · RIR '+esc(phaseRir(plan,phase))+' · '+plan.rows.reduce((n,r)=>n+phaseSets(r,phase),0)+' séries previstas</p><form data-form="prepare" data-id="'+plan.id+'">'
 +plan.rows.map((r,i)=>r.alternatives?.length?select('Variação', 'alt'+i,Object.fromEntries([r.id,...r.alternatives].map(id=>[id,data.library[id].name])),r.id):'').join('')
 +opt('Incluir aquecimento', 'warm',true)+opt('Incluir 3ª série progressiva (opcional)','third',false)
 +(plan.pair&&!['adapt','deload'].includes(phase)?opt('Supersérie de braços','superset',true):'')+submit('Criar sessão');
}
export function libraryForm(lib,prefs){
 return '<p>Os exercícios reutilizam o mesmo identificador em fichas diferentes.</p><form data-form="exercise-library">'
  +field('Nome do exercício','name','','maxlength="100" required')+field('Grupo principal','muscle','','maxlength="80" required')
  +select('Convenção de carga','convention',conventions,prefs.defaultConvention)+opt('Unilateral','unilateral',false)+area('Orientação técnica','cue')
  +submit('Adicionar exercício')+'</form><details><summary>Exercícios disponíveis ('+Object.keys(lib).length+')</summary><ul>'
  +Object.values(lib).map(e=>'<li>'+esc(e.name)+' · '+esc(e.muscle)+'</li>').join('')+'</ul></details>';
}
export function sessionEditForm(s,lib){
 const ids=Object.fromEntries(Object.values(lib).map(e=>[e.id,e.name]));
 const start=s.state==='active'||s.state==='due'||(s.state==='paused'&&['active','due'].includes(s.previousState))?s.index+1:s.index;
 const rows=s.steps.slice(start).map(st=>'<fieldset data-session-row data-uid="'+esc(st.uid)+'"><legend>'+esc(st.exercise.name)+' · série '+st.set+'</legend>'
  +(Object.hasOwn(ids,st.exercise.id)?select('Substituir por','exercise',ids,st.exercise.id):'')
  +'<div class="field-grid">'+num('Descanso (s)','rest',st.rest,900)+num('Reps. mínimas','min',st.min)+num('Reps. máximas','max',st.max)+'</div>'
  +'<div class="actions">'+btn('Subir','move-row','quiet',{delta:-1})+btn('Descer','move-row','quiet',{delta:1})+btn('Remover','remove-row','danger')+'</div></fieldset>').join('');
 return '<form data-form="session-edit" data-start="'+start+'"><p>Altera as próximas etapas desta sessão. O registro das já realizadas continua disponível.</p><div>'+rows+'</div>'
  +'<details><summary>Adicionar etapa</summary>'+select('Exercício','addExercise',ids)+select('Tipo da nova etapa','addType',{extra:'Série extra',warmup:'Preparatória'},'extra')+num('Quantidade de séries','addCount','',20,1,1)+num('Descanso (s)','addRest',60,900)+'</details>'+submit('Aplicar à sessão')+'</form>';
}
