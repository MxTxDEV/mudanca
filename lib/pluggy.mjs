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
export const publicBank=s=>({connected:!!s.banking?.clientSecret,from:s.banking?.coverage?.requestedFrom??s.banking?.from??null,coverage:s.banking?.coverage??null,items:s.banking?.items??[],lastSync:s.banking?.lastSync??null,lastAttempt:s.banking?.lastAttempt??null,status:s.banking?.status??'disconnected',failedCount:s.banking?.failedCount??0,accounts:s.banking?.accounts??[],investmentGroups:s.banking?.investmentGroups??[],loanGroups:s.banking?.loanGroups??[]});
const key=(...p)=>createHash('sha256').update(p.join('|')).digest('hex');
const cents=v=>Number.isFinite(v)&&Math.abs(v)<=1e9?Math.round(v*100):null;
const validDay=v=>{const d=String(v??'').slice(0,10);return /^20\d\d-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d?d:null};
const count=v=>Number.isInteger(v)&&v>=0&&v<=100000?v:null;
const nonneg=v=>{const n=cents(v);return n!==null&&n>=0?n:null};
const fold=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const monthIndex=d=>Number(d.slice(0,4))*12+Number(d.slice(5,7));
const dateNext=(d,step)=>{const v=new Date(d+'T12:00:00Z'),day=v.getUTCDate();v.setUTCDate(1);v.setUTCMonth(v.getUTCMonth()+step);const last=new Date(Date.UTC(v.getUTCFullYear(),v.getUTCMonth()+1,0)).getUTCDate();v.setUTCDate(Math.min(last,day));return v.toISOString().slice(0,10)};

export function normalizeLoan(l,now=localDay()){
 if(l.currencyCode&&l.currencyCode!=='BRL')return null;
 const inst=l.installments??{},pay=l.payments??{};
 const rates=Array.isArray(l.interestRates)?l.interestRates.filter(x=>Number.isFinite(x.preFixedRate)).slice(0,5).map(x=>({rate:x.preFixedRate,period:clean(x.taxPeriodicity,20),type:clean(x.taxType,20)})):[];
 const paymentRows=Array.isArray(pay.releases)?pay.releases.filter(p=>!p.currencyCode||p.currencyCode==='BRL').map(p=>({date:validDay(p.paidDate),amount:nonneg(p.paidAmount),extra:!!p.isOverParcelPayment})).filter(p=>p.date&&p.amount!==null).sort((a,b)=>b.date.localeCompare(a.date)):[];
 const payments=paymentRows.slice(0,240),paymentsTruncated=paymentRows.length>payments.length;
 const balloonPayments=(Array.isArray(inst.balloonPayments)?inst.balloonPayments:[]).filter(p=>!p.amount?.currencyCode||p.amount.currencyCode==='BRL').map(p=>({date:validDay(p.dueDate),amount:nonneg(p.amount?.value)})).filter(p=>p.date&&p.amount!==null).sort((a,b)=>a.date.localeCompare(b.date));
 const firstDue=validDay(l.firstInstallmentDueDate),endDue=validDay(l.dueDate),paid=count(inst.paidInstallments),total=count(inst.totalNumberOfInstallments),period=clean(l.installmentPeriodicity,30);
 // Open Finance does not report a regular installment schedule/amount. A prior
 // regular payment is historical evidence, never an exact future payment.
 const lastRegular=payments.find(p=>!p.extra&&p.amount>0)??null;
 const estimatedNextDue=firstDue&&paid!==null&&period==='MONTHLY'&&paid<1200&&(total===null||paid<total)?dateNext(firstDue,paid):null;
 const nextBalloon=balloonPayments.find(p=>p.date>=now)??null;
 return {name:clean(l.productName,100)||'Operação de crédito',kind:clean(l.kind??l.type,40),contractDate:validDay(l.contractDate),firstDue,endDue,contractAmount:nonneg(l.contractAmount),outstanding:nonneg(pay.contractOutstandingBalance),cet:Number.isFinite(l.CET)?l.CET:null,period,paid,due:count(inst.dueInstallments),overdue:count(inst.pastDueInstallments),total,remainingPeriod:count(inst.contractRemainingNumber),remainingPeriodType:clean(inst.typeContractRemaining,30),rates,payments,paymentsTruncated,balloonPayments,lastRegularPayment:lastRegular,estimatedInstallment:lastRegular?.amount??null,estimatedNextDue:estimatedNextDue&&(!endDue||estimatedNextDue<=endDue)?estimatedNextDue:null,nextBalloon,date:validDay(l.date)};
}
export function normalizeBill(b){
 const due=validDay(b.dueDate),amount=cents(b.totalAmount);
 if(!due||amount===null||b.totalAmountCurrencyCode&&b.totalAmountCurrencyCode!=='BRL')return null;
 const payments=Array.isArray(b.payments)?b.payments.filter(p=>!p.currencyCode||p.currencyCode==='BRL').map(p=>({date:validDay(p.paymentDate),amount:nonneg(p.amount),type:clean(p.valueType,40),method:clean(p.paymentMode,30)})).filter(p=>p.amount!==null):null;
 const actualCharges=new Set(['LATE_PAYMENT_REMUNERATIVE_INTEREST','LATE_PAYMENT_FEE','LATE_PAYMENT_INTEREST','IOF']);
 const charges=Array.isArray(b.financeCharges)?b.financeCharges.filter(x=>(!x.currencyCode||x.currencyCode==='BRL')&&actualCharges.has(x.type)).map(x=>nonneg(x.amount)).filter(x=>x!==null):null;
 return {id:uuid.test(b.id??'')?key(b.id):null,due,closing:validDay(b.billClosingDate),amount,minimum:nonneg(b.minimumPaymentAmount),reportedPayments:payments===null?null:payments.reduce((sum,v)=>sum+v.amount,0),payments:payments??[],financeCharges:charges===null?null:charges.reduce((sum,v)=>sum+v,0),paymentStatus:'unknown',remaining:null};
}
export function reconcileBills(bills){
 // Pluggy documents that the following billing cycle reports payments for the
 // previous bill. Never use same-cycle sums or declare a past-due date unpaid.
 const sorted=bills.slice().sort((a,b)=>a.due.localeCompare(b.due));
 return sorted.map((b,i)=>{
  const next=sorted[i+1];
  if(b.amount<=0)return {...b,paymentStatus:'settled',remaining:0};
  if(next&&monthIndex(next.due)-monthIndex(b.due)===1&&next.reportedPayments!==null&&next.financeCharges!==null&&next.reportedPayments>=b.amount+next.financeCharges)
   return {...b,paymentStatus:'settled',remaining:0,paymentEvidence:'next-cycle'};
  return b;
 }).reverse();
}
export function classifyTransaction(t){
 const category=clean(t.category,60),mc=clean(t.merchant?.category,60);
 const receiver=t.type==='DEBIT'&&t.paymentData?.receiver?.documentNumber?.type==='CNPJ'?t.paymentData.receiver.name:null;
 const merchant=clean(t.merchant?.name??t.merchant?.businessName??receiver,100),title=clean(t.description,100);
 const label=fold([merchant,mc,title,category].join(' ')),cat=fold(category),op=String(t.operationType??'').toUpperCase();
 // Specific merchant names supplement the provider category without
 // sending personally identifiable information to another service.
 const rules=[
  [/padaria|panificadora|cafeteria|lanchonete|restaurante|pizzaria|hamburguer|pastelaria|acai|sorveteria|ifood|restaurant|fast food|eating out/,'Lanches e refeições fora'],
  [/supermercado|hipermercado|mercearia|hortifruti|acougue|grocer/,'Supermercado'],
  [/elevenlabs|claude\.ai|anthropic|openai|chatgpt|youtube\s*premium|google\s*youtube|google\*youtube|icloud|hostinger|vercel|netflix|spotify|github|digital services|video streaming/,'Assinaturas digitais'],
  [/\bvivo\b|\bclaro\b|\btim\b|internet|telecom/,'Internet e telefone'],
  [/farmacia|drogaria|hospital|clinica|healthcare|pharmacy/,'Saúde'],
  [/posto\s|combustivel|gasolina|diesel|fuel|gas station/,'Combustível'],
  [/academia|gym|fitness/,'Academia'],
  [/transporte|transport|uber|99\s*app/,'Transporte'],
  [/livraria|livros|educacao|education/,'Educação']
 ];
 const match=rules.find(([re])=>re.test(label)&&!(/transfer - internal|same person transfer|transferencia interna|pagamento de fatura|credit card payment/.test(cat)||op==='PAGAMENTO_FATURA'));
 return {category:match?.[1]||category||mc||'A classificar',categorySource:match?'merchant-rule':category||mc?'provider':'unclassified',merchant,merchantCategory:mc,bankCategory:category,categoryId:clean(t.categoryId,24)};
}
export function normalizeTransaction(t,a){
 const foreign=(t.currencyCode??a.currencyCode??'BRL')!=='BRL';
 if(!uuid.test(t.id??'')||t.accountId!==a.id||!['DEBIT','CREDIT'].includes(t.type)||!Number.isFinite(t.amount)||t.amount===0||(foreign&&(!Number.isFinite(t.amountInAccountCurrency)||(a.currencyCode??'BRL')!=='BRL')))return null;
 const day=validDay(t.date);if(!day)return null;
 const amount=Math.round(Math.abs(foreign?t.amountInAccountCurrency:t.amount)*100);if(amount<1||amount>100_000_000_000)return null;
 const info=classifyTransaction(t),cat=fold(info.bankCategory),description=fold(t.description),op=clean(t.operationType,50);
 const isCard=a.type==='CREDIT'&&(!a.subtype||a.subtype==='CREDIT_CARD');
 const isLoan=a.type==='CREDIT'&&!isCard;
 const payment=op==='PAGAMENTO_FATURA'||(isCard&&t.type==='CREDIT'&&op==='PAGAMENTO')||/^(credit card payment|pagamento de fatura|pagamento da fatura)$/.test(cat)||/^(pagamento (de |da )?fatura)(\s|$)/.test(description)||isCard&&/^pagamento recebido(\s|$)/.test(description);
 const internal=/^(transfer - internal|same person transfer|transferencia interna)$/.test(cat);
 const invested=/^(automatic investment|fixed income investment|fixed income|mutual funds|variable income|margin|pension|investments|investimento|aplicacao financeira)$/.test(cat)||/^(aplicacao (em |de )?(cdb|rdb|tesouro|fundo|financeira)|deposito em cofrinho|guardar (no |em )?cofrinho|resgate (de |do |da |em )?(cdb|rdb|tesouro|fundo|cofrinho|aplicacao)|resgate de investimento)\b/.test(description)||['RESGATE_APLIC_FINANCEIRA','RENDIMENTO_APLIC_FINANCEIRA'].includes(op);
 const investmentDirection=invested?(op==='RENDIMENTO_APLIC_FINANCEIRA'?'income':t.type==='DEBIT'?'deposit':'withdrawal'):null;
 const creditDrawn=!isCard&&!isLoan&&t.type==='CREDIT'&&op==='OPERACAO_CREDITO';
 const refund=isCard&&t.type==='CREDIT'&&(['ESTORNO','CASHBACK'].includes(op)||/estorno|refund|cashback/.test(description));
 const excluded=payment||internal||invested||creditDrawn||isLoan||isCard&&t.type==='CREDIT'&&!refund;
 const pending=t.status==='PENDING';
 const row={id:'pg_'+key(a.id,t.id),source:'pluggy',accountKey:key(a.id),account:clean(a.label,100),date:day,type:t.type==='DEBIT'?'expense':'income',amount,title:clean(t.description,100)||info.merchant||'Movimentação bancária',category:info.category,reason:'',excluded,pending,card:isCard,automaticExcluded:excluded,installment:Number.isInteger(t.creditCardMetadata?.installmentNumber)&&t.creditCardMetadata.installmentNumber>0?t.creditCardMetadata.installmentNumber:null,installments:Number.isInteger(t.creditCardMetadata?.totalInstallments)&&t.creditCardMetadata.totalInstallments>0?t.creditCardMetadata.totalInstallments:null,categorySource:info.categorySource};
 if(info.merchant)row.merchant=info.merchant;if(info.merchantCategory)row.merchantCategory=info.merchantCategory;if(info.bankCategory&&info.bankCategory!==info.category)row.bankCategory=info.bankCategory;if(info.categoryId)row.categoryId=info.categoryId;if(op)row.operationType=op;
 if(uuid.test(t.creditCardMetadata?.billId??''))row.billId=key(t.creditCardMetadata.billId);
 if(Number.isInteger(t.creditCardMetadata?.payeeMCC))row.mcc=t.creditCardMetadata.payeeMCC;
 if(validDay(t.creditCardMetadata?.purchaseDate))row.purchaseDate=validDay(t.creditCardMetadata.purchaseDate);
 if(investmentDirection){row.investmentTransfer=true;row.investmentDirection=investmentDirection;}
 if(payment)row.exclusionReason='bill-payment';else if(internal)row.exclusionReason='internal-transfer';else if(invested)row.exclusionReason='investment-transfer';else if(creditDrawn||isLoan)row.exclusionReason='credit-operation';
 if(foreign){row.originalCurrency=clean(t.currencyCode,3);row.originalAmount=cents(Math.abs(t.amount));}
 return row;
}
export function normalizeInvestmentTransaction(p,t){
 const date=validDay(t.date),type=clean(t.type,30),amount=nonneg(Number.isFinite(t.amount)?Math.abs(t.amount):Number.isFinite(t.netAmount)?Math.abs(t.netAmount):null);
 if(!uuid.test(t.id??'')||!date||amount===null||amount===0||t.currencyCode&&t.currencyCode!=='BRL'||!['BUY','SELL','TAX','TRANSFER','INTEREST','AMORTIZATION'].includes(type))return null;
 return {id:'pi_'+key(p.id,t.id),date,type,amount,name:clean(p.name,120)||'Investimento',direction:type==='BUY'?'deposit':type==='SELL'?'withdrawal':type==='INTEREST'?'income':type==='TAX'?'tax':type==='AMORTIZATION'?'amortization':'transfer'};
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
 // Re-read the complete available historical window, not just the last 90
 // days, because late-settled transactions and old categories can change.
 const from=offset(now,-365),future=offset(now,365);
 const PAGES=20;
 const allPages=async(path,params,max=3000)=>{
  const out=[];let totalPages=1;
  for(let page=1;page<=totalPages;page++){
   if(page>PAGES)throw error(413,'Limite seguro de páginas atingido; dados anteriores preservados.');
   const data=await get(path+'?'+new URLSearchParams({...params,pageSize:100,page}));
   if(!Array.isArray(data.results)||data.page!=null&&data.page!==page)throw error(502,'Página de dados incompleta.');
   if(data.totalPages!==undefined&&(!Number.isInteger(data.totalPages)||data.totalPages<0))throw error(502,'Paginação inválida.');
   if(data.totalPages===undefined&&data.results.length>=100)throw error(502,'Não foi possível confirmar todas as páginas.');
   totalPages=data.totalPages??1;out.push(...data.results);
   if(out.length>max)throw error(413,'Volume de dados excede o limite seguro.');
  }
  return out;
 };
 const allCursor=async(path,params,max=3000)=>{
  let query='?'+new URLSearchParams(params);const used=new Set(),out=[];
  while(query){
   if(used.size>=PAGES||used.has(query)||typeof query!=='string'||!query.startsWith('?')||query.length>16000||query.includes('#'))throw error(502,'Paginação inválida ou muito extensa.');
   // Validate the endpoint scope before forwarding an opaque cursor. Never
   // accept arbitrary URLs, changed account IDs or new date scopes.
   const q=new URLSearchParams(query);
   for(const k of ['accountId','itemId'])if(params[k]&&q.get(k)!==params[k]||!params[k]&&q.has(k))throw error(502,'Paginação fora da conexão.');
   for(const k of ['dateFrom','dateTo'])if(q.has(k)&&params[k]!==q.get(k))throw error(502,'Paginação fora do período.');
   used.add(query);
   const data=await get(path+query);
   if(!Array.isArray(data.results)||!(data.next===null||typeof data.next==='string'&&data.next))throw error(502,'Resposta incompleta da Pluggy.');
   out.push(...data.results);if(out.length>max)throw error(413,'Volume de dados excede o limite seguro.');
   query=data.next;
  }
  return out;
 };
 const seenAccounts=new Set();
 async function readItem(item){
  const itemKey=key(item),accounts=[],transactions=[],failures=[],investmentGroups=[],loanGroups=[];
  let bank='Banco conectado',meta=null;
  const fail=(part,e,accountKey)=>failures.push({itemKey,part,...(accountKey?{accountKey}:{}),message:e?.status?e.message:'Conexão indisponível.'});
  try{
   meta=await get('/items/'+encodeURIComponent(item));
   if(meta.status==='LOGIN_ERROR'||meta.status==='OUTDATED'&&meta.error||meta.executionStatus==='USER_AUTHORIZATION_EXPIRED'||meta.consentExpiresAt&&Date.parse(meta.consentExpiresAt)<Date.now())throw error(502,'Uma conexão precisa ser renovada no Passport.');
   bank=clean(meta.connector?.name,60)||bank;
  }catch(e){fail('item',e);return {accounts,transactions,failures,investmentGroups,loanGroups};}
  const lastUpdated=clean(meta.lastUpdatedAt??meta.updatedAt,30);
  let rawAccounts=[];
  try{
   rawAccounts=await allPages('/accounts',{itemId:item},60);
   if(/meu\s*pluggy|passport/i.test(bank)){
    const names=rawAccounts.map(a=>clean(a.name,100)).join(' '),brands=[[/nu pagamentos|nubank/i,'Nubank'],[/mercado pago/i,'Mercado Pago'],[/pic\s*pay/i,'PicPay'],[/sicoob/i,'Sicoob'],[/banco inter|^inter$/i,'Inter'],[/ita[uú]/i,'Itaú'],[/bradesco/i,'Bradesco'],[/santander/i,'Santander'],[/banco do brasil/i,'Banco do Brasil']];
    bank=brands.find(([pattern])=>pattern.test(names))?.[1]??bank;
   }
  }catch(e){fail('accounts',e);}
  async function readAccount(a){
   if(!uuid.test(a.id??'')||!['BANK','CREDIT'].includes(a.type)||seenAccounts.has(a.id)||a.itemId&&a.itemId!==item||a.currencyCode&&a.currencyCode!=='BRL')return;
   if(seenAccounts.size>=30){fail('accounts',error(413,'Limite seguro de contas excedido.'));return;}
   seenAccounts.add(a.id);
   const isCard=a.type==='CREDIT'&&(!a.subtype||a.subtype==='CREDIT_CARD'),label=bank+' · '+(isCard?'Cartão':a.type==='BANK'?'Conta':'Crédito')+' '+clean(a.name,50),account={...a,label};
   const record={key:key(a.id),itemKey,label,bank,type:a.type,subtype:clean(a.subtype,40)||null,balance:cents(a.balance),name:clean(a.name,50),lastUpdated:clean(a.updatedAt,30)||lastUpdated,transactionStatus:'unavailable'};
   accounts.push(record);
   const dates={dateFrom:from,dateTo:future};
   async function txRead(){
    try{
     const ts=await allCursor('/v2/transactions',{accountId:a.id,...dates});
     const rows=new Map();let skipped=0;
     for(const t of ts){const x=normalizeTransaction(t,account);if(!x){if(t?.amount!==0)skipped++;continue;}if(x.date>=from&&x.date<=future&&(x.date<=now||x.pending))rows.set(x.id,x);}
     const records=[...rows.values()];transactions.push(...records);
     const days=records.map(x=>x.date).sort();
     record.transactionStatus=skipped?'partial':'available';
     record.coverage={requestedFrom:from,requestedTo:future,through:now,earliest:days[0]??null,latest:days.at(-1)??null,count:records.length,skippedCount:skipped};
     if(skipped)fail('transactions',error(502,'Algumas movimentações não tinham moeda em reais ou dados suficientes.'),record.key);
    }catch(e){fail('transactions',e,record.key);}
   }
   async function accountDetails(){
    if(a.type==='BANK'){
     let bd=a.bankData??{};
     if(bd.hasReservedBalance===true&&!Array.isArray(bd.reservedBalances)){try{const detail=await get('/accounts/'+encodeURIComponent(a.id));bd=detail.bankData??bd}catch{}}
     record.reservesStatus=bd.hasReservedBalance===false?'none':Array.isArray(bd.reservedBalances)?'available':'unavailable';
     record.reserves=Array.isArray(bd.reservedBalances)?bd.reservedBalances.map(r=>{
      const amounts=Array.isArray(r.availableAmounts)?r.availableAmounts.filter(x=>!x.currencyCode||x.currencyCode==='BRL').map(x=>nonneg(x.amount)).filter(x=>x!==null):[];
      const name=clean(r.name,100)||'Saldo reservado',type=clean(r.type??r.kind,40);
      const blocked=/judicial|bloqueio|penhora|pix agendado|scheduled|court|lien/i.test(fold(name+' '+type));
      return {name,amount:amounts.length?amounts.reduce((n,x)=>n+x,0):null,...(blocked?{blocked:true}:{}),...(type?{type}:{})};
     }):[];
     if(record.reserves.length>100){record.reserves=[];record.reservesStatus='unavailable';fail('reserves',error(413,'Limite de reservas excedido.'),record.key);}
     if(Number.isFinite(bd.automaticallyInvestedBalance))record.automaticallyInvestedBalance=nonneg(bd.automaticallyInvestedBalance);
     if(Number.isFinite(bd.overdraftUsedLimit))record.overdraftUsed=nonneg(bd.overdraftUsedLimit);
    }
    if(isCard){
     const cd=a.creditData??{};Object.assign(record,{creditLimit:cents(cd.creditLimit),availableLimit:cents(cd.availableCreditLimit),due:validDay(cd.balanceDueDate),closing:validDay(cd.balanceCloseDate),minimumPayment:nonneg(cd.minimumPayment),holderType:clean(cd.holderType,30)||null,cardStatus:clean(cd.status,40)||null,bills:[],billsStatus:'unavailable'});
     try{const bills=await allPages('/bills',{accountId:a.id},120);record.bills=reconcileBills(bills.map(normalizeBill).filter(Boolean));record.billsStatus='available';}catch{}
    }
   }
   await Promise.all([txRead(),accountDetails()]);
  }
  async function investmentRead(){
   try{
    const raw=await allCursor('/v2/investments',{itemId:item},300),positions=[],movements=new Map();
    const group={itemKey,bank,status:'available',positions,transactions:[],transactionsStatus:'available',coverage:{requestedFrom:from,requestedTo:now},lastUpdated};
    const available=[];let missing=0;
    for(const p of raw){
     if(p.itemId&&p.itemId!==item||p.currencyCode&&p.currencyCode!=='BRL')continue;
     if(p.status!=='TOTAL_WITHDRAWAL')positions.push({name:clean(p.name,120)||'Investimento',type:clean(p.subtype??p.type,50),balance:nonneg(p.balance),status:clean(p.status,30),...(uuid.test(p.id??'')?{key:key(p.id)}:{}),...(validDay(p.date)?{date:validDay(p.date)}:{})});
     if(uuid.test(p.id??''))available.push(p);else missing++;
    }
    let ok=0;
    for(let i=0;i<available.length;i+=3){
     await Promise.all(available.slice(i,i+3).map(async p=>{
      try{
       const ts=await allCursor('/v2/investments/'+encodeURIComponent(p.id)+'/transactions',{dateFrom:from,dateTo:now},3000);
       const rows=ts.map(t=>normalizeInvestmentTransaction(p,t)).filter(x=>x&&x.date>=from&&x.date<=now);
       for(const t of rows)movements.set(t.id,t);ok++;
       if(rows.length!==ts.length)missing++;
      }catch{missing++;}
     }));
    }
    if(movements.size>3000){missing++;movements.clear();}
    group.transactions=[...movements.values()];
    group.transactionsStatus=missing?(ok?'partial':'unavailable'):'available';
    group.coverage.count=group.transactions.length;
    investmentGroups.push(group);
   }catch{investmentGroups.push({itemKey,bank,status:'unavailable',positions:[],transactions:[],transactionsStatus:'unavailable',lastUpdated});}
  }
  async function loanRead(){
   try{const loans=await allPages('/loans',{itemId:item},240);loanGroups.push({itemKey,bank,status:'available',loans:loans.map(x=>normalizeLoan(x,now)).filter(Boolean),lastUpdated});}
   catch{loanGroups.push({itemKey,bank,status:'unavailable',loans:[],lastUpdated});}
  }
  await Promise.all([investmentRead(),loanRead(),(async()=>{for(let i=0;i<rawAccounts.length;i+=3)await Promise.all(rawAccounts.slice(i,i+3).map(readAccount))})()]);
  if(!accounts.length&&!investmentGroups.some(g=>g.positions.length)&&!loanGroups.some(g=>g.loans.length))fail('item',error(502,'Uma conexão não retornou dados em reais. Confira no Passport.'));
  return {accounts,transactions,failures,investmentGroups,loanGroups};
 }
 const items=await Promise.all(c.items.map(readItem)),accounts=items.flatMap(x=>x.accounts),transactions=items.flatMap(x=>x.transactions),failures=items.flatMap(x=>x.failures),investmentGroups=items.flatMap(x=>x.investmentGroups),loanGroups=items.flatMap(x=>x.loanGroups);
 if(!accounts.length&&!investmentGroups.some(g=>g.positions.length)&&!loanGroups.some(g=>g.loans.length))throw error(502,failures[0]?.message??'Nenhum dado em reais retornado.');
 if(transactions.length>3000)throw error(413,'Muitas movimentações para a capacidade atual. Dados anteriores preservados.');
 return {accounts,transactions,from,to:now,failures,investmentGroups,loanGroups,coverage:{requestedFrom:from,through:now,requestedTo:future,transactionCount:transactions.length,partial:failures.length>0}};
}
export function mergeSnapshot(s,snapshot){
 const map=new Map(s.finance.map(x=>[x.id,x])),current=new Set(snapshot.transactions.map(x=>x.id)),accountKeys=new Set(snapshot.accounts.map(x=>x.key));
 const complete=new Map(snapshot.accounts.filter(a=>!a.transactionStatus||a.transactionStatus==='available').map(a=>[a.key,a.coverage??{requestedFrom:snapshot.from,requestedTo:snapshot.to}]));
 for(const [id,x] of map){
  const range=complete.get(x.accountKey);
  if(x.source==='pluggy'&&range&&x.date>=range.requestedFrom&&x.date<=range.requestedTo&&!current.has(id))map.set(id,{...x,missing:true});
 }
 let added=0;
 for(const x of snapshot.transactions){const old=map.get(x.id);
  if(!old)added++;
  map.set(x.id,{...x,category:old?.categoryEdited?old.category:x.category,categoryEdited:!!old?.categoryEdited,reason:old?.reason??'',excluded:old?.exclusionEdited?old.excluded:x.excluded,exclusionEdited:!!old?.exclusionEdited});
 }
 if(map.size>6000)throw error(413,'Limite de lançamentos atingido. Exporte seus dados e solicite ampliação.');
 s.finance=[...map.values()];
 const failed=new Set((snapshot.failures??[]).map(x=>x.itemKey)),previous=s.banking.accounts??[];
 s.banking.accounts=snapshot.accounts.map(a=>{
  const old=previous.find(x=>x.key===a.key),next={...a};
  if(a.billsStatus==='unavailable'&&old?.bills?.length){next.bills=old.bills;next.billsStatus='stale';}
  if(a.reservesStatus==='unavailable'&&old?.reserves?.length){next.reserves=old.reserves;next.reservesStatus='stale';}
  if(a.transactionStatus==='unavailable'&&old?.coverage){next.coverage=old.coverage;next.transactionStatus='stale';}
  return next;
 });
 if(failed.size)s.banking.accounts.push(...previous.filter(a=>!accountKeys.has(a.key)&&(!a.itemKey||failed.has(a.itemKey))).map(a=>({...a,stale:true,transactionStatus:'stale'})));
 if(Array.isArray(snapshot.investmentGroups)){
  const prior=s.banking.investmentGroups??[],groups=snapshot.investmentGroups.map(g=>{
   const old=prior.find(x=>x.itemKey===g.itemKey);
   if(g.status==='unavailable'&&old)return {...old,status:'stale',transactionsStatus:'stale'};
   if(!old)return g;
   const byId=new Map((old.transactions??[]).filter(t=>g.transactionsStatus!=='available'||t.date<g.coverage?.requestedFrom||t.date>g.coverage?.requestedTo).map(t=>[t.id,t]));
   for(const t of g.transactions??[])byId.set(t.id,t);
   if(byId.size>3000)throw error(413,'Limite de movimentações de investimento atingido. Dados anteriores preservados.');
   return {...g,transactions:[...byId.values()],transactionsStatus:g.transactionsStatus==='unavailable'&&byId.size?'stale':g.transactionsStatus};
  });
  groups.push(...prior.filter(g=>failed.has(g.itemKey)&&!groups.some(x=>x.itemKey===g.itemKey)).map(g=>({...g,status:'stale',transactionsStatus:'stale'})));s.banking.investmentGroups=groups;
 }
 if(Array.isArray(snapshot.loanGroups)){
  const prior=s.banking.loanGroups??[],groups=snapshot.loanGroups.map(g=>g.status==='unavailable'&&prior.find(x=>x.itemKey===g.itemKey)?.loans?.length?{...prior.find(x=>x.itemKey===g.itemKey),status:'stale'}:g);
  groups.push(...prior.filter(g=>failed.has(g.itemKey)&&!groups.some(x=>x.itemKey===g.itemKey)).map(g=>({...g,status:'stale'})));s.banking.loanGroups=groups;
 }
 s.banking.failedCount=failed.size;
 s.banking.coverage=snapshot.coverage??{requestedFrom:snapshot.from,requestedTo:snapshot.to,through:snapshot.to,transactionCount:snapshot.transactions.length,partial:!!failed.size};
 s.banking.lastSync=new Date().toISOString();s.banking.status=s.banking.failedCount?'partial':'synced';recordInvestmentSnapshot(s);
 // Keep the existing encrypted-state ceiling and leave headroom for login,
 // manual changes and the audit record instead of filling the state until a
 // successful import makes authentication impossible. Store.update is atomic.
 if(Buffer.byteLength(JSON.stringify(s))>1_400_000)throw error(413,'Capacidade segura atingida. Todo o histórico anterior foi preservado; é necessário ampliar o armazenamento.');
 return added;
}
export function bankAudit(s,action){s.audit.unshift({id:randomUUID(),at:new Date().toISOString(),action,entity:'finance',record:''});s.audit=s.audit.slice(0,1200)}

export function recordInvestmentSnapshot(s,now=new Date()){
 const banking=publicBank(s),p=portfolio(banking,s.positions??[]),day=localDay(now);
 if(!p.rows.length){if(s.investmentHistory)s.investmentHistory=s.investmentHistory.filter(x=>x.date!==day);return;}
 const date=localDay(now),sameDay=banking.lastSync&&localDay(new Date(banking.lastSync))===day;
 const item={date,at:now.toISOString(),amount:p.total,positions:p.rows.length,bankSync:banking.lastSync??null,partial:!!(banking.connected&&(!sameDay||banking.status!=='synced'||p.rows.some(x=>x.stale)||banking.investmentGroups.some(x=>x.status!=='available')))};
 s.investmentHistory=(s.investmentHistory??[]).filter(x=>x.date!==date).concat(item).sort((a,b)=>a.date.localeCompare(b.date)).slice(-730);
}
