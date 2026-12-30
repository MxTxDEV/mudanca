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
export const publicBank=s=>({connected:!!s.banking?.clientSecret,from:s.banking?.coverage?.requestedFrom??s.banking?.from??null,coverage:s.banking?.coverage??null,items:s.banking?.items??[],lastSync:s.banking?.lastSync??null,lastAttempt:s.banking?.lastAttempt??null,status:s.banking?.status??'disconnected',failedCount:s.banking?.failedCount??0,accounts:s.banking?.accounts??[],investmentGroups:s.banking?.investmentGroups??[],loanGroups:s.banking?.loanGroups??[],connections:s.banking?.connections??[],lastError:s.banking?.lastError??null});
const key=(...p)=>createHash('sha256').update(p.join('|')).digest('hex');
const cents=v=>Number.isFinite(v)&&Math.abs(v)<=1e9?Math.round(v*100):null;
const validDay=v=>{const d=String(v??'').slice(0,10);return /^20\d\d-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d?d:null};
const count=v=>Number.isInteger(v)&&v>=0&&v<=100000?v:null;
const safeIso=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))?new Date(v).toISOString():null;
const postingTimestamp=v=>{const iso=typeof v==='string'&&v.length>10?safeIso(v):null;return iso&& !/T(?:00|03):00:00\.000Z$/.test(iso)?iso:null};
const brandPatterns=[[/\bnu\s+(pagamentos|financeira)|\bnubank\b/i,'Nubank'],[/mercado\s*pago/i,'Mercado Pago'],[/pic\s*pay/i,'PicPay'],[/sicoob|banco cooperativo do brasil|\bbancoob\b/i,'Sicoob'],[/banco\s*inter|\binter\b/i,'Inter'],[/ita[uú]/i,'Itaú'],[/bradesco/i,'Bradesco'],[/santander/i,'Santander'],[/banco do brasil/i,'Banco do Brasil']];
const brandName=text=>brandPatterns.find(([re])=>re.test(String(text??'')))?.[1]??null;
const genericConnector=v=>/meu\s*pluggy|passport|banco conectado|conexão sem nome/i.test(v??'');
const providerCode=v=>typeof v==='string'&&/^[A-Za-z0-9_:-]{1,64}$/.test(v)?v:null;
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
// Only persist financial fields needed for this personal dashboard. Never retain
// full account/card numbers, owner identifiers or payment credentials.
export function normalizeAccountDetails(a,bd=a.bankData??{}){
 if(a.type==='BANK'){
  const balance=cents(a.balance),accounting=cents(bd.closingBalance);
  return {accountingBalance:accounting,blockedBalance:accounting!==null&&balance!==null&&accounting>=balance?accounting-balance:null,
   automaticallyInvestedBalance:cents(bd.automaticallyInvestedBalance),
   overdraftContracted:nonneg(bd.overdraftContractedLimit),overdraftUsed:nonneg(bd.overdraftUsedLimit),unarrangedOverdraft:nonneg(bd.unarrangedOverdraftAmount)};
 }
 const cd=a.creditData??{},amount=(v,k)=>!v[k+'CurrencyCode']||v[k+'CurrencyCode']==='BRL'?cents(v[k]):null;
 const lines=Array.isArray(cd.disaggregatedCreditLimits)?cd.disaggregatedCreditLimits.slice(0,32).map(v=>({
  type:clean(v.creditLineLimitType,50),consolidation:clean(v.consolidationType,30),name:clean(v.lineName,50),
  limit:amount(v,'limitAmount'),available:amount(v,'availableAmount'),used:amount(v,'usedAmount'),customized:amount(v,'customizedLimitAmount'),
  flexible:typeof v.isLimitFlexible==='boolean'?v.isLimitFlexible:null
 })):[];
 return {cardBrand:clean(cd.brand,30)||null,cardLevel:clean(cd.level,30)||null,cardLastFour:/^\d{4}$/.test(String(a.number??''))?String(a.number):null,
  flexibleLimit:typeof cd.isLimitFlexible==='boolean'?cd.isLimitFlexible:null,creditLines:lines};
}
export function normalizeInvestmentPosition(p){
 return {name:clean(p.name,120)||'Investimento',type:clean(p.subtype??p.type,50),balance:nonneg(p.balance),status:clean(p.status,30),
  ...(uuid.test(p.id??'')?{key:key(p.id)}:{}),date:validDay(p.date),maturity:validDay(p.dueDate),issueDate:validDay(p.issueDate),
  issuer:clean(p.issuer,80)||null,original:nonneg(p.amountOriginal),gross:nonneg(p.amount),profit:cents(p.amountProfit),withdrawable:nonneg(p.amountWithdrawal),
  incomeTax:nonneg(p.taxes),financialTax:nonneg(p.taxes2),rate:Number.isFinite(p.rate)?p.rate:null,rateType:clean(p.rateType,20)||null,
  fixedAnnualRate:Number.isFinite(p.fixedAnnualRate)?p.fixedAnnualRate:null};
}
export function normalizeBill(b){
 const due=validDay(b.dueDate),amount=cents(b.totalAmount);
 if(!due||amount===null||b.totalAmountCurrencyCode&&b.totalAmountCurrencyCode!=='BRL')return null;
 const payments=Array.isArray(b.payments)?b.payments.filter(p=>!p.currencyCode||p.currencyCode==='BRL').map(p=>({date:validDay(p.paymentDate),amount:nonneg(p.amount),type:clean(p.valueType,40),method:clean(p.paymentMode,30)})).filter(p=>p.amount!==null):null;
 const actualCharges=new Set(['LATE_PAYMENT_REMUNERATIVE_INTEREST','LATE_PAYMENT_FEE','LATE_PAYMENT_INTEREST','IOF']);
 const charges=Array.isArray(b.financeCharges)?b.financeCharges.filter(x=>(!x.currencyCode||x.currencyCode==='BRL')&&actualCharges.has(x.type)).map(x=>nonneg(x.amount)).filter(x=>x!==null):null;
 return {id:uuid.test(b.id??'')?key(b.id):null,due,closing:validDay(b.billClosingDate),amount,minimum:nonneg(b.minimumPaymentAmount),reportedPayments:payments===null?null:payments.reduce((sum,v)=>sum+v.amount,0),payments:payments??[],allowsInstallments:typeof b.allowsInstallments==='boolean'?b.allowsInstallments:null,financeCharges:charges===null?null:charges.reduce((sum,v)=>sum+v,0),paymentStatus:'unknown',remaining:null};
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
 const ts=postingTimestamp(t.date);if(ts)row.timestamp=ts;
 if(isCard)row.method='credit';else{
  const pm=String(t.paymentData?.paymentMethod??op).toUpperCase();
  if(pm==='PIX')row.method='pix';else if(pm==='CARTAO'||pm==='DEBIT' ||pm==='DEBIT_CARD')row.method='debit';else row.method='other';
 }
 if(validDay(t.creditCardMetadata?.billPostDate))row.billPostDate=validDay(t.creditCardMetadata.billPostDate);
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
 const timestamp=postingTimestamp(t.date);
 return {id:'pi_'+key(p.id,t.id),date,...(timestamp?{timestamp}:{}),type,amount,name:clean(p.name,120)||'Investimento',direction:type==='BUY'?'deposit':type==='SELL'?'withdrawal':type==='INTEREST'?'income':type==='TAX'?'tax':type==='AMORTIZATION'?'amortization':'transfer'};
}
// Pending purchases without a linked bill are observations, not a bank bill.
// Only assign a cycle if the bank's current closing date and due date are
// consistent with an open cycle; everything else stays unassigned.
export function observedOpenCard(account,rows,now){
 const pending=rows.filter(x=>x.card&&x.pending&&!x.billId&&!x.excluded&&!x.missing&&x.date<=now);
 const net=(xs)=>xs.reduce((sum,x)=>sum+(x.type==='expense'?x.amount:-x.amount),0);
 const open=account.closing&&account.due&&account.closing>=now&&account.due>=account.closing&&account.due<=offset(account.closing,60);
 const previous=open?dateNext(account.closing,-1):null,start=previous?offset(previous,1):null;
 const cycleRows=open?pending.filter(x=>x.date>=start&&x.date<=account.closing):[];
 const cycleIds=new Set(cycleRows.map(x=>x.id)),other=pending.filter(x=>!cycleIds.has(x.id));
 return {amount:cycleRows.length?net(cycleRows):null,count:cycleRows.length,from:start,to:open?account.closing:null,due:open?account.due:null,month:open?account.due.slice(0,7):null,estimated:true,source:'pending-no-bill',unassignedAmount:other.length?net(other):null,unassignedCount:other.length};
}
export async function fetchSnapshot(c,fetchFn=fetch,now=localDay()){
 const deadline=Date.now()+48000;
 const api=async(path,opts={})=>{
  const remaining=deadline-Date.now();if(remaining<500)throw error(502,'Sincronização demorou demais. Tente novamente.');
  let r;
  try{r=await fetchFn('https://api.pluggy.ai'+path,{...opts,redirect:'error',signal:AbortSignal.timeout(Math.min(8000,remaining)),headers:{'Content-Type':'application/json',...(opts.headers??{})}})}catch{throw error(502,'Não foi possível consultar a Pluggy. Tente novamente.')}
  if(!r.ok){
   // Keep only the status and a machine-readable error code, not arbitrary
   // provider messages which may include account data.
   let code=null;try{const data=await r.json();code=providerCode(data?.codeDescription??data?.code);}catch{}
   const e=error(502,r.status===401||r.status===403?'A Pluggy recusou o acesso. Confira o consentimento e as credenciais.':r.status===429?'Limite temporário da Pluggy atingido. Tente novamente mais tarde.':'A Pluggy não conseguiu fornecer os dados agora.');
   e.code=code??'HTTP_'+r.status;throw e;
  }
  try{return await r.json()}catch{throw error(502,'Resposta inválida da Pluggy.')}
 };
 const auth=await api('/auth',{method:'POST',body:JSON.stringify({clientId:c.clientId,clientSecret:c.clientSecret})});
 if(typeof auth.apiKey!=='string'||!auth.apiKey)throw error(502,'Credencial da Pluggy inválida.');
 const get=path=>api(path,{headers:{'X-API-KEY':auth.apiKey}});
 // Re-read the complete available historical window, not just the last 90
 // days, because late-settled transactions and old categories can change.
 const from=offset(now,-365),recentFrom=offset(now,-45),historyTo=offset(recentFrom,-1),future=offset(now,365),futureFrom=offset(now,1);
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
  try{while(query){
   if(used.size>=PAGES||used.has(query)||typeof query!=='string'||!query.startsWith('?')||query.length>16000||query.includes('#'))throw error(502,'Paginação inválida ou muito extensa.');
   // Validate the endpoint scope before forwarding an opaque cursor. Never
   // accept arbitrary URLs, changed account IDs or new date scopes.
   const q=new URLSearchParams(query);
   for(const k of ['accountId','itemId'])if(params[k]&&(q.getAll(k).length!==1||q.get(k)!==params[k])||!params[k]&&q.has(k))throw error(502,'Paginação fora da conexão.');
   for(const k of ['dateFrom','dateTo'])if(q.has(k)&&params[k]!==q.get(k))throw error(502,'Paginação fora do período.');
   used.add(query);
   const data=await get(path+query);
   if(!Array.isArray(data.results)||!(data.next===null||typeof data.next==='string'&&data.next))throw error(502,'Resposta incompleta da Pluggy.');
   out.push(...data.results);if(out.length>max)throw error(413,'Volume de dados excede o limite seguro.');
   query=data.next;
  }}catch(e){e.partialRows=out.slice(0,max);throw e;}
  return out;
 };
 const historyTasks=[],futureTasks=[];
 const seenAccounts=new Set();
 async function readItem(item){
  const itemKey=key(item),accounts=[],transactions=[],failures=[],investmentGroups=[],loanGroups=[];
  const prior=c.connections?.find(x=>x.itemKey===itemKey),oldAccounts=(c.accounts??[]).filter(a=>a.itemKey===itemKey);
  let bank=prior?.bank??oldAccounts.find(a=>a.bank&&!genericConnector(a.bank))?.bank??'Conexão sem nome',meta=null;
  const diag={itemKey,bank,status:'unavailable',providerStatus:null,executionStatus:null,lastUpdated:null,consentExpiresAt:null,nextAutoSyncAt:null,products:[],resources:{status:'unknown',summary:[]},issues:[],accountCount:0,cardCount:0,transactionCount:0,latestTransaction:null,lastReadAt:new Date().toISOString()};
  const issue=(part,code,message,accountKey,critical=false)=>{
   const x={itemKey,part,code:providerCode(code)??'UNAVAILABLE',message,...(accountKey?{accountKey}:{})};
   if(diag.issues.length<30&&!diag.issues.some(y=>y.part===part&&y.code===x.code&&y.accountKey===accountKey))diag.issues.push(x);
   if(critical)failures.push(x);
  };
  const fail=(part,e,accountKey)=>issue(part,e?.code??'READ_FAILED',e?.status?e.message:'Conexão indisponível.',accountKey,true);
  const finish=()=>{diag.bank=bank;return {accounts,transactions,failures,investmentGroups,loanGroups,diag};};
  try{
   meta=await get('/items/'+encodeURIComponent(item));
   const name=clean(meta.connector?.name,60);
   if(name&&!genericConnector(name))bank=brandName(name)??name;
   else if(genericConnector(bank)&&name)bank=name;
   Object.assign(diag,{bank,providerStatus:providerCode(meta.status),executionStatus:providerCode(meta.executionStatus),lastUpdated:safeIso(meta.lastUpdatedAt),consentExpiresAt:safeIso(meta.consentExpiresAt),nextAutoSyncAt:safeIso(meta.nextAutoSyncAt),products:Array.isArray(meta.products)?meta.products.map(providerCode).filter(Boolean).slice(0,20):[],connectorProducts:Array.isArray(meta.connector?.products)?meta.connector.products.map(providerCode).filter(Boolean).slice(0,20):[],passport:genericConnector(name),hasResourcesPendingAuthorization:typeof meta.hasResourcesPendingAuthorization==='boolean'?meta.hasResourcesPendingAuthorization:null});
   const code=providerCode(meta.error?.code??meta.executionStatus);
   if(meta.status==='LOGIN_ERROR'||/AUTHORIZATION_(EXPIRED|REVOKED|NOT_GRANTED)/.test(code??'')||meta.consentExpiresAt&&Date.parse(meta.consentExpiresAt)<Date.now()){
    diag.status='needs_authorization';issue('consent',code??'CONSENT_EXPIRED','Renove ou confira a autorização no Passport e no banco.',null,true);return finish();
   }
   if(['WAITING_USER_INPUT','WAITING_USER_ACTION'].includes(meta.status)){diag.status='needs_authorization';issue('consent',code??'WAITING_USER_ACTION','A conexão aguarda uma ação sua no banco ou Passport.',null,true);return finish();}
   diag.status=meta.status==='UPDATING'?'updating':meta.status==='OUTDATED'?'stale':meta.executionStatus==='PARTIAL_SUCCESS'?'partial':'available';
   if(diag.status==='updating'||diag.status==='stale'||diag.status==='partial')issue('item',code??'SOURCE_NOT_CURRENT','O banco ainda não confirmou uma atualização completa. Os dados disponíveis serão importados.',null,true);
   if(diag.lastUpdated&&Date.now()-Date.parse(diag.lastUpdated)>36*3600000){if(diag.status==='available')diag.status='stale';issue('item','SOURCE_STALE','Os dados do banco no Pluggy têm mais de 36 horas.',null,true);}
   for(const part of ['accounts','creditCards','transactions','investments','investmentsTransactions','loans']){
    const d=meta.statusDetail?.[part];
    if(d?.isUpdated===false)issue(part,'PRODUCT_NOT_UPDATED','O Pluggy não confirmou a atualização deste produto.',null,true);
    if(Array.isArray(d?.warnings))for(const w of d.warnings.slice(0,6))issue(part,providerCode(w?.code)??'PRODUCT_WARNING','A instituição registrou um aviso de coleta; confira o produto no Passport.',null,false);
   }
  }catch(e){fail('item',e);return finish();}
  const lastUpdated=diag.lastUpdated;
  let rawAccounts=[],accountRead=false;
  try{
   rawAccounts=await allPages('/accounts',{itemId:item},60);accountRead=true;
   if(genericConnector(bank)){
    const names=rawAccounts.map(a=>brandName([a.name,a.marketingName].filter(Boolean).join(' '))).filter(Boolean),unique=[...new Set(names)];
    if(unique.length===1)bank=unique[0];
    else if(unique.length>1)issue('accounts','AMBIGUOUS_BANK','Não foi possível atribuir um nome único à conexão, usando os nomes individuais das contas.');
   }
  }catch(e){fail('accounts',e);}
  if(!accountRead)diag.status='partial';
  async function resourcesRead(){
   // A direct connection returns an empty page; a Passport proxy may not
   // expose original regulated consent resources. An absent list is unknown.
   if(!meta.resourcesCollectedAt&&!meta.hasResourcesPendingAuthorization&&!meta.connector?.isOpenFinance&&!diag.passport)return;
   try{
    const list=await allPages('/items/'+encodeURIComponent(item)+'/resources',{},500),summary=new Map();
    for(const r of list){const type=providerCode(r.type),status=providerCode(r.status);if(!type||!status)continue;const k=type+'|'+status;const row=summary.get(k)??{type,status,count:0};row.count++;summary.set(k,row);}
    const known=!!meta.resourcesCollectedAt||list.length>0;
    diag.resources={status:known?'available':'unknown',lastUpdated:safeIso(meta.resourcesCollectedAt),summary:[...summary.values()]};
    if(list.some(r=>r.status==='PENDING_AUTHORISATION'))issue('consent','PENDING_AUTHORISATION','Há produtos aguardando autorização no banco.',null,true);
   }catch{diag.resources={status:'unavailable',summary:[]};}
  }
  async function readAccount(a){
   if(!uuid.test(a.id??'')||!['BANK','CREDIT'].includes(a.type)||seenAccounts.has(a.id)||a.itemId&&a.itemId!==item||a.currencyCode&&a.currencyCode!=='BRL')return;
   if(seenAccounts.size>=30){fail('accounts',error(413,'Limite seguro de contas excedido.'));return;}
   seenAccounts.add(a.id);
   const old=oldAccounts.find(x=>x.key===key(a.id));
   const isCard=a.type==='CREDIT'&&(!a.subtype||a.subtype==='CREDIT_CARD'||!!a.creditData);
   const accountBank=genericConnector(bank)?brandName([a.name,a.marketingName].filter(Boolean).join(' '))??old?.bank??bank:bank;
   const label=accountBank+' · '+(isCard?'Cartão':a.type==='BANK'?'Conta':'Crédito')+' '+clean(a.name??a.marketingName,50),account={...a,...(isCard?{subtype:'CREDIT_CARD'}:{}),label};
   const record={key:key(a.id),itemKey,label,bank:accountBank,type:a.type,subtype:clean(account.subtype,40)||null,balance:cents(a.balance),name:clean(a.name??a.marketingName,50),lastUpdated:safeIso(a.updatedAt)||lastUpdated,transactionStatus:'unavailable',bankSyncedAt:lastUpdated};
   if(isCard&&typeof a.number==='string'&&/^[0-9]{4}$/.test(a.number))record.lastFour=a.number;
   accounts.push(record);
   const rows=new Map(),ranges=[],coverage={requestedFrom:from,requestedTo:future,through:now,earliest:null,latest:null,count:0,skippedCount:0,recentStatus:'unavailable',historyStatus:'unavailable',futureStatus:'unavailable',completeRanges:ranges};
   record.coverage=coverage;
   const sourceComplete=diag.status==='available'&&meta.statusDetail?.transactions?.isUpdated!==false;
   // Keep a separate complete marker for every successfully read window;
   // any partial page, omitted field or stale upstream source cannot mark
   // historical movements as missing.
   async function txReadWindow(kind,start,end,max=3000){
    let ts=[],errorRead=null;
    try{ts=await allCursor('/v2/transactions',{accountId:a.id,dateFrom:start,dateTo:end},max);}
    catch(e){ts=e.partialRows??[];errorRead=e;}
    let skipped=0;
    for(const t of ts){const x=normalizeTransaction(t,account);if(!x){if(t?.amount!==0)skipped++;continue;}if(x.date>=start&&x.date<=end&&(x.date<=now||x.pending))rows.set(x.id,x);}
    coverage.skippedCount+=skipped;
    coverage[kind+'Status']=errorRead||skipped?'partial':'available';
    if(errorRead&&!ts.length)coverage[kind+'Status']='unavailable';
    if(!errorRead&&!skipped&&sourceComplete)ranges.push({from:start,to:end});
    if(errorRead)fail('transactions-'+kind,errorRead,record.key);
    if(skipped)fail('transactions-'+kind,error(502,'Algumas movimentações não tinham moeda em reais ou dados suficientes.'),record.key);
    if(kind==='history'&&coverage.historyStatus==='available')coverage.historicalCheckedAt=new Date().toISOString();
    if(kind==='recent'&&coverage.recentStatus==='available')coverage.recentCheckedAt=new Date().toISOString();
   }
   async function txRead(){
    await txReadWindow('recent',recentFrom,now,3000);
    const priorHistory=old?.coverage?.historicalCheckedAt;
    if(priorHistory&&Date.now()-Date.parse(priorHistory)<24*3600000&&['available','cached'].includes(old.coverage.historyStatus)){
     coverage.historyStatus='cached';coverage.historicalCheckedAt=priorHistory;
    }else historyTasks.push(()=>txReadWindow('history',from,historyTo,3000));
    futureTasks.push(()=>txReadWindow('future',futureFrom,future,3000));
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
     Object.assign(record,normalizeAccountDetails(a,bd));
    }
    if(isCard){
     const cd=a.creditData??{};Object.assign(record,normalizeAccountDetails(a),{creditLimit:cents(cd.creditLimit),availableLimit:cents(cd.availableCreditLimit),due:validDay(cd.balanceDueDate),closing:validDay(cd.balanceCloseDate),minimumPayment:nonneg(cd.minimumPayment),holderType:clean(cd.holderType,30)||null,cardStatus:clean(cd.status,40)||null,bills:[],billsStatus:'unavailable'});
     try{
      const bills=await allPages('/bills',{accountId:a.id},120),valid=bills.map(normalizeBill).filter(Boolean);
      record.bills=reconcileBills(valid);record.billsStatus=valid.length!==bills.length?'partial':valid.length?'available':'empty';
      if(record.billsStatus!=='available'){const code=valid.length?'INCOMPLETE_BILLS':'NO_BILLS_RETURNED',message=valid.length?'Algumas faturas estavam incompletas.':'O banco não retornou faturas emitidas; faturas abertas podem só aparecer no fechamento.';record.billIssue={code,message};issue('bills',code,message,record.key,false);}
     }catch(e){record.billIssue={code:e.code??'BILL_READ_FAILED',message:e.status?e.message:'Faturas indisponíveis na conexão.'};issue('bills',record.billIssue.code,record.billIssue.message,record.key,false);}
     // Limit used is not an invoice; keep the source semantics explicit.
     record.balanceMeaning=diag.passport||meta.connector?.isOpenFinance?'used-limit':'provider-credit-balance';
    }
   }
   await Promise.all([txRead(),accountDetails()]);
   // Finalize after other banks' recent movements and deferred windows.
   record.finalizeTransactions=()=>{
    const list=[...rows.values()],days=list.map(x=>x.date).sort();
    transactions.push(...list);Object.assign(coverage,{earliest:days[0]??null,latest:days.at(-1)??null,count:list.length});
    record.transactionStatus=coverage.recentStatus==='available'&&['available','cached'].includes(coverage.historyStatus)&&coverage.futureStatus==='available'&&sourceComplete?'available':list.length||coverage.recentStatus==='available'?'partial':'unavailable';
    if(isCard)record.observedOpen=observedOpenCard(record,list,now);
    delete record.finalizeTransactions;
   };
  }
  async function investmentRead(){
   try{
    const raw=await allCursor('/v2/investments',{itemId:item},300),positions=[],movements=new Map();
    const group={itemKey,bank,status:'available',positions,transactions:[],transactionsStatus:'available',coverage:{requestedFrom:from,requestedTo:now},lastUpdated};
    const available=[];let missing=0;
    for(const p of raw){
     if(p.itemId&&p.itemId!==item||p.currencyCode&&p.currencyCode!=='BRL')continue;
     if(p.status!=='TOTAL_WITHDRAWAL')positions.push(normalizeInvestmentPosition(p));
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
    if(group.transactionsStatus!=='available')issue('investmentTransactions','INCOMPLETE_INVESTMENT_MOVEMENTS','Algumas movimentações de investimento não puderam ser recuperadas.');
   }catch(e){investmentGroups.push({itemKey,bank,status:'unavailable',positions:[],transactions:[],transactionsStatus:'unavailable',lastUpdated});issue('investments',e.code??'INVESTMENT_READ_FAILED','Posições de investimento não retornadas nesta conexão.');}
  }
  async function loanRead(){
   try{const loans=await allPages('/loans',{itemId:item},240);loanGroups.push({itemKey,bank,status:'available',loans:loans.map(x=>normalizeLoan(x,now)).filter(Boolean),lastUpdated});}
   catch(e){loanGroups.push({itemKey,bank,status:'unavailable',loans:[],lastUpdated});issue('loans',e.code??'LOAN_READ_FAILED','Empréstimos não retornados nesta conexão.');}
  }
  await Promise.all([investmentRead(),loanRead(),resourcesRead(),(async()=>{for(let i=0;i<rawAccounts.length;i+=3)await Promise.all(rawAccounts.slice(i,i+3).map(readAccount))})()]);
  if(!accounts.length&&!investmentGroups.some(g=>g.positions.length)&&!loanGroups.some(g=>g.loans.length))fail('accounts',error(502,'Uma conexão não retornou dados em reais. Confira no Passport.'));
  return finish();
 }
 const items=await Promise.all(c.items.map(readItem));
 // All connected banks have had their current movements read before any
 // historical backfill. Deferred future and historical windows are isolated.
 for(let i=0;i<futureTasks.length;i+=6)await Promise.all(futureTasks.slice(i,i+6).map(fn=>fn()));
 for(let i=0;i<historyTasks.length;i+=6)await Promise.all(historyTasks.slice(i,i+6).map(fn=>fn()));
 for(const it of items){
  for(const a of it.accounts)a.finalizeTransactions?.();
  const d=it.diag,cardCount=it.accounts.filter(a=>a.type==='CREDIT'&&(!a.subtype||a.subtype==='CREDIT_CARD')).length,cards=it.accounts.filter(a=>a.type==='CREDIT'&&(!a.subtype||a.subtype==='CREDIT_CARD'));
  Object.assign(d,{accountCount:it.accounts.length,cardCount,transactionCount:it.transactions.length,latestTransaction:it.transactions.filter(x=>x.date<=now).map(x=>x.date).sort().at(-1)??null,bankAccountCount:it.accounts.filter(a=>a.type==='BANK').length,billCount:cards.reduce((n,a)=>n+(a.bills?.length??0),0),billsReturned:cards.filter(a=>a.bills?.length).length,recentComplete:it.accounts.length>0&&it.accounts.every(a=>a.coverage?.recentStatus==='available'),historyComplete:it.accounts.length>0&&it.accounts.every(a=>['available','cached'].includes(a.coverage?.historyStatus))});
  if(d.status==='available'&&it.failures.length)d.status='partial';
  const r=d.resources.summary??[],cardResources=r.filter(x=>x.type==='CREDIT_CARD_ACCOUNT'),pending=cardResources.filter(x=>x.status==='PENDING_AUTHORISATION').reduce((n,x)=>n+x.count,0),available=cardResources.filter(x=>x.status==='AVAILABLE').reduce((n,x)=>n+x.count,0);
  d.cardCoverage=cardCount?'returned':pending?'authorization-pending':available?'declared-not-collected':d.resources.status==='available'?'not-declared':'not-returned';
  if(d.status!=='needs_authorization'&&!cardCount&&d.cardCoverage==='declared-not-collected')d.issues.push({part:'creditCards',code:'DECLARED_NOT_COLLECTED',message:'O consentimento declara cartão disponível, mas o Pluggy não entregou a conta de crédito.'});
  if(d.status!=='needs_authorization'&&!cardCount&&d.cardCoverage==='authorization-pending')d.issues.push({part:'creditCards',code:'AUTHORIZATION_PENDING',message:'O banco indica cartão pendente de autorização.'});
 }
 const accounts=items.flatMap(x=>x.accounts),transactions=items.flatMap(x=>x.transactions),failures=items.flatMap(x=>x.failures),investmentGroups=items.flatMap(x=>x.investmentGroups),loanGroups=items.flatMap(x=>x.loanGroups),connections=items.map(x=>x.diag);
 return {accounts,transactions,from,to:now,failures,investmentGroups,loanGroups,connections,coverage:{requestedFrom:from,through:now,requestedTo:future,recentFrom,transactionCount:transactions.length,partial:failures.length>0,recentComplete:connections.every(d=>d.recentComplete),historyComplete:connections.every(d=>d.historyComplete)}};
}
function mergeSnapshotInto(s,snapshot){
 const map=new Map(s.finance.map(x=>[x.id,x])),current=new Set(snapshot.transactions.map(x=>x.id)),accountKeys=new Set(snapshot.accounts.map(x=>x.key));
 const complete=new Map(snapshot.accounts.map(a=>[a.key,Array.isArray(a.coverage?.completeRanges)?a.coverage.completeRanges:(!a.transactionStatus||a.transactionStatus==='available')?[{from:a.coverage?.requestedFrom??snapshot.from,to:a.coverage?.requestedTo??snapshot.to}]:[]]));
 for(const [id,x] of map){
  const ranges=complete.get(x.accountKey);
  if(x.source==='pluggy'&&ranges?.some(r=>x.date>=r.from&&x.date<=r.to)&&!current.has(id))map.set(id,{...x,missing:true});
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
  if(['unavailable','empty','partial'].includes(a.billsStatus)&&old?.bills?.length){
   const byDue=new Map(old.bills.map(b=>[b.due,{...b,stale:true}]));
   for(const b of a.bills??[])byDue.set(b.due,b);
   next.bills=[...byDue.values()].sort((a,b)=>b.due.localeCompare(a.due));if(a.billsStatus!=='partial')next.billsStatus='stale';
  }
  if(a.reservesStatus==='unavailable'&&old?.reserves?.length){next.reserves=old.reserves;next.reservesStatus='stale';}
  if(a.transactionStatus==='unavailable'&&old?.coverage){next.coverage={...old.coverage,recentStatus:'unavailable',completeRanges:[]};next.transactionStatus='stale';}
  // Recompute observations with all retained current account transactions so a
  // skipped historical window does not remove an ongoing cycle's purchases.
  if(next.type==='CREDIT'&&(!next.subtype||next.subtype==='CREDIT_CARD'))next.observedOpen=observedOpenCard(next,s.finance.filter(x=>x.accountKey===next.key),snapshot.to??localDay());
  if(next.observedOpen&&!['available','partial'].includes(next.transactionStatus))next.observedOpen.stale=true;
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
 if(Array.isArray(snapshot.connections)){
  s.banking.connections=snapshot.connections;
  s.banking.lastError=null;
 }
 const success=snapshot.accounts.some(a=>['available','partial'].includes(a.transactionStatus)||!a.transactionStatus)||snapshot.investmentGroups?.some(g=>g.status==='available')||snapshot.loanGroups?.some(g=>g.status==='available');
 if(success)s.banking.lastSync=new Date().toISOString();
 s.banking.status=success?s.banking.failedCount?'partial':'synced':'error';recordInvestmentSnapshot(s);
 // Keep the existing encrypted-state ceiling and leave headroom for login,
 // manual changes and the audit record instead of filling the state until a
 // successful import makes authentication impossible. Store.update is atomic.
 if(Buffer.byteLength(JSON.stringify(s))>1_400_000)throw error(413,'Capacidade segura atingida. Todo o histórico anterior foi preservado; é necessário ampliar o armazenamento.');
 return added;
}
export function mergeSnapshot(s,snapshot){
 // If a full historical backfill exceeds the existing storage ceiling,
 // retry atomically with recent movements only. Never drop old saved data.
 const staged=structuredClone(s);
 try{const added=mergeSnapshotInto(staged,snapshot);Object.assign(s,staged);return added}
 catch(e){
  const recentFrom=snapshot.coverage?.recentFrom;
  if(e.status!==413||!recentFrom)throw e;
  const ids=new Set(s.finance.map(x=>x.id)),kept=snapshot.transactions.filter(x=>x.date>=recentFrom||ids.has(x.id));
  if(kept.length===snapshot.transactions.length)throw e;
  const code='HISTORY_STORAGE_LIMIT',message='O histórico completo excedeu o limite de armazenamento; priorizamos movimentos recentes e mantivemos os registros anteriores.';
  const selected={...snapshot,transactions:kept,failures:[...(snapshot.failures??[]),...snapshot.accounts.map(a=>({itemKey:a.itemKey,accountKey:a.key,part:'transactions-history',code,message}))],accounts:snapshot.accounts.map(a=>({...a,transactionStatus:a.transactionStatus==='available'?'partial':a.transactionStatus,coverage:{...a.coverage,historyStatus:'partial',historicalCheckedAt:null,completeRanges:(a.coverage?.completeRanges??[]).filter(r=>r.from>=recentFrom)}})),connections:(snapshot.connections??[]).map(d=>({...d,status:d.status==='available'?'partial':d.status,historyComplete:false,issues:[...(d.issues??[]),{part:'transactions-history',code,message}]})),coverage:{...snapshot.coverage,historyComplete:false,partial:true,transactionCount:kept.length}};
  const next=structuredClone(s);const added=mergeSnapshotInto(next,selected);Object.assign(s,next);return added;
 }
}
export function bankAudit(s,action){s.audit.unshift({id:randomUUID(),at:new Date().toISOString(),action,entity:'finance',record:''});s.audit=s.audit.slice(0,1200)}

export function recordInvestmentSnapshot(s,now=new Date()){
 const banking=publicBank(s),p=portfolio(banking,s.positions??[]),day=localDay(now);
 if(!p.rows.length){if(s.investmentHistory)s.investmentHistory=s.investmentHistory.filter(x=>x.date!==day);return;}
 const date=localDay(now),sameDay=banking.lastSync&&localDay(new Date(banking.lastSync))===day;
 const item={date,at:now.toISOString(),amount:p.total,positions:p.rows.length,bankSync:banking.lastSync??null,partial:!!(banking.connected&&(!sameDay||banking.status!=='synced'||p.rows.some(x=>x.stale)||banking.investmentGroups.some(x=>x.status!=='available')))};
 s.investmentHistory=(s.investmentHistory??[]).filter(x=>x.date!==date).concat(item).sort((a,b)=>a.date.localeCompare(b.date)).slice(-730);
}
