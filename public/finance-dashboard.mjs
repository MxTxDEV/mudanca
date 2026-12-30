import {budgetBucket,budgetKeys,normalizeCategory,portfolio,defaultPlan} from './financial-plan.mjs';
// Values in cents. Explicitly distinguish a bank statement, an estimated open bill, and payment confirmation.
export function monthlyBills(banking={},rows=[],month,now){
 const cards=(banking.accounts??[]).filter(a=>a.type==='CREDIT'&&(!a.subtype||a.subtype==='CREDIT_CARD'));
 const details=cards.map(a=>{
  const purchases=rows.filter(x=>x.accountKey===a.key&&x.card&&x.type==='expense'&&!x.excluded&&!x.missing&&x.date?.startsWith(month));const observed=purchases.reduce((n,x)=>n+x.amount,0);
  const found=(a.bills??[]).filter(b=>b.due?.startsWith(month)).sort((x,y)=>y.due.localeCompare(x.due))[0];
  if(found)return {account:a,observed,amount:found.amount,due:found.due,closing:found.closing,status:found.paymentStatus??'unknown',remaining:found.remaining??null,kind:'reported',stale:!!a.stale||a.billsStatus==='stale'};
  // Without a bill issued by the institution, do not invent a closing cycle from purchase dates.
  return {account:a,observed,amount:null,due:a.due?.startsWith(month)?a.due:null,kind:'unknown',status:'unknown',remaining:null,stale:!!a.stale};
 });
 const reported=details.filter(d=>Number.isFinite(d.amount));
 const total=reported.reduce((n,d)=>n+Math.max(0,d.amount),0);
 const remainingKnown=reported.filter(d=>Number.isFinite(d.remaining));
 const paid=reported.filter(d=>d.status==='settled').reduce((n,d)=>n+Math.max(0,d.amount),0);
 return {details,total,paid,known:reported.length,remaining:remainingKnown.reduce((n,d)=>n+d.remaining,0),remainingKnown:remainingKnown.length,partial:!cards.length||reported.length!==cards.length||details.some(d=>d.stale)||banking.status!=='synced',openPurchases:rows.filter(x=>x.card&&x.type==='expense'&&!x.excluded&&!x.missing&&x.date?.startsWith(month)&&x.date<=now).reduce((n,x)=>n+x.amount,0)};
}
export function debtOverview(banking={},external=[]){
 const loans=(banking.loanGroups??[]).flatMap(g=>(g.loans??[]).map(l=>({...l,bank:g.bank,kind:'bank',stale:g.status==='stale'})));
 const manual=external.map(d=>({...d,kind:'external',bank:'Externa',outstanding:d.balance}));
 const rows=[...loans,...manual];
 return {rows,total:rows.filter(x=>Number.isFinite(x.outstanding)).reduce((n,x)=>n+x.outstanding,0),known:rows.filter(x=>Number.isFinite(x.outstanding)).length,partial:rows.some(x=>x.outstanding==null||x.stale)||(banking.loanGroups??[]).some(x=>x.status!=='available')||banking.status!=='synced'};
}
const fixedPatterns={claude:/anthropic|claude/,internet:/internet residencial|banda larga|provedor|internet fibra/,vivo:/\bvivo\b|telefonica/,youtube:/youtube|yt premium/,eleven:/eleven\s*labs|elevencreative/,chatgpt:/openai|chatgpt/,googleai:/google\s*(one|ai pro)/};
const merchantText=x=>normalizeCategory([x.title,x.merchant?.name??x.merchant,x.category].filter(Boolean).join(' '));
export function fixedCosts(rows,month,include,templates=[]){
 const known=templates.filter(t=>fixedPatterns[t.key]).map(t=>{
   const matches=rows.filter(x=>x.type==='expense'&&include(x)&&fixedPatterns[t.key].test(merchantText(x))&&x.date<=month+'-31').sort((a,b)=>b.date.localeCompare(a.date));
   const current=matches.filter(x=>x.date.startsWith(month));
   const amount=current.length?current.reduce((n,x)=>n+x.amount,0):null;
   const expected=t.futureMonth&&month>=t.futureMonth?t.futureAmount:t.baseline;
   return {...t,actual:amount,expected,last:matches[0]??null,matched:current.length};
 });
 const recurring=new Map();
 for(const x of rows){
  if(x.type!=='expense'||!include(x)||x.date>month+'-31'||known.some(t=>fixedPatterns[t.key].test(merchantText(x))))continue;
  const c=normalizeCategory(x.category),label=(typeof x.merchant==='string'?x.merchant:x.merchant?.name)||x.title;
  if(!label||!/assinaturas digitais|digital services|telecom|internet e telefone|subscription|video streaming|seguro|insurance/.test(c))continue;
  const key=normalizeCategory(label).replace(/\b\d{2,}\b/g,'').replace(/[^a-z0-9 ]/g,' ').replace(/ +/g,' ').trim();
  if(key.length<3)continue;
  if(!recurring.has(key))recurring.set(key,[]);
  recurring.get(key).push(x);
 }
 for(const [key,items] of recurring){
  const periods=new Set(items.map(x=>x.date.slice(0,7)));if(periods.size<2)continue;
  items.sort((a,b)=>b.date.localeCompare(a.date));const last=items[0],current=items.filter(x=>x.date.startsWith(month));
  known.push({key:'auto-'+key,name:last.merchant?.name??last.merchant??last.title,actual:current.length?current.reduce((n,x)=>n+x.amount,0):null,expected:last.amount,last,matched:current.length,note:'Possível recorrência em '+periods.size+' meses · referência da última cobrança, não contrato confirmado'});
 }
 return known;
}
const shift=(d,n)=>{const v=new Date(d+'T12:00:00Z');v.setUTCDate(v.getUTCDate()+n);return v.toISOString().slice(0,10)};
export const weekStart=d=>shift(d,-((new Date(d+'T12:00:00Z').getUTCDay()+6)%7));
export function weeklyReview(rows,profile,day,include,coverageFrom=null,banking={}){
 const start=weekStart(day),end=shift(start,6),subset=rows.filter(x=>x.date>=start&&x.date<=end&&x.date<=day&&x.type==='expense'&&include(x));
 const caps=Object.fromEntries(budgetKeys.map(k=>[k,Math.round(profile.salary*profile[k]/100*12/52)]));
 const used=Object.fromEntries([...budgetKeys,'review'].map(k=>[k,0]));
 for(const x of subset)used[budgetBucket(x)]+=x.amount;
 const discretionary=['snacks','optional'];
 const slack=discretionary.reduce((n,k)=>n+caps[k]-used[k],0);
 // Remaining budget is not a deposit. Unclassified expenses reduce possible savings conservatively.
 const estimatedEconomy=Math.max(0,slack-used.review);
 const complete=end<day&&!!coverageFrom&&coverageFrom<=start&&banking.status==='synced'&&banking.connected&&!!banking.coverage?.through&&banking.coverage.through>=end;
 return {start,end,caps,used,estimatedEconomy,complete,expenses:subset.reduce((n,x)=>n+x.amount,0)};
}
export function investmentDeposits(banking={},rows=[],start,end){
 // Prefer provider investment transaction records; otherwise count only unambiguous bank investment transfer metadata.
 const groups=banking.investmentGroups??[],provided=groups.flatMap(g=>(g.transactions??g.positions?.flatMap(p=>p.transactions??[])??[]).map(x=>({...x,itemKey:g.itemKey})));
 const eligible=provided.filter(x=>x.date>=start&&x.date<=end&&(x.direction==='deposit'||['BUY','DEPOSIT','APPLICATION'].includes(x.type??x.operationType))&&Number.isFinite(x.amount));
 const seen=new Set();let total=0;for(const x of eligible){const id=x.id??[x.itemKey,x.date,x.amount,x.type,x.name].join('|');if(!seen.has(id)){seen.add(id);total+=Math.abs(x.amount)}}
 const bankItemByAccount=new Map((banking.accounts??[]).map(a=>[a.key,a.itemKey]));
 const providerItems=new Set(groups.filter(g=>g.transactionsStatus==='available'||(g.transactions??g.positions?.flatMap(p=>p.transactions??[])??[]).length).map(g=>g.itemKey));
 for(const x of rows)if(x.date>=start&&x.date<=end&&x.type==='expense'&&!x.missing&&!x.pending&&x.investmentTransfer===true&&x.investmentDirection==='deposit'&&!providerItems.has(bankItemByAccount.get(x.accountKey)))total+=x.amount;
 return {total,known:eligible.length>0||total>0};
}
export function candleWeeks(rows,banking,profile,current,include,count=8){
 const last=weekStart(current);
 return Array.from({length:count},(_,i)=>{
   const start=shift(last,(i-count+1)*7),end=shift(start,6);
   
   // weeklyReview selects week containing day; use explicit bounds for closed weeks.
   const weekRows=rows.filter(x=>x.date>=start&&x.date<=end&&x.date<=current);
   const spent=weekRows.filter(x=>x.type==='expense'&&include(x)).reduce((n,x)=>n+x.amount,0);
   const caps=Math.round(profile.salary*(profile.snacks+profile.optional)/100*12/52);
   const flex=weekRows.filter(x=>x.type==='expense'&&include(x)&&['snacks','optional','review'].includes(budgetBucket(x))).reduce((n,x)=>n+x.amount,0);
   const coverage=!!banking.from&&banking.from<=start&&banking.connected&&banking.status==='synced'&&(!banking.coverage?.through||banking.coverage.through>=end);
   const closed=end<current,deposit=investmentDeposits(banking,rows,start,end<current?end:current);
   return {start,end,spent,deposit:deposit.total,depositKnown:deposit.known,economy:closed&&coverage?Math.max(0,caps-flex):null,partial:!coverage,closed};
 });
}
export function suggestedAporte(profile,debts,bills,banking){
 // The projection is a scenario, not a promise of free cash: known obligations and uncertainty must be considered.
 const free=Math.max(0,profile.salary-Math.round(profile.salary*(profile.essential+profile.snacks+profile.optional+profile.buffer)/100));
 const loanMonthly=debts.rows.reduce((n,d)=>n+(d.kind==='external'&&Number.isFinite(d.monthly)?d.monthly:Number.isFinite(d.installmentAmount)?d.installmentAmount:0),0);
 const ceiling=Math.max(0,free-loanMonthly);
 const uncertain=debts.partial||bills.partial||debts.rows.some(d=>d.kind==='bank'&&!Number.isFinite(d.installmentAmount))||bills.remainingKnown!==bills.details.length;
 return {free,loanMonthly,ceiling,scenario:Math.min(profile.monthlyTarget,ceiling),uncertain};
}
