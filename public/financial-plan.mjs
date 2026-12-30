export const budgetKeys=['essential','snacks','optional','buffer'];
export const budgetMeta={essential:'Essenciais',snacks:'Lanches e refeições fora',optional:'Compras e lazer',buffer:'Margem para imprevistos',review:'A conferir'};
export const defaultPlan={salary:0,essential:40,snacks:5,optional:5,buffer:5,goal:10000000,monthlyTarget:0,essentialsMonthly:0};
export const normalizeCategory=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
export function budgetBucket(tx){
 const c=normalizeCategory(tx.category),t=normalizeCategory([tx.title,tx.merchant?.name??tx.merchant].filter(Boolean).join(' '));
 if(!tx.categoryEdited&&/padaria|panificadora|cafeteria|lanchonete|lanche|restaurante|pizzaria|hamburguer|pastelaria|sorveteria|ifood|mcdonald|burger king/.test(t)&&!/pagamento de fatura|transferencia interna|same person/.test(c))return 'snacks';
 if(/lanche|restaurante|alimentacao fora|eating out|restaurant|fast food/.test(c))return 'snacks';
 if(!tx.categoryEdited&&/tiktok shop|shopee|mercado livre|amazon marketplace|magazine luiza|aliexpress/.test(t))return 'optional';
 if(!tx.categoryEdited&&/supermercado|hipermercado|mercearia|hortifruti|farmacia|drogaria/.test(t))return 'essential';
 if(/assinaturas digitais/.test(c)){if(/anthropic|claude|eleven\s*labs|openai|chatgpt|hostinger|vercel|github/.test(t))return 'essential';return 'optional'}
 if(/supermercado|grocer|moradia|aluguel|energia|agua|internet|telefone|telecom|academia|gym|transport|combustivel|gas station|fuel|saude|health|farmacia|educacao|education|servicos digitais|digital services|trabalho/.test(c))return 'essential';
 if(/compras|shopping|roupa|clothing|eletronico|electronic|lazer|entertainment|casa e utilidades/.test(c))return 'optional';
 if(/imprevisto|emergencia/.test(c))return 'buffer';
 return 'review';
}
export function planFor(profile,rows,include,commitments=0){
 const p={...defaultPlan,...profile},limits={},used={essential:0,snacks:0,optional:0,buffer:0,review:0};
 for(const k of budgetKeys)limits[k]=Math.round(p.salary*p[k]/100);
 const free=p.salary-Object.values(limits).reduce((a,b)=>a+b,0);
 for(const x of rows){if(x.type==='expense'&&include(x))used[budgetBucket(x)]+=x.amount}
 const headroom=Math.max(0,free-commitments),recommended=Math.min(p.monthlyTarget,headroom);
 return {p,limits,used,free,commitments,headroom,recommended,shortfall:Math.max(0,commitments-free),over:budgetKeys.reduce((n,k)=>n+Math.max(0,used[k]-limits[k]),0)};
}
export function portfolio(banking={},manual=[]){
 const rows=[],reserveItems=new Set();
 for(const a of banking.accounts??[]){if(a.type!=='BANK')continue;for(const r of a.reserves??[]){if(r.blocked===true||!Number.isFinite(r.amount)||r.amount<0)continue;rows.push({name:r.name,bank:a.bank??a.label,amount:r.amount,kind:'Cofrinho',stale:!!a.stale});if(a.itemKey)reserveItems.add(a.itemKey);}}
 const omitted=[];
 for(const g of banking.investmentGroups??[]){for(const x of g.positions??[]){if(!Number.isFinite(x.balance)||x.balance<0)continue;const row={name:x.name,bank:g.bank,amount:x.balance,kind:'Aplicação',stale:g.status==='stale'};if(reserveItems.has(g.itemKey))omitted.push(row);else rows.push(row);}}
 for(const x of manual)rows.push({name:x.name,bank:x.bank,amount:x.amount,kind:'Manual',id:x.id,stale:false});
 return {rows,omitted,total:rows.reduce((n,x)=>n+x.amount,0)};
}
export function expectedSystems(systems,month){
 const result={gross:0,own:0,count:0,saleGross:0,saleOwn:0,saleCount:0};
 for(const s of systems){
  if(s.status!=='active')continue;
  const own=Math.round(s.amount*s.share/100),start=s.start?.slice(0,7);
  if(s.kind==='sale'){if(start===month){result.saleGross+=s.amount;result.saleOwn+=own;result.saleCount++}}
  else if(!start||start<=month){result.gross+=s.amount;result.own+=own;result.count++}
 }
 return result;
}

export const validMonth=m=>typeof m==='string'&&/^20[2-4]\d-(0[1-9]|1[0-2])$/.test(m);
export function moveMonth(month,delta){
 if(!validMonth(month)||!Number.isInteger(delta))return null;
 const [y,m]=month.split('-').map(Number),index=y*12+m-1+delta;
 const next=String(Math.floor(index/12))+'-'+String((index%12+12)%12+1).padStart(2,'0');
 return validMonth(next)?next:null;
}
export function systemYear(systems,year){
 const y=String(year);if(!/^20[2-4]\d$/.test(y))return [];
 return Array.from({length:12},(_,i)=>{const m=y+'-'+String(i+1).padStart(2,'0');return {month:m,...expectedSystems(systems,m)}});
}
export function systemsInMonth(systems,month,all=false){
 return all?systems:systems.filter(x=>x.kind==='sale'?x.start?.slice(0,7)===month:!x.start||x.start.slice(0,7)<=month);
}

export const paymentMethods={cash:'Dinheiro físico',pix:'Pix',debit:'Débito',credit:'Crédito',other:'Outro / não informado'};
export function financeSeries(rows,months,include){
 return months.map(month=>{const record={month,income:0,expense:0,creditRefund:0,count:0};for(const x of rows){if(!x.date.startsWith(month)||!include(x))continue;record.count++;if(x.type==='expense')record.expense+=x.amount;else if(x.card)record.creditRefund+=x.amount;else record.income+=x.amount}return record;});
}
export function expenseGroups(rows,include,label=x=>x.category){
 const groups=new Map;for(const row of rows){if(row.type!=='expense'||!include(row))continue;const key=label(row);groups.set(key,(groups.get(key)??0)+row.amount)}return [...groups].sort((a,b)=>b[1]-a[1]);
}
export function lastMonths(month,count=6){if(!validMonth(month))return [];return Array.from({length:count},(_,i)=>moveMonth(month,i-count+1)).filter(Boolean)}

export function dailyRevenueForecast(systems,day){
 const m=day.slice(0,7),d=Number(day.slice(-2));if(!validMonth(m)||!/^\d{4}-\d{2}-\d{2}$/.test(day))return [];
 const last=new Date(Date.UTC(Number(m.slice(0,4)),Number(m.slice(5)),0)).getUTCDate();
 return systems.filter(x=>x.status==='active'&&(x.kind==='sale'?x.start===day:(!x.start||x.start<=day)&&Math.min(x.day,last)===d)).map(x=>({...x,own:Math.round(x.amount*x.share/100)}));
}
export function dailyMoney(rows,day,include){
 const valid=rows.filter(x=>x.date===day&&include(x)),result={income:0,expense:0,refund:0,cashIn:0,cashOut:0,rows:valid};
 for(const x of valid){if(x.type==='expense'){result.expense+=x.amount;if(x.method==='cash')result.cashOut+=x.amount}else if(x.card){result.refund+=x.amount}else{result.income+=x.amount;if(x.method==='cash')result.cashIn+=x.amount}}
 return result;
}

export function studyCompletion(study,checks){
 if(!study.actionId)return true;
 return checks.find(c=>c.actionId===study.actionId&&c.date===study.date)?.done??null;
}
