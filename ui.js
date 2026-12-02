export const esc = value => String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const paths={
 home:'<path d="m3 10 9-7 9 7v10H3z"/><path d="M9 20v-6h6v6"/>',
 weights:'<path d="M6 7v10M3 9v6m15-8v10m3-8v6M6 12h12"/>',
 trend:'<path d="M3 3v18h18M7 15l4-5 4 2 5-6"/>',
 history:'<path d="M3 11a9 9 0 1 1 2.4 7M3 5v6h6m3-4v5l3 2"/>',
 user:'<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2"/>',
 calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
 check:'<path d="m5 12 4 4L19 6"/>',plus:'<path d="M12 5v14M5 12h14"/>',minus:'<path d="M5 12h14"/>',
 arrow:'<path d="m9 6 6 6-6 6"/>',back:'<path d="M20 12H4m6-6-6 6 6 6"/>',
 pause:'<path d="M9 5v14m6-14v14"/>',play:'<path d="m8 4 12 8-12 8z"/>',
 activity:'<path d="M3 12h4l3-8 4 16 3-8h4"/>',bike:'<circle cx="6" cy="17" r="4"/><circle cx="18" cy="17" r="4"/><path d="m6 17 5-10 7 10M9 7h5m1-3h3"/>',
 moon:'<path d="M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11Z"/>',
 settings:'<path d="M4 7h16M4 17h16m-10-13v6m4 4v6"/>',
 more:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>'
};
export const icon = (name,size=22) => '<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(paths[name]||paths.activity)+'</svg>';
export function btn(label,act,cls='primary',data={},symbol=''){
 const iconOnly=cls.split(' ').includes('icon-only');
 const attrs=Object.entries(data).map(([k,v])=>'data-'+k+'="'+esc(v)+'"').join(' ');
 return '<button type="button" class="'+cls+'" data-act="'+act+'" '+attrs
  +(iconOnly?' aria-label="'+esc(label)+'" title="'+esc(label)+'"':'')+'>'+(symbol?icon(symbol):'')+(iconOnly?'':esc(label))+'</button>';
}
export const field = (label,name,value='',attrs='') => '<label>'+esc(label)+'<input name="'+esc(name)+'" value="'+esc(value)+'" '+attrs+'></label>';
export const select = (label,name,opts,value) => '<label>'+esc(label)+'<select name="'+name+'">'+Object.entries(opts).map(([v,l])=>'<option value="'+esc(v)+'" '+(String(value)===v?'selected':'')+'>'+esc(l)+'</option>').join('')+'</select></label>';
export const area = (label,name,value='')=>'<label>'+esc(label)+'<textarea name="'+name+'" maxlength="4000" rows="3">'+esc(value)+'</textarea></label>';
export const opt = (label,name,checked) => '<label class="toggle"><span>'+esc(label)+'</span><input type="checkbox" name="'+name+'" '+(checked?'checked':'')+'></label>';
export const num = (label,name,value,max=999,step=1,min=0) => field(label,name,value,'type="number" min="'+min+'" max="'+max+'" step="'+step+'" inputmode="'+(step===1?'numeric':'decimal')+'"');
export const empty = text => '<div class="empty">'+icon('activity',26)+'<p>'+esc(text)+'</p></div>';
export const clock = sec => {
 let n=Math.max(0,Math.floor(sec||0));
 const seconds=n%60,minutes=Math.floor(n/60);
 return String(minutes).padStart(2,'0')+':'+String(seconds).padStart(2,'0');
};

export function chart(points,key,unit,label){
 const series=[...points].sort((a,b)=>a.day.localeCompare(b.day)||(a.when||0)-(b.when||0));
 const values=series.filter(p=>Number.isFinite(p[key]));
 if(!values.length)return empty('Nenhum registro para este filtro.');
 const bars=['sets','volume'].includes(key);
 const width=400,height=210,left=49,right=376,top=30,bottom=172;
 const numbers=values.map(p=>p[key]),min=Math.min(...numbers),max=Math.max(...numbers);
 const gap=Math.max(1,max-min);
 const scale=10**Math.floor(Math.log10(gap/4));
 const step=Math.max(['sets','maxReps','bestReps','reps'].includes(key)?1:.1,[1,2,2.5,5,10].map(x=>x*scale).find(x=>x>=gap/4)||gap);
 const low=bars?0:Math.max(0,Math.floor((min-gap*.06)/step)*step);
 const high=Math.max(low+step,Math.ceil((max+gap*.06)/step)*step);
 const y=v=>bottom-(bottom-top)*(v-low)/(high-low);
 const timestamp=p=>p.when||Date.parse(p.day+'T12:00:00Z');
 const start=timestamp(series[0]),end=timestamp(series.at(-1));
 const x=p=>start===end?(series.length===1?(left+right)/2:left+(right-left)*series.indexOf(p)/(series.length-1)):left+(right-left)*(timestamp(p)-start)/(end-start);
 const fmt=n=>n.toLocaleString('pt-BR',{maximumFractionDigits:1});
 const short=day=>day.slice(5).split('-').reverse().join('/');
 const full=day=>day.split('-').reverse().join('/');
 const detail=p=>full(p.day)+(series.filter(x=>x.day===p.day).length>1?' · sessão '+(series.filter(x=>x.day===p.day).indexOf(p)+1):'')+' · '+fmt(p[key])+' '+unit+(p.complete===false?' · parcial':'');
 const gridCount=bars?4:Math.min(4,Math.max(1,Math.round((high-low)/step)));
 const grid=Array.from({length:gridCount+1},(_,i)=>{
  const v=low+(high-low)*i/gridCount;
  return '<path class="gridline" d="M'+left+' '+y(v)+'H'+right+'"/><text x="'+(left-7)+'" y="'+(y(v)+4)+'" text-anchor="end">'+(v>=10000?fmt(v/1000)+'k':fmt(v))+'</text>';
 });
 let connected=false;
 const line=series.map(p=>{if(!Number.isFinite(p[key])){connected=false;return '';}const segment=(connected?'L':'M')+x(p)+' '+y(p[key]);connected=true;return segment;}).join(' ');
 const shade=!bars&&values.length>1&&values.length===series.length?'<path class="chart-area" d="'+line+' L'+x(values.at(-1))+' '+bottom+' H'+x(values[0])+' Z"/>':'';
 const barWidth=Math.min(20,(right-left)/Math.max(1,series.length)*.6);
 const dots=values.map((p,i)=>'<g tabindex="0" role="button" aria-pressed="'+(i===values.length-1)+'" aria-label="'+esc(detail(p))+'" data-act="chart" data-value="'+esc(detail(p))+'">'+(bars?'<rect class="chart-bar" x="'+(x(p)-barWidth/2)+'" y="'+y(p[key])+'" width="'+barWidth+'" height="'+Math.max(1,bottom-y(p[key]))+'" rx="3"/>':'')+'<circle class="chart-hit" cx="'+x(p)+'" cy="'+y(p[key])+'" r="16"/><circle class="chart-dot" cx="'+x(p)+'" cy="'+y(p[key])+'" r="4"/></g>');
 const ticks=values.length===1?[0]:[0,values.length-1];
 const dates=ticks.map(i=>'<text x="'+x(values[i])+'" y="198" text-anchor="middle">'+short(values[i].day)+'</text>');
 return '<div class="chart-wrap"><svg class="chart" viewBox="0 0 '+width+' '+height+'" aria-label="'+esc(label)+'"><text x="'+left+'" y="16">'+esc(unit)+'</text>'+grid.join('')+shade+(bars?'':'<path class="chart-line" d="'+line+'"/>')+dots.join('')+dates.join('')+'</svg><output class="chart-value" aria-live="polite">'+esc(detail(values.at(-1)))+'</output>'+(values.length===1?'<p class="chart-note">Primeiro registro. A comparação aparece após outra sessão.</p>':'')+(values.length<series.length?'<p class="chart-note">Há sessões sem esta medida. Os dados ausentes não são tratados como zero.</p>':'')+'<details><summary>Ver valores</summary><ul>'+values.map(p=>'<li>'+esc(detail(p))+'</li>').join('')+'</ul></details></div>';
}
