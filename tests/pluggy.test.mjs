import {test} from 'node:test';
import assert from 'node:assert/strict';
import {configFrom,fetchSnapshot,mergeSnapshot,normalizeTransaction,publicBank} from '../lib/pluggy.mjs';
import {seedState,passwordHash,visible,mutate} from '../lib/core.mjs';
const date=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const item='10000000-0000-4000-8000-000000000001',account='20000000-0000-4000-8000-000000000001';
const a={id:account,type:'CREDIT',currencyCode:'BRL',label:'Fixture card'};
const tx={id:'30000000-0000-4000-8000-000000000001',accountId:account,type:'DEBIT',amount:12.35,date:date+'T00:00:00Z',status:'PENDING',description:'Fixture'};
test('card debit is expense, credit card bill payment excluded, bank debit is expense',()=>{
 const debit=normalizeTransaction(tx,a);assert.equal(debit.type,'expense');assert.equal(debit.amount,1235);assert.equal(debit.pending,true);assert.equal(debit.excluded,false);
 const paid=normalizeTransaction({...tx,type:'CREDIT',amount:-120,operationType:'PAGAMENTO_FATURA'},a);assert.equal(paid.excluded,true);
 const bank=normalizeTransaction({...tx,amount:-12.35},{...a,type:'BANK'});assert.equal(bank.type,'expense');
 assert.equal(normalizeTransaction({...tx,currencyCode:'USD'},a),null);
});
test('API reads authorized item, account, pages only; preserves manual categories and notes; marks vanished transactions',async()=>{
 const c=configFrom({clientId:'fixture',clientSecret:'fixture-secret',items:[item],from:date});
 let calls=[];
 const mock=async(url,opts)=>{calls.push([url,opts]);const u=new URL(url);assert.equal(u.origin,'https://api.pluggy.ai');if(u.pathname==='/auth')return Response.json({apiKey:'fixture-key'});
 assert.equal(opts.headers['X-API-KEY'],'fixture-key');
 if(u.pathname.startsWith('/items/'))return Response.json({status:'UPDATED',connector:{name:'Fixture'}});
 if(u.pathname==='/loans')return Response.json({results:[{productName:'Fixture loan',contractAmount:1000,CET:0.29,payments:{contractOutstandingBalance:500},installments:{paidInstallments:2,dueInstallments:2}}],totalPages:1});
 if(u.pathname==='/v2/investments')return Response.json({results:[{name:'Fixture CDB',balance:100.25,currencyCode:'BRL',status:'ACTIVE'}],next:null});
 if(u.pathname==='/bills')return Response.json({results:[{dueDate:date,totalAmount:500,totalAmountCurrencyCode:'BRL',minimumPaymentAmount:50,payments:[]}],totalPages:1});
 if(u.pathname==='/accounts')return Response.json({results:[{id:account,type:'CREDIT',name:'Card',balance:12.35}],totalPages:1});
 if(u.searchParams.has('after'))return Response.json({results:[{...tx,id:'30000000-0000-4000-8000-000000000002'}],next:null});
 return Response.json({results:[tx],next:'?accountId='+account+'&after=abc'})};
 const snap=await fetchSnapshot(c,mock,date);assert.equal(snap.transactions.length,2);assert.equal(calls.length,12);assert.equal(snap.loanGroups[0].loans[0].outstanding,50000);assert.equal(snap.loanGroups[0].loans[0].cet,0.29);assert.equal(snap.investmentGroups[0].positions[0].balance,10025);assert.equal(snap.accounts[0].bills[0].amount,50000);
 const s=seedState({email:'fixture@example.test',hash:passwordHash('fixture-password-123')});s.banking=c;
 assert.equal(mergeSnapshot(s,snap),2);const id=s.finance[0].id;mutate(s,{entity:'finance',op:'save',data:{id,category:'Alimentação',reason:'Café',excluded:false}});
 assert.equal(mergeSnapshot(s,snap),0);assert.equal(s.finance[0].reason,'Café');assert.equal(s.finance[0].category,'Alimentação');
 assert.equal(mergeSnapshot(s,{...snap,transactions:[snap.transactions[0]]}),0);assert.equal(s.finance[1].missing,true);assert.ok(!JSON.stringify(visible(s)).includes('fixture-secret'));assert.equal(publicBank(s).connected,true);
 assert.throws(()=>mutate(s,{entity:'finance',op:'delete',data:{id}}));
});
test('invalid credentials and arbitrary item path reject; expired consent reports diagnostics',async()=>{
 assert.throws(()=>configFrom({clientId:'fixture',clientSecret:'fixture-secret',items:['https://example.org'],from:date}));
 const c=configFrom({clientId:'fixture',clientSecret:'fixture-secret',items:[item],from:date});
 const snap=await fetchSnapshot(c,async u=>Response.json(u.endsWith('/auth')?{apiKey:'fixture-key'}:{status:'LOGIN_ERROR',executionStatus:'USER_AUTHORIZATION_EXPIRED'}),date);assert.equal(snap.connections[0].status,'needs_authorization');assert.equal(snap.failures[0].code,'USER_AUTHORIZATION_EXPIRED');
});
test('one failed bank connection does not block successful bank data',async()=>{
 const second='10000000-0000-4000-8000-000000000002',c=configFrom({clientId:'fixture',clientSecret:'fixture-secret',items:[item,second],from:date});
 const snap=await fetchSnapshot(c,async u=>{const url=new URL(u);if(url.pathname==='/auth')return Response.json({apiKey:'fixture-key'});if(url.pathname==='/items/'+second)return Response.json({status:'LOGIN_ERROR'});if(url.pathname==='/items/'+item)return Response.json({status:'UPDATED',connector:{name:'Fixture'}});if(url.pathname==='/accounts')return Response.json({results:[{id:account,type:'BANK',name:'Checking',balance:120}],totalPages:1});return Response.json({results:[{...tx,status:'POSTED'}],next:null})},date);
 assert.equal(snap.transactions.length,1);assert.equal(snap.failures.length,1);
 const s=seedState({email:'fixture@example.test',hash:passwordHash('fixture-password-123')});s.banking=c;mergeSnapshot(s,snap);assert.equal(s.banking.status,'partial');assert.equal(s.finance.length,1);
});
test('reported reserves are separate from bank balance; unavailable reserve is not zero',async()=>{
 const c=configFrom({clientId:'fixture',clientSecret:'fixture-secret',items:[item],from:date});
 const snap=await fetchSnapshot(c,async u=>{const url=new URL(u);if(url.pathname==='/auth')return Response.json({apiKey:'fixture-key'});if(url.pathname.startsWith('/items/'))return Response.json({status:'UPDATED',connector:{name:'MeuPluggy'}});if(url.pathname==='/accounts')return Response.json({results:[{id:account,type:'BANK',name:'Mercado Pago',balance:1000,bankData:{hasReservedBalance:true,reservedBalances:[{name:'Cofrinho fixture',availableAmounts:[{amount:250.35,currencyCode:'BRL'}]}]}}],totalPages:1});return Response.json({results:[],next:null})},date);
 assert.equal(snap.accounts[0].bank,'Mercado Pago');assert.equal(snap.accounts[0].balance,100000);assert.equal(snap.accounts[0].reserves[0].amount,25035);assert.equal(snap.accounts[0].reservesStatus,'available');assert.equal(snap.investmentGroups[0].positions.length,0);
});
