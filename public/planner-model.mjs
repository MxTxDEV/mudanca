// Pure helpers for shared schedules and the personal planner.
export const weekdays=['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'];
export const lifeAreas=['Saúde','Finanças','Carreira','Estudos','Relacionamentos','Lazer','Casa','Bem-estar'];
export const plannerDefaults={waterGoal:null,pagesGoal:null};
export const dayIndex=d=>new Date(d+'T12:00:00Z').getUTCDay();
export function isPlanned(a,d){return !a.archived&&d>=a.date&&(a.repeat==='once'?a.date===d:a.repeat==='weekly'?(a.weekdays??[]).includes(dayIndex(d)):a.repeat==='daily')}
export function sortSchedule(rows){return [...rows].sort((a,b)=>(a.time||'99:99').localeCompare(b.time||'99:99')||a.title.localeCompare(b.title,'pt-BR'))}
export function streak(actions,checks,date,shift){const set=new Set(checks.filter(c=>c.done).map(c=>c.actionId+'|'+c.date));let streak=0;for(let i=0;i<366;i++){const d=shift(date,-i),p=actions.filter(a=>isPlanned(a,d));if(!p.length||!p.every(a=>set.has(a.id+'|'+d)))break;streak++}return streak}
const normalize=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const names={domingo:0,dom:0,segunda:1,seg:1,'segunda-feira':1,terca:2,ter:2,'terca-feira':2,quarta:3,qua:3,'quarta-feira':3,quinta:4,qui:4,'quinta-feira':4,sexta:5,sex:5,'sexta-feira':5,sabado:6,sab:6};
function addDays(d,n){const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)}
export function captureLines(value,base){
 return String(value).split(/\r?\n/).map(x=>x.trim()).filter(Boolean).slice(0,25).map(raw=>{
  const s=normalize(raw),m=s.match(/(?:^|\s)([01]?\d|2[0-3])(?::([0-5]\d)|h([0-5]\d)?)(?=\s|$)/);
  let time=m?String(Number(m[1])).padStart(2,'0')+':'+(m[2]??m[3]??'00'):'';
  let date=null,repeat='once',days=[];
  if(/\bamanha\b/.test(s))date=addDays(base,1);else if(/\bhoje\b/.test(s))date=base;
  const iso=s.match(/\b(20\d{2}-\d{2}-\d{2})\b/);if(iso){const d=new Date(iso[1]+'T12:00:00Z');if(!Number.isNaN(+d)&&d.toISOString().slice(0,10)===iso[1])date=iso[1]}
  const short=s.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(20\d{2}))?\b/);if(short){let y=Number(short[3]??base.slice(0,4)),d=y+'-'+short[2].padStart(2,'0')+'-'+short[1].padStart(2,'0');let dt=new Date(d+'T12:00:00Z');if(!Number.isNaN(+dt)&&dt.toISOString().slice(0,10)===d){if(!short[3]&&d<base){const next=(y+1)+d.slice(4),nd=new Date(next+'T12:00:00Z');if(!Number.isNaN(+nd)&&nd.toISOString().slice(0,10)===next)d=next}date=d}}
  const found=Object.keys(names).filter(x=>new RegExp('(?:^|\\s)'+x+'(?=\\s|$)').test(s));days=[...new Set(found.map(x=>names[x]))].sort();
  if(/\b(todo dia|todos os dias|diariamente)\b/.test(s)){repeat='daily';date=date??base;days=[]}
  else if(days.length&&/\b(toda|todo|todas|todos|sempre)\b/.test(s)){repeat='weekly';date=date??addDays(base,Math.min(...days.map(i=>(i-dayIndex(base)+7)%7)))}
  else if(days.length&&!date){date=addDays(base,(days[0]-dayIndex(base)+7)%7);days=[]}
  if(time&&!date)date=base;
  return {title:raw.slice(0,120),date,time,repeat,weekdays:repeat==='weekly'?days:[],target:date?'agenda':'inbox'};
 })
}
export function sleepMinutes(h){if(!h?.bedtime||!h?.wake)return null;const m=x=>Number(x.slice(0,2))*60+Number(x.slice(3));return (m(h.wake)-m(h.bedtime)+1440)%1440}
