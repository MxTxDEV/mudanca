import {weeklyExpenseDate} from './finance-dashboard.mjs';
// Generic cash-flow market visualization. Amounts are integer centavos.

const fold=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
export function canonicalBank(value){
 const raw=String(value??'').trim(),s=fold(raw);
 if(/nubank|nu pagamentos|nu financeira/.test(s))return 'Nubank';
 if(/sicoob|siccob|sicob|cooperativa.*credito/.test(s))return 'Sicoob';
 if(/pic\s*pay/.test(s))return 'PicPay';
 if(/\binter\b|banco inter/.test(s))return 'Inter';
 if(/mercado\s*pago|mercadopago/.test(s))return 'Mercado Pago';
 return raw.split(' · ')[0]||'Outras contas';
}
const labelAccount=(a,fallback)=>canonicalBank(a?.bank??a?.label??fallback);
export function bankTransactionGroups(rows=[],accounts=[],origin='all',watchedBanks=[]){
 const preferred=watchedBanks.map(canonicalBank);
 const byKey=new Map(accounts.map(a=>[a.key,a])),groups=new Map();
 const get=bank=>{if(!groups.has(bank))groups.set(bank,{key:bank,bank,accounts:[],rows:[]});return groups.get(bank)};
 // Show common banks even without returned data; a missing connection is never a zero balance.
 if(origin==='all')for(const bank of preferred)get(bank);
 for(const a of accounts)if(origin==='all'||a.key===origin)get(labelAccount(a)).accounts.push(a);
 if(origin==='manual')get('Manual');
 for(const row of rows){
  const bank=(!row.source&&!row.accountKey)?'Manual':labelAccount(byKey.get(row.accountKey),row.bank??row.account);
  get(bank).rows.push(row);
 }
 if(!groups.size)get('Outras contas');
 const priority=bank=>{const i=preferred.indexOf(bank);return i<0?preferred.length+(bank==='Manual'?2:1):i};
 return [...groups.values()].sort((a,b)=>priority(a.bank)-priority(b.bank)||a.bank.localeCompare(b.bank,'pt-BR')).map(g=>({...g,rows:g.rows.slice().sort((a,b)=>String(b.date).localeCompare(String(a.date))||String(b.timestamp??'').localeCompare(String(a.timestamp??''))||String(a.id??'').localeCompare(String(b.id??'')))}));
}
const dateOk=d=>/^\d{4}-\d\d-\d\d$/.test(d??'')&&Number.isFinite(Date.parse(d+'T12:00:00Z'));
const valueOk=n=>Number.isSafeInteger(n)&&n>0;
const stamp=x=>typeof x.timestamp==='string'&&x.timestamp.includes('T')&&Number.isFinite(Date.parse(x.timestamp))?x.timestamp:null;
const movementKey=(item,date,amount)=>[item??'',date,amount].join('|');
export function marketEvents(rows=[],banking={},day='9999-12-31',include=()=>true){
 const accounts=new Map((banking.accounts??[]).map(a=>[a.key,a])),events=[],seen=new Set(),matches=new Map();
 for(const g of banking.investmentGroups??[]){
  const investments=g.transactions??g.positions?.flatMap(p=>p.transactions??[])??[];
  for(const t of investments){
   if(!dateOk(t.date)||t.date>day||!valueOk(t.amount)||t.missing||t.pending||!(t.direction==='deposit'||['BUY','DEPOSIT','APPLICATION'].includes(t.type??t.operationType)))continue;
   const id='investment:'+(t.id??[g.itemKey,t.date,t.amount,t.name].join('|'));
   if(seen.has(id))continue;seen.add(id);
   const key=movementKey(g.itemKey,t.date,t.amount);
   matches.set(key,(matches.get(key)??0)+1);
   events.push({id,date:t.date,timestamp:stamp(t),title:t.name??t.title??'Aplicação',bank:canonicalBank(g.bank??g.label),kind:'deposit',source:'Investimentos',amount:t.amount,change:t.amount,stale:g.status==='stale'});
  }
 }
 for(const x of rows){
  const eventDate=weeklyExpenseDate(x,day);if(!dateOk(eventDate)||eventDate>day||!valueOk(x.amount)||x.missing||x.type!=='expense')continue;
  const a=accounts.get(x.accountKey),bank=(!x.source&&!x.accountKey)?'Manual':labelAccount(a,x.bank??x.account);
  const id='transaction:'+(x.id??[x.accountKey,x.date,x.amount,x.title].join('|'));
  if(seen.has(id))continue;seen.add(id);
  const isDeposit=x.investmentTransfer===true&&x.investmentDirection==='deposit';
  if(isDeposit){
   if(x.pending)continue;
   const key=movementKey(a?.itemKey,x.date,x.amount);
   if(a?.itemKey&&(matches.get(key)??0)>0){matches.set(key,matches.get(key)-1);continue}
   events.push({id,date:x.date,timestamp:stamp(x),title:x.title??'Aplicação',bank,kind:'deposit',source:'Movimentação bancária',amount:x.amount,change:x.amount,stale:!!a?.stale});continue;
  }
  if(x.investmentTransfer||!include({...x,date:eventDate}))continue;
  events.push({id,date:eventDate,timestamp:eventDate===x.date?stamp(x):null,title:x.title??'Despesa',bank,kind:'expense',source:x.card?'Cartão de crédito':x.method==='pix'?'Pix':x.method==='debit'?'Débito':'Movimentação',amount:x.amount,change:-x.amount,pending:!!x.pending,stale:!!a?.stale});
 }
 events.sort((a,b)=>a.date.localeCompare(b.date)||(a.timestamp&&b.timestamp?Date.parse(a.timestamp)-Date.parse(b.timestamp):a.timestamp?-1:b.timestamp?1:0)||a.id.localeCompare(b.id));
 let total=0;
 return events.map((x,index)=>{const open=total;total+=x.change;return {...x,index,open,close:total}});
}
export function candleWindow(events=[],size=70,offset=0){
 const count=events.length;
 const end=Math.max(0,count-Math.max(0,Math.min(Math.trunc(offset),Math.max(0,count-1))));
 const start=Math.max(0,end-Math.max(1,Math.trunc(size)));
 const visible=events.slice(start,end),values=visible.flatMap(x=>[x.open,x.close]);
 const min=Math.min(0,...values),max=Math.max(0,...values);
 // Magnify the selected window without using fake highs/lows or changing the baseline.
 let lo=values.length?Math.min(...values):min,hi=values.length?Math.max(...values):max;
 const padding=Math.max(100,Math.round((hi-lo)*.10));lo-=padding;hi+=padding;
 return {events:visible,start,end,count,min:lo,max:hi,previous:start>0,next:end<count};
}
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(n/100);
const axis=n=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL',notation:'compact',maximumFractionDigits:1}).format(n/100);
const realDate=e=>{if(e.timestamp){try{return new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short',timeZone:'America/Sao_Paulo'}).format(new Date(e.timestamp))}catch{}}return e.date.split('-').reverse().join('/')};
const eventInfo=e=>(e.kind==='deposit'?'Aporte':'Gasto')+' · '+realDate(e)+' · '+e.bank;
const signed=e=>(e.change>0?'+':'−')+money(e.amount);
const detail=e=>e?'<span class="pf-market-selected-kind '+e.kind+'">'+esc(eventInfo(e))+'</span><strong>'+esc(e.title)+'</strong><span class="pf-market-selected-value '+e.kind+'">'+esc(signed(e))+'</span><small>'+esc(e.source+(e.pending?' · Compra pendente':'')+(e.stale?' · Dado anterior':'')+' · Impacto acumulado: '+money(e.close))+'</small>':'<span class="small">Nenhuma movimentação elegível.</span>';
let model=[],range=70,offset=0;
function plot(w){
 const h=252,n=w.events.length,width=Math.max(320,n*15),y=value=>12+(w.max-value)/(w.max-w.min)*(h-24);
 const levels=Array.from({length:6},(_,i)=>w.max-(w.max-w.min)*i/5);
 const grid=levels.map(v=>'<line x1="0" x2="'+width+'" y1="'+y(v).toFixed(3)+'" y2="'+y(v).toFixed(3)+'" class="pf-market-gridline"/>').join('');
 const zero=w.min<=0&&w.max>=0?'<line x1="0" x2="'+width+'" y1="'+y(0).toFixed(3)+'" y2="'+y(0).toFixed(3)+'" class="pf-market-zero"/>':'';
 const slot=width/Math.max(n,1),body=Math.max(3,Math.min(11,slot*.69));
 const shapes=w.events.map((e,i)=>'<rect class="pf-market-candle '+e.kind+'" x="'+(slot*(i+.5)-body/2).toFixed(3)+'" y="'+Math.min(y(e.open),y(e.close)).toFixed(3)+'" width="'+body.toFixed(3)+'" height="'+Math.max(1,Math.abs(y(e.open)-y(e.close))).toFixed(3)+'" rx="1"/>').join('');
 const hits=w.events.map((e,i)=>'<button type="button" class="pf-market-hit" data-market-idx="'+e.index+'" style="left:'+(i*100/n)+'%;width:'+(100/n)+'%" aria-label="'+esc(eventInfo(e)+' · '+e.title+' · '+signed(e))+'"></button>').join('');
 return '<div class="pf-market-chart"><div class="pf-market-axis">'+levels.map(v=>'<span style="top:'+(y(v)*100/h).toFixed(4)+'%">'+esc(axis(v))+'</span>').join('')+'</div><div class="pf-market-pan" tabindex="0" aria-label="Percorra as velas para ver as movimentações"><div class="pf-market-plot" style="min-width:'+width+'px"><svg viewBox="0 0 '+width+' '+h+'" preserveAspectRatio="none" width="100%" height="'+h+'" aria-hidden="true">'+grid+zero+shapes+'</svg>'+hitsModel(hits)+'</div></div></div>';
}
function hitsModel(hits){return '<div class="pf-market-hits">'+hits+'</div>'}
function body(){
 const w=candleWindow(model,range,offset),last=w.events.at(-1);
 return '<div class="pf-market-toolbar"><div class="pf-market-ranges" role="group" aria-label="Quantidade de velas">'+[35,70,140].map(n=>'<button type="button" class="'+(range===n?'is-active':'')+'" aria-pressed="'+(range===n)+'" data-market-control="size" data-size="'+n+'">'+n+' velas</button>').join('')+'</div><div class="pf-market-nav"><button type="button" data-market-control="older" aria-label="Movimentações anteriores" '+(!w.previous?'disabled':'')+'>‹</button><span>'+ (w.count?(w.start+1)+'–'+w.end+' / '+w.count:'0')+'</span><button type="button" data-market-control="newer" aria-label="Movimentações recentes" '+(!w.next?'disabled':'')+'>›</button><button type="button" data-market-control="latest" '+(!w.next?'disabled':'')+'>Atual</button></div></div>'+
 '<div class="pf-market-selected" data-market-detail aria-live="polite">'+detail(last)+'</div>'+
 (w.count?plot(w):'<div class="pf-market-empty">Aguardando movimentações sincronizadas. Nenhuma vela fictícia será exibida.</div>');
}
function panEnd(){if(typeof document==='undefined')return;requestAnimationFrame(()=>{const p=document.querySelector('.pf-market-pan');if(p&&offset===0)p.scrollLeft=p.scrollWidth-p.clientWidth})}
export function renderMarketChart(rows,banking,day,include){
 model=marketEvents(rows,banking,day,include);offset=Math.min(offset,Math.max(0,model.length-1));queueMicrotask(panEnd);
 const spent=model.filter(e=>e.kind==='expense').reduce((n,e)=>n+e.amount,0),deposits=model.filter(e=>e.kind==='deposit').reduce((n,e)=>n+e.amount,0);
 const status=banking?.status==='synced'?'Dados registrados':banking?.connected?'Cobertura parcial ou anterior':'Somente dados registrados';
 return '<div class="pf-market"><div class="pf-market-summary"><div><span>Impacto acumulado registrado</span><strong>'+esc(money(deposits-spent))+'</strong></div><div><span>Despesas</span><strong class="expense">−'+esc(money(spent))+'</strong></div><div><span>Aportes identificados</span><strong class="deposit">+'+esc(money(deposits))+'</strong></div><div class="pf-market-status">'+esc(status)+'</div></div><div data-market-body>'+body()+'</div><div class="pf-market-legend"><span><i class="expense"></i> Gasto individual</span><span><i class="deposit"></i> Aporte individual</span><small>Passe o cursor ou toque em uma vela.</small></div></div><p class="small">Cada vela é uma movimentação real registrada, da abertura ao fechamento do impacto acumulado. Não é cotação, saldo bancário nem rentabilidade. Sem pavios inventados. A ordem é cronológica; quando o banco informa apenas o dia, a ordem dentro do dia é indicativa. Valores pendentes e dados anteriores são sinalizados; transferências internas, pagamentos de faturas e sobra estimada dos limites não viram velas.</p>';
}
if(typeof document!=='undefined'){
 const select=target=>{const el=target.closest?.('[data-market-idx]');if(!el)return;const e=model[Number(el.dataset.marketIdx)],panel=el.closest('.pf-market'),d=panel?.querySelector('[data-market-detail]');if(!e||!d)return;const selected=panel.querySelector('.pf-market-hit.is-selected');if(selected!==el){selected?.classList.remove('is-selected');el.classList.add('is-selected');d.innerHTML=detail(e)}};
 document.addEventListener('pointerover',e=>select(e.target));
 document.addEventListener('focusin',e=>select(e.target));
 document.addEventListener('click',e=>{const button=e.target.closest?.('[data-market-control]');if(!button){select(e.target);return}if(button.disabled)return;const ctrl=button.dataset.marketControl,w=candleWindow(model,range,offset);if(ctrl==='size'){const n=Number(button.dataset.size);if([35,70,140].includes(n))range=n}else if(ctrl==='older')offset=Math.min(Math.max(0,model.length-range),offset+range);else if(ctrl==='newer')offset=Math.max(0,offset-range);else if(ctrl==='latest')offset=0;const host=button.closest('[data-market-body]');if(host){host.innerHTML=body();panEnd()}});
}
