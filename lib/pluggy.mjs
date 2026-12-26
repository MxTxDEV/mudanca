import {portfolio} from '../public/financial-plan.mjs';
import {createHash,randomUUID} from 'node:crypto';
const error=(status,message)=>Object.assign(new Error(message),{status});
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const clean=(v,n)=>typeof v==='string'?v.trim().slice(0,n):'';
const localDay=(d=new Date())=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(d);
const offset=(date,n)=>{const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
export function configFrom(b){
 const clientId=clean(b?.clientId,200),clientSecret=clean(b?.clientSecret,400);
 const items=Array.isArray(b?.items)?[...new Set(b.items.map(x=>clean(x,80)))]:[];
 const from=clean(b?.from,10),now=localDay();
 if(!clientId||!clientSecret||items.length<1||items.length>5||items.some(x=>!uuid.test(x))||!/^20\d\d-\d\d-\d\d$/.test(from)||!Number.isFinite(Date.parse(from))||new Date(from).toISOString().slice(0,10)!==from||from>now||from<offset(now,-365))throw error(400,'Confira as credenciais, 1 a 5 itemIds e uma data dos últimos 365 dias.');
 return {clientId,clientSecret,items,from,version:randomUUID(),lastSync:null,lastAttempt:null,status:'ready',accounts:[]};
}
export const publicBank=s=>({connected:!!s.banking?.clientSecret,from:s.banking?.from??null,items:s.banking?.items??[],lastSync:s.banking?.lastSync??null,lastAttempt:s.banking?.lastAttempt??null,status:s.banking?.status??'disconnected',failedCount:s.banking?.failedCount??0,accounts:s.banking?.accounts??[],investmentGroups:s.banking?.investmentGroups??[],loanGroups:s.banking?.loanGroups??[]});
const key=(...p)=>createHash('sha256').update(p.join('|')).digest('hex');
const cents=v=>Number.isFinite(v)&&Math.abs(v)<=1e9?Math.round(v*100):null;
const validDay=v=>{const d=String(v??'').slice(0,10);return /^20\d\d-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d?d:null};
const count=v=>Number.isInteger(v)&&v>=0&&v<=100000?v:null;
export function normalizeLoan(l){
 if(l.currencyCode&&l.currencyCode!=='BRL')return null;
 const inst=l.installments??{},pay=l.payments??{};
 const rates=Array.isArray(l.interestRates)?l.interestRates.filter(x=>Number.isFinite(x.preFixedRate)).slice(0,5).map(x=>({rate:x.preFixedRate,period:clean(x.taxPeriodicity,20),type:clean(x.taxType,20)})):[];
 const payments=Array.isArray(pay.releases)?pay.releases.filter(p=>!p.currencyCode||p.currencyCode==='BRL').map(p=>({date:validDay(p.paidDate),amount:cents(p.paidAmount),extra:!!p.isOverParcelPayment})).filter(p=>p.date&&p.amount!==null).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,12):[];
 return {name:clean(l.productName,100)||'Operação de crédito',kind:clean(l.kind,40),contractDate:validDay(l.contractDate),firstDue:validDay(l.firstInstallmentDueDate),endDue:validDay(l.dueDate),contractAmount:cents(l.contractAmount),outstanding:cents(pay.contractOutstandingBalance),cet:Number.isFinite(l.CET)?l.CET:null,period:clean(l.installmentPeriodicity,30),paid:count(inst.paidInstallments),due:count(inst.dueInstallments),overdue:count(inst.pastDueInstallments),total:count(inst.totalNumberOfInstallments),rates,payments,date:validDay(l.date)};
}
export function normalizeBill(b){
 const due=validDay(b.dueDate),amount=cents(b.totalAmount);
 if(!due||amount===null||b.totalAmountCurrencyCode&&b.totalAmountCurrencyCode!=='BRL')return null;
 const payments=Array.isArray(b.payments)?b.payments.filter(p=>!p.currencyCode||p.currencyCode==='BRL').map(p=>cents(p.amount)).filter(v=>v!==null):null;
 return {due,closing:validDay(b.billClosingDate),amount,minimum:cents(b.minimumPaymentAmount),reportedPayments:payments===null?null:payments.reduce((sum,v)=>sum+v,0)};
}
export function normalizeTransaction(t,a){
 if(!uuid.test(t.id??'')||t.accountId!==a.id||!['DEBIT','CREDIT'].includes(t.type)||!Number.isFinite(t.amount)||t.amount===0||(t.currencyCode??a.currencyCode??'BRL')!=='BRL')return null;
 const day=String(t.date??'').slice(0,10);if(!/^20\d\d-\d\d-\d\d$/.test(day)||!Number.isFinite(Date.parse(day))||new Date(day).toISOString().slice(0,10)!==day)return null;
 const amount=Math.round(Math.abs(t.amount)*100);if(amount<1||amount>100_000_000_000)return null;
 const category=clean(t.category,60);
 const op=clean(t.operationType,50);
 const isCard=a.type==='CREDIT';
 const excluded=op==='PAGAMENTO_FATURA'||(isCard&&t.type==='CREDIT'&&op==='PAGAMENTO')||/^(credit card payment|transfer - internal|same person transfer|pagamento de fatura|pagamento da fatura|transferência interna)$/i.test(category)||isCard&&t.type==='CREDIT'&&!['ESTORNO','CASHBACK'].includes(op);
 const pending=t.status==='PENDING';
 return {id:'pg_'+key(a.id,t.id),source:'pluggy',accountKey:key(a.id),account:clean(a.label,100),date:day,type:t.type==='DEBIT'?'expense':'income',amount,title:clean(t.description,100)||'Movimentação bancária',category:category||'A classificar',reason:'',excluded,pending,card:isCard,automaticExcluded:excluded,installment:Number.isInteger(t.creditCardMetadata?.installmentNumber)&&t.creditCardMetadata.installmentNumber>0?t.creditCardMetadata.installmentNumber:null,installments:Number.isInteger(t.creditCardMetadata?.totalInstallments)&&t.creditCardMetadata.totalInstallments>0?t.creditCardMetadata.totalInstallments:null};
}
export async function fetchSnapshot(c,fetchFn=fetch,now=localDay()){
 const deadline=Date.now()+48000;
 const api=async(path,opts={})=>{
  const remaining=deadline-Date.now();if(remaining<500)throw error(502,'Sincronização demorou demais. Tente novamente.');
  let r;
  try{r=await fetchFn('https://api.pluggy.ai'+path,{...opts,redirect:'error',signal:AbortSignal.timeout(Math.min(8000,remaining)),headers:{'Content-Type':'application/json',...(opts.headers??{})}})}catch{throw error(502,'Não foi possível consultar a Pluggy. Tente novamente.')}
  if(!r.ok)throw error(502,r.status===401||r.status===403?'A Pluggy recusou o acesso. Confira o consentimento e as credenciais.':'A Pluggy não conseguiu fornecer os dados agora.');
  try{return await r.json()}catch{throw error(502,'Resposta inválida da Pluggy.')}
 };
 const auth=await api('/auth',{method:'POST',body:JSON.stringify({clientId:c.clientId,clientSecret:c.clientSecret})});
 if(typeof auth.apiKey!=='string'||!auth.apiKey)throw error(502,'Credencial da Pluggy inválida.');
 const get=path=>api(path,{headers:{'X-API-KEY':auth.apiKey}});
 const from=c.lastSync?([c.from,offset(now,-90)].sort().at(-1)):c.from;
 const accounts=[],transactions=[],seen=new Set,failures=[],investmentGroups=[],loanGroups=[];
 for(const item of c.items){
  const acStart=accounts.length,trStart=transactions.length;try{
  const meta=await get('/items/'+encodeURIComponent(item));
  if(meta.status==='LOGIN_ERROR'||meta.status==='OUTDATED'&&meta.error||meta.executionStatus==='USER_AUTHORIZATION_EXPIRED'||meta.consentExpiresAt&&Date.parse(meta.consentExpiresAt)<Date.now())throw error(502,'Uma conexão precisa ser renovada no Passport.');
  let bank=clean(meta.connector?.name,60)||'Banco conectado';
  const resp=await get('/accounts?itemId='+encodeURIComponent(item)+'&pageSize=500');
  if(!Array.isArray(resp.results)||resp.totalPages>1||!resp.results.length)throw error(502,'Uma conexão não retornou contas disponíveis. Confira no Passport.');
  if(/meu\s*pluggy|passport/i.test(bank)){const names=resp.results.map(a=>clean(a.name,100)).join(' ');const brands=[[/nu pagamentos|nubank/i,'Nubank'],[/mercado pago/i,'Mercado Pago'],[/pic\s*pay/i,'PicPay'],[/sicoob/i,'Sicoob'],[/banco inter|^inter$/i,'Inter'],[/ita[uú]/i,'Itaú'],[/bradesco/i,'Bradesco'],[/santander/i,'Santander'],[/banco do brasil/i,'Banco do Brasil']];bank=brands.find(([pattern])=>pattern.test(names))?.[1]??bank;}
  for(const a of resp.results){
   if(!uuid.test(a.id??'')||!['BANK','CREDIT'].includes(a.type)||seen.has(a.id)||a.currencyCode&&a.currencyCode!=='BRL')continue;
   seen.add(a.id);if(seen.size>30)throw error(413,'Muitas contas em uma sincronização.');
   const label=bank+' · '+(a.type==='CREDIT'?'Cartão':'Conta')+' '+clean(a.name,50);
   const account={...a,label};
   const record={key:key(a.id),itemKey:key(item),label,bank,type:a.type,balance:cents(a.balance),name:clean(a.name,50),lastUpdated:clean(meta.lastUpdatedAt??meta.updatedAt,30)};
   accounts.push(record);
   if(a.type==='BANK'){
    let bd=a.bankData??{};
    if(bd.hasReservedBalance===true&&!Array.isArray(bd.reservedBalances)){try{const detail=await get('/accounts/'+encodeURIComponent(a.id));bd=detail.bankData??bd}catch{}}
    record.reservesStatus=bd.hasReservedBalance===false?'none':Array.isArray(bd.reservedBalances)?'available':'unavailable';
    record.reserves=Array.isArray(bd.reservedBalances)?bd.reservedBalances.slice(0,100).map(r=>{const amounts=Array.isArray(r.availableAmounts)?r.availableAmounts.filter(x=>!x.currencyCode||x.currencyCode==='BRL').map(x=>cents(x.amount)).filter(x=>x!==null):[];return {name:clean(r.name,100)||'Saldo reservado',amount:amounts.length?amounts.reduce((n,x)=>n+x,0):null}}):[];
   }
   if(a.type==='CREDIT'){
    const cd=a.creditData??{};Object.assign(record,{creditLimit:cents(cd.creditLimit),availableLimit:cents(cd.availableCreditLimit),due:validDay(cd.balanceDueDate),closing:validDay(cd.balanceCloseDate),bills:[],billsStatus:'unavailable'});
    // Bills are an optional product. An unavailable bill must not prevent import of transactions.
    if(!a.subtype||a.subtype==='CREDIT_CARD'){try{const bills=await get('/bills?accountId='+encodeURIComponent(a.id)+'&pageSize=100');if(Array.isArray(bills.results)){record.bills=bills.results.map(normalizeBill).filter(Boolean).sort((x,y)=>y.due.localeCompare(x.due)).slice(0,12);record.billsStatus='available'}}catch{}}
   }
   let query='?'+new URLSearchParams({accountId:a.id,dateFrom:from,dateTo:now}),pages=0;
   while(query){
    if(++pages>10||!query.startsWith('?')||query.length>8000||new URLSearchParams(query).get('accountId')!==a.id)throw error(502,'Paginação da Pluggy inválida ou muito extensa.');
    const data=await get('/v2/transactions'+query);
    if(!Array.isArray(data.results)||!(data.next===null||typeof data.next==='string'))throw error(502,'Resposta incompleta da Pluggy.');
    for(const t of data.results){const x=normalizeTransaction(t,account);if(x&&x.date>=from&&x.date<=now)transactions.push(x);if(transactions.length>3000)throw error(413,'Muitas movimentações. Escolha um início mais recente.')}
    query=data.next;
   }
  }
  try{
   let query='?'+new URLSearchParams({itemId:item}),pages=0,positions=[];
   while(query){
    if(++pages>5||!query.startsWith('?')||query.length>8000||new URLSearchParams(query).get('itemId')!==item)throw error(502,'Paginação de investimentos indisponível.');
    const resp=await get('/v2/investments'+query);
    if(!Array.isArray(resp.results)||!(resp.next===null||typeof resp.next==='string'))throw error(502,'Investimentos indisponíveis.');
    for(const p of resp.results){if(p.status==='TOTAL_WITHDRAWAL'||p.currencyCode&&p.currencyCode!=='BRL')continue;positions.push({name:clean(p.name,120)||'Investimento',type:clean(p.subtype??p.type,50),balance:cents(p.balance),status:clean(p.status,30)});if(positions.length>300)throw error(413,'Muitas posições de investimento.');}
    query=resp.next;
   }
   investmentGroups.push({itemKey:key(item),bank,status:'available',positions});
  }catch{investmentGroups.push({itemKey:key(item),bank,status:'unavailable',positions:[]});}
  try{const resp=await get('/loans?itemId='+encodeURIComponent(item));if(!Array.isArray(resp.results)||resp.totalPages>1||resp.results.length>100)throw error(502,'Empréstimos indisponíveis.');loanGroups.push({itemKey:key(item),bank,status:'available',loans:resp.results.map(normalizeLoan).filter(Boolean)});}catch{loanGroups.push({itemKey:key(item),bank,status:'unavailable',loans:[]});}
  }catch(e){accounts.splice(acStart);transactions.splice(trStart);failures.push({itemKey:key(item),message:e.status?e.message:'Conexão indisponível.'});}
 }
 if(!accounts.length)throw error(502,failures[0]?.message??'Nenhuma conta em reais retornada.');
 return {accounts,transactions,from,to:now,failures,investmentGroups,loanGroups};
}
export function mergeSnapshot(s,snapshot){
 const map=new Map(s.finance.map(x=>[x.id,x])),current=new Set(snapshot.transactions.map(x=>x.id)),accountKeys=new Set(snapshot.accounts.map(x=>x.key));
 for(const [id,x] of map){if(x.source==='pluggy'&&accountKeys.has(x.accountKey)&&x.date>=snapshot.from&&x.date<=snapshot.to&&!current.has(id))map.set(id,{...x,missing:true});}
 let added=0;
 for(const x of snapshot.transactions){const old=map.get(x.id);
  if(!old)added++;
  map.set(x.id,{...x,category:old?.categoryEdited?old.category:x.category,categoryEdited:!!old?.categoryEdited,reason:old?.reason??'',excluded:old?.exclusionEdited?old.excluded:x.excluded,exclusionEdited:!!old?.exclusionEdited});
 }
 if(map.size>6000)throw error(413,'Limite de lançamentos atingido. Exporte seus dados e solicite ampliação.');
 s.finance=[...map.values()];const previous=s.banking.accounts??[];s.banking.accounts=snapshot.accounts.map(a=>{const old=s.banking.accounts?.find(x=>x.key===a.key);return a.billsStatus==='unavailable'&&old?.bills?.length?{...a,bills:old.bills,billsStatus:'stale'}:a});if(snapshot.failures?.length){const failed=new Set(snapshot.failures.map(x=>x.itemKey));s.banking.accounts.push(...previous.filter(a=>!accountKeys.has(a.key)&&(!a.itemKey||failed.has(a.itemKey))).map(a=>({...a,stale:true})));}if(Array.isArray(snapshot.investmentGroups)){
 const prior=s.banking.investmentGroups??[],groups=snapshot.investmentGroups.map(g=>g.status==='unavailable'&&prior.find(x=>x.itemKey===g.itemKey)?.positions?.length?{...prior.find(x=>x.itemKey===g.itemKey),status:'stale'}:g);
 const failed=new Set((snapshot.failures??[]).map(x=>x.itemKey));groups.push(...prior.filter(g=>failed.has(g.itemKey)&&!groups.some(x=>x.itemKey===g.itemKey)).map(g=>({...g,status:'stale'})));s.banking.investmentGroups=groups;
 }if(Array.isArray(snapshot.loanGroups)){const prior=s.banking.loanGroups??[];const groups=snapshot.loanGroups.map(g=>g.status==='unavailable'&&prior.find(x=>x.itemKey===g.itemKey)?.loans?.length?{...prior.find(x=>x.itemKey===g.itemKey),status:'stale'}:g);const failed=new Set((snapshot.failures??[]).map(x=>x.itemKey));groups.push(...prior.filter(g=>failed.has(g.itemKey)&&!groups.some(x=>x.itemKey===g.itemKey)).map(g=>({...g,status:'stale'})));s.banking.loanGroups=groups;}s.banking.failedCount=snapshot.failures?.length??0;s.banking.lastSync=new Date().toISOString();s.banking.status=s.banking.failedCount?'partial':'synced';recordInvestmentSnapshot(s);return added;
}
export function bankAudit(s,action){s.audit.unshift({id:randomUUID(),at:new Date().toISOString(),action,entity:'finance',record:''});s.audit=s.audit.slice(0,1200)}

export function recordInvestmentSnapshot(s,now=new Date()){
 const banking=publicBank(s),p=portfolio(banking,s.positions??[]),day=localDay(now);
 if(!p.rows.length){if(s.investmentHistory)s.investmentHistory=s.investmentHistory.filter(x=>x.date!==day);return;}
 const date=localDay(now),sameDay=banking.lastSync&&localDay(new Date(banking.lastSync))===day;
 const item={date,at:now.toISOString(),amount:p.total,positions:p.rows.length,bankSync:banking.lastSync??null,partial:!!(banking.connected&&(!sameDay||banking.status!=='synced'||p.rows.some(x=>x.stale)||banking.investmentGroups.some(x=>x.status!=='available')))};
 s.investmentHistory=(s.investmentHistory??[]).filter(x=>x.date!==date).concat(item).sort((a,b)=>a.date.localeCompare(b.date)).slice(-730);
}
