import {test} from 'node:test';
import assert from 'node:assert/strict';
import {configFrom,fetchSnapshot,mergeSnapshot,normalizeTransaction,normalizeLoan,normalizeBill,reconcileBills,normalizeInvestmentTransaction} from '../lib/pluggy.mjs';
import {seedState,passwordHash} from '../lib/core.mjs';
const uid=(n)=>'10000000-0000-4000-8000-'+String(n).padStart(12,'0');
const item=uid(1),bankId=uid(2),cardId=uid(3),investment=uid(4),investment2=uid(5);
const day=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const shift=(d,n)=>{const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)};
const cfg=()=>configFrom({clientId:'fixture',clientSecret:'fixture-only',items:[item],from:day});
const account={id:bankId,type:'BANK',currencyCode:'BRL',label:'Fixture bank'};
const t=(id,aid,fields={})=>({id:uid(id),accountId:aid,type:'DEBIT',amount:18.45,currencyCode:'BRL',date:day,status:'POSTED',description:'Padaria Teste',...fields});
test('merchant classification, card settlement, transfers and BRL converted foreign purchases',()=>{
 const food=normalizeTransaction(t(10,bankId,{category:'Transfer - PIX',merchant:{name:'Padaria Teste',cnpj:'fixture-sensitive'}}),account);
 assert.equal(food.category,'Lanches e refeições fora');assert.equal(food.categorySource,'merchant-rule');assert.equal(food.excluded,false);assert.equal(food.merchant,'Padaria Teste');assert.ok(!JSON.stringify(food).includes('fixture-sensitive'));
 const brl=normalizeTransaction(t(11,cardId,{currencyCode:'USD',amount:6,amountInAccountCurrency:32.55,description:'ElevenLabs'}),{...account,id:cardId,type:'CREDIT'});
 assert.equal(brl.amount,3255);assert.equal(brl.originalAmount,600);assert.equal(brl.category,'Assinaturas digitais');
 const app=normalizeTransaction(t(12,bankId,{category:'Fixed Income Investment',description:'Aplicação em CDB'}),account);
 assert.equal(app.investmentTransfer,true);assert.equal(app.investmentDirection,'deposit');assert.equal(app.excluded,true);
 assert.equal(normalizeTransaction(t(13,bankId,{type:'CREDIT',operationType:'OPERACAO_CREDITO'}),account).excluded,true);
 assert.equal(normalizeTransaction(t(14,bankId,{type:'CREDIT',description:'Pagamento recebido'}),account).excluded,false);
});
test('faturas conciliam somente o ciclo seguinte, sem somar cobranças agregadas',()=>{
 const j=normalizeBill({id:uid(15),dueDate:'2026-01-15',totalAmount:500,payments:[{amount:500}],financeCharges:[]});
 assert.equal(j.paymentStatus,'unknown');assert.equal(j.remaining,null);
 const f=normalizeBill({id:uid(16),dueDate:'2026-02-15',totalAmount:600,payments:[{amount:512.50}],financeCharges:[{type:'IOF',amount:12.50},{type:'OTHER',amount:500}]});
 const list=reconcileBills([j,f]);assert.equal(list[0].paymentStatus,'unknown');assert.equal(list[1].paymentStatus,'settled');assert.equal(list[1].remaining,0);
 const nonconsecutive={...f,due:'2026-03-15'};assert.equal(reconcileBills([j,nonconsecutive])[1].paymentStatus,'unknown');
});
test('empréstimo preserva saldo, parcelas, pagamento histórico e data estimada sem adivinhar valor confirmado',()=>{
 const l=normalizeLoan({productName:'Fixture',installmentPeriodicity:'MONTHLY',firstInstallmentDueDate:'2026-10-08',dueDate:'2027-02-08',contractAmount:4000,installments:{paidInstallments:2,totalNumberOfInstallments:5,balloonPayments:[{dueDate:'2027-02-08',amount:{value:1200,currencyCode:'BRL'}}]},payments:{contractOutstandingBalance:3000,releases:[{paidDate:'2026-11-08',paidAmount:970},{paidDate:'2026-11-10',paidAmount:30,isOverParcelPayment:true}]},CET:1.7546},'2026-12-01');
 assert.equal(l.outstanding,300000);assert.equal(l.estimatedInstallment,97000);assert.equal(l.estimatedNextDue,'2026-12-08');assert.equal(l.nextBalloon.amount,120000);assert.equal(l.lastRegularPayment.date,'2026-11-08');
});
test('all account, bill, loan, transaction and investment cursor pages are retrieved; history is not restricted to last 90 days',async()=>{
 const c={...cfg(),lastSync:new Date().toISOString()};const calls=[];
 const mock=async(url)=>{const u=new URL(url),page=Number(u.searchParams.get('page')??1),after=u.searchParams.get('after');calls.push(u);
 if(u.pathname==='/auth')return Response.json({apiKey:'fixture-key'});
 if(u.pathname.startsWith('/items/'))return Response.json({status:'UPDATED',connector:{name:'Fixture'}});
 if(u.pathname==='/accounts')return Response.json({page,totalPages:2,results:[page===1?{id:bankId,type:'BANK',balance:500}:{id:cardId,type:'CREDIT',creditData:{balanceDueDate:shift(day,10)},balance:100}]});
 if(u.pathname==='/bills')return Response.json({page,totalPages:2,results:[{id:uid(30+page),dueDate:shift(day,page*30),totalAmount:page*100,payments:[],financeCharges:[]}]});
 if(u.pathname==='/loans')return Response.json({page,totalPages:2,results:[{productName:'Fixture '+page,payments:{contractOutstandingBalance:100*page}}]});
 if(u.pathname==='/v2/transactions'){
  const aid=u.searchParams.get('accountId');
  if(aid===cardId)return Response.json({results:[t(40,cardId,{date:shift(day,60),status:'PENDING'})],next:null});
  if(after)return Response.json({results:[t(41,bankId,{date:shift(day,-180)})],next:null});
  if(u.searchParams.get('dateFrom')===shift(day,-365))return Response.json({results:[t(41,bankId,{date:shift(day,-180)})],next:'?accountId='+bankId+'&after=t2'});
  if(u.searchParams.get('dateFrom')===shift(day,-45))return Response.json({results:[t(42,bankId)],next:null});
  return Response.json({results:[],next:null});
 }
 if(u.pathname==='/v2/investments')return Response.json({results:[{id:after?investment2:investment,name:'Fixture '+(after?'B':'A'),balance:100,status:'ACTIVE'}],next:after?null:'?itemId='+item+'&after=i2'});
 if(u.pathname.includes('/transactions')&&u.pathname.startsWith('/v2/investments/')){
  if(u.pathname.includes(investment2))return Response.json({results:[],next:null});
  return Response.json({results:[{id:uid(after?51:50),date:day,type:after?'SELL':'BUY',amount:after?5:50}],next:after?null:'?after=m2'});
 }
 throw Error(u.pathname);};
 const snap=await fetchSnapshot(c,mock,day);
 assert.equal(snap.accounts.length,2);assert.equal(snap.accounts.find(x=>x.key===normalizeTransaction(t(40,cardId),{...account,id:cardId,type:'CREDIT'}).accountKey).bills.length,2);
 assert.equal(snap.transactions.length,3);assert.ok(snap.transactions.some(x=>x.date>day&&x.pending));assert.equal(snap.loanGroups[0].loans.length,2);
 assert.equal(snap.investmentGroups[0].positions.length,2);assert.equal(snap.investmentGroups[0].transactions.length,2);assert.equal(snap.investmentGroups[0].transactionsStatus,'available');
 const b=snap.investmentGroups[0].transactions.find(x=>x.type==='BUY');assert.equal(b.direction,'deposit');assert.equal(b.amount,5000);
});
test('failed pagination cannot mark old movements missing; investment movements retained as stale',async()=>{
 const s=seedState({email:'fixture@test.invalid',hash:passwordHash('fixture-password')});s.banking=cfg();
 const tx=normalizeTransaction(t(10,bankId),account);
 s.finance=[tx];s.banking.investmentGroups=[{itemKey:'fixture',positions:[{name:'Fixture',balance:500}],transactions:[{id:'old',date:day,amount:500,type:'BUY'}],transactionsStatus:'available'}];
 const snap={accounts:[{key:tx.accountKey,itemKey:'fixture',type:'BANK',bank:'Fixture',transactionStatus:'unavailable'}],transactions:[],from:shift(day,-365),to:day,failures:[{itemKey:'fixture',part:'transactions'}],investmentGroups:[{itemKey:'fixture',positions:[{name:'Fixture',balance:600}],status:'available',transactions:[],transactionsStatus:'unavailable'}],loanGroups:[]};
 mergeSnapshot(s,snap);assert.equal(s.finance[0].missing,undefined);assert.equal(s.banking.status,'partial');
 assert.equal(s.banking.investmentGroups[0].transactions[0].id,'old');assert.equal(s.banking.investmentGroups[0].transactionsStatus,'stale');
 assert.equal(s.banking.investmentGroups[0].positions[0].balance,600);
});
