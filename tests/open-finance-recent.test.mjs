import {test} from 'node:test';
import assert from 'node:assert/strict';
import {configFrom,fetchSnapshot,mergeSnapshot,normalizeTransaction,observedOpenCard,publicBank} from '../lib/pluggy.mjs';
import {seedState,passwordHash} from '../lib/core.mjs';
const uid=n=>'10000000-0000-4000-8000-'+String(n).padStart(12,'0');
const day=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const shift=(d,n)=>{const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)};
const cfg=(items)=>configFrom({clientId:'fixture',clientSecret:'fixture-only',items,from:day});
const tx=(id,aid,fields={})=>({id:uid(id),accountId:aid,type:'DEBIT',amount:32.5,currencyCode:'BRL',date:day,status:'POSTED',description:'Padaria fixture',...fields});
const response=x=>Response.json(x);
test('all connected institutions have distinct credit/consent/absence diagnostics and future card is discovered on next read',async()=>{
 const banks=['Nubank','Sicoob','PicPay','Inter','Mercado Pago'],items=banks.map((_,i)=>uid(i+1)),accountIds=banks.map((_,i)=>uid(i+11));
 let newCard=false;
 const mock=async url=>{const u=new URL(url);if(u.pathname==='/auth')return response({apiKey:'fixture-key'});
 if(u.pathname.endsWith('/resources'))return response({results:[],totalPages:0,page:1});
 if(u.pathname.startsWith('/items/')){
  const i=items.indexOf(u.pathname.split('/').at(-1));
  if(i===3)return response({status:'LOGIN_ERROR',executionStatus:'USER_AUTHORIZATION_EXPIRED',connector:{name:'Banco Inter'},error:{code:'USER_AUTHORIZATION_EXPIRED',message:'PRIVATE-FIXTURE-CODE'}});
  return response({status:'UPDATED',executionStatus:'SUCCESS',lastUpdatedAt:new Date().toISOString(),connector:{name:'MeuPluggy'}});
 }
 if(u.pathname==='/accounts'){const i=items.indexOf(u.searchParams.get('itemId')),mk=(type,id,name)=>({id,itemId:items[i],type,name,currencyCode:'BRL',balance:999.99,creditData:type==='CREDIT'?{balanceCloseDate:shift(day,5),balanceDueDate:shift(day,12),minimumPayment:35}:undefined});
  const rows=[mk(i===4?'BANK':'CREDIT',accountIds[i],banks[i]+(i===4?' Conta':' Mastercard'))];
  if(i===4&&newCard)rows.push(mk('CREDIT',uid(99),'Mercado Pago Visa'));
  return response({results:rows,totalPages:1,page:1});
 }
 if(u.pathname==='/bills'){
  const id=u.searchParams.get('accountId');
  return response({results:id===accountIds[0]?[{id:uid(100),dueDate:shift(day,12),totalAmount:300,payments:[],financeCharges:[]}]:[],totalPages:1,page:1});
 }
 if(u.pathname==='/loans')return response({results:[],totalPages:1,page:1});
 if(u.pathname==='/v2/investments')return response({results:[],next:null});
 if(u.pathname==='/v2/transactions'){
  const aid=u.searchParams.get('accountId'),i=accountIds.indexOf(aid);
  if(u.searchParams.get('dateFrom')!==shift(day,-45))return response({results:[],next:null});
  return response({results:[tx(200+i,aid,{status:i===4?'POSTED':'PENDING',date:day+'T15:04:32.000Z',operationType:i===4?'PIX':null})],next:null});
 }
 throw Error(u.pathname);};
 const s=seedState({email:'fixture@example.test',hash:passwordHash('fixture-password-123')});s.banking=cfg(items);
 s.banking.connections=[{itemKey:'unknown',bank:'Old'}];
 const snap=await fetchSnapshot(s.banking,mock,day);assert.equal(snap.connections.length,5);
 const get=n=>snap.connections.find(d=>d.bank===n);
 assert.equal(get('Nubank').billCount,1);assert.equal(get('Sicoob').billCount,0);assert.equal(get('PicPay').cardCoverage,'returned');
 assert.equal(get('Inter').status,'needs_authorization');assert.equal(get('Mercado Pago').cardCount,0);
 assert.ok(!JSON.stringify(snap.connections).includes('PRIVATE-FIXTURE-CODE'));
 const card=snap.accounts.find(x=>x.bank==='Sicoob');
 assert.equal(card.billsStatus,'empty');assert.equal(card.observedOpen.amount,3250);assert.equal(card.observedOpen.due,shift(day,12));assert.notEqual(card.observedOpen.amount,card.balance);
 assert.equal(snap.transactions.find(x=>x.account.includes('Mercado Pago')).method,'pix');assert.ok(snap.transactions.every(t=>t.timestamp));
 mergeSnapshot(s,snap);assert.equal(publicBank(s).connections.length,5);
 newCard=true;const updated=await fetchSnapshot(s.banking,mock,day);
 assert.equal(updated.connections.find(d=>d.bank==='Mercado Pago').cardCount,1);
});
test('recent windows across all banks precede historical lookup and failing history cannot erase previous saved records',async()=>{
 const items=[uid(1),uid(2)],ids=[uid(11),uid(12)],calls=[];
 const c=cfg(items),s=seedState({email:'fixture@example.test',hash:passwordHash('fixture-password-123')});s.banking=c;
 const a={id:ids[0],type:'BANK',currencyCode:'BRL',label:'Fixture'};
 const old=normalizeTransaction(tx(400,ids[0],{date:shift(day,-150)}),a);s.finance=[old];
 const mock=async url=>{const u=new URL(url);if(u.pathname==='/auth')return response({apiKey:'fixture-key'});
 if(u.pathname.startsWith('/items/'))return response({status:'UPDATED',connector:{name:'Fixture'}});
 if(u.pathname==='/accounts'){const i=items.indexOf(u.searchParams.get('itemId'));return response({results:[{id:ids[i],type:'BANK',name:'Fixture '+i,balance:200}],page:1,totalPages:1})}
 if(u.pathname==='/loans')return response({results:[],page:1,totalPages:1});
 if(u.pathname==='/v2/investments')return response({results:[],next:null});
 if(u.pathname==='/v2/transactions'){
  const from=u.searchParams.get('dateFrom'),aid=u.searchParams.get('accountId');calls.push({from,aid});
  if(from===shift(day,-365))return Response.json({codeDescription:'INVALID_PARAMETERS',message:'DO NOT FORWARD'}, {status:400});
  if(from===shift(day,-45))return response({results:[tx(401+ids.indexOf(aid),aid)],next:null});
  return response({results:[],next:null});
 }throw Error(u.pathname);};
 const snap=await fetchSnapshot(c,mock,day);
 const firstHist=calls.findIndex(x=>x.from===shift(day,-365));assert.equal(calls.slice(0,firstHist).filter(x=>x.from===shift(day,-45)).length,2);
 assert.equal(snap.transactions.length,2);assert.equal(snap.coverage.recentComplete,true);assert.equal(snap.coverage.historyComplete,false);assert.ok(snap.accounts.every(a=>a.coverage.historyStatus==='unavailable'));
 mergeSnapshot(s,snap);assert.equal(s.finance.find(x=>x.id===old.id).missing,undefined);assert.equal(s.finance.length,3);assert.equal(s.banking.status,'partial');
});
test('credit observations do not assign unlinked recent purchases to a past closing date or known bill',()=>{
 const row={card:true,pending:true,type:'expense',date:day,id:'one',amount:1500};
 const observed=observedOpenCard({closing:shift(day,-3),due:shift(day,7)},[row,{...row,id:'two',billId:'existing',amount:3000}],day);
 assert.equal(observed.amount,null);assert.equal(observed.due,null);assert.equal(observed.unassignedAmount,1500);
});
test('no local time is invented when bank supplies date-only or midnight synthetic date; actual source time and debit/pix method retained',()=>{
 const aid=uid(11),a={id:aid,type:'BANK',currencyCode:'BRL',label:'Fixture'};
 assert.equal(normalizeTransaction(tx(1,aid,{date:day+'T03:00:00Z'}),a).timestamp,undefined);
 assert.equal(normalizeTransaction(tx(1,aid,{date:day+'T17:13:23Z',operationType:'CARTAO'}),a).method,'debit');
 assert.equal(normalizeTransaction(tx(2,aid,{date:day+'T17:13:23Z',operationType:'PIX'}),a).timestamp,day+'T17:13:23.000Z');
});
test('expired consent persists diagnostics and stale prior data instead of requiring a successful second bank',async()=>{
 const c=cfg([uid(1)]),s=seedState({email:'fixture@example.test',hash:passwordHash('fixture-password-123')});s.banking=c;
 const snap=await fetchSnapshot(c,async u=>u.endsWith('/auth')?response({apiKey:'fixture'}):response({status:'LOGIN_ERROR',executionStatus:'USER_AUTHORIZATION_EXPIRED',connector:{name:'Inter'}}),day);
 mergeSnapshot(s,snap);assert.equal(s.banking.status,'error');assert.equal(s.banking.connections[0].status,'needs_authorization');assert.equal(s.banking.lastSync,null);
});

test('history storage ceiling does not block new current movements or delete previous rows',()=>{
 const s=seedState({email:'fixture@example.test',hash:passwordHash('fixture-password-123')});s.banking=cfg([uid(1)]);
 const accountKey='bank-key',itemKey='fixture',recentFrom=shift(day,-45),one={source:'pluggy',accountKey,date:shift(day,-100),amount:1,type:'expense',category:'Fixture'};
 s.finance=Array.from({length:5999},(_,i)=>({...one,id:'old-'+i}));
 const snap={accounts:[{key:accountKey,itemKey,type:'BANK',bank:'Fixture',transactionStatus:'available',coverage:{completeRanges:[{from:recentFrom,to:day}],historyStatus:'available'}}],transactions:[{...one,id:'new-recent',date:day},{...one,id:'new-historical',date:shift(day,-200)}],from:shift(day,-365),to:day,failures:[],investmentGroups:[],loanGroups:[],connections:[{itemKey,bank:'Fixture',status:'available',historyComplete:true,issues:[]}],coverage:{recentFrom,historyComplete:true,transactionCount:2}};
 assert.equal(mergeSnapshot(s,snap),1);assert.equal(s.finance.length,6000);assert.ok(s.finance.some(row=>row.id==='new-recent'));assert.ok(s.finance.some(row=>row.id==='old-5998'));assert.ok(!s.finance.some(row=>row.id==='new-historical'));assert.equal(s.banking.connections[0].historyComplete,false);assert.equal(s.banking.status,'partial');
});
