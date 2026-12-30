import {readPersonalConfig} from '../lib/personal-finance.mjs';
const fixture=readPersonalConfig(JSON.stringify({plan:{salary:400000,essential:40,snacks:5,optional:5,buffer:5,goal:900000,monthlyTarget:50000,essentialsMonthly:160000},fixedCosts:[{key:'claude',baseline:8500,note:'Fixture'},{key:'eleven',baseline:null,note:'Fixture'},{key:'googleai',baseline:1234,futureMonth:'2027-03',futureAmount:9850}]}));
const PERSONAL_PLAN=fixture.plan,fixedTemplates=fixture.fixedCosts;
import {test} from 'node:test';import assert from 'node:assert/strict';
import {monthlyBills,debtOverview,fixedCosts,weeklyReview,candleWeeks,investmentDeposits,suggestedAporte} from '../public/finance-dashboard.mjs';
import {seedState,passwordHash,mutate,visible} from '../lib/core.mjs';
test('bill month follows actual due dates, never estimates from card balance or purchases',()=>{
 const b={status:'synced',accounts:[{type:'CREDIT',key:'a',balance:20000,bills:[{due:'2027-01-05',amount:12000,paymentStatus:'settled',remaining:0},{due:'2026-12-27',amount:30000}]},{type:'CREDIT',key:'b',balance:40000,bills:[]}]};
 const r=monthlyBills(b,[{type:'expense',card:true,date:'2027-01-10',amount:4000}], '2027-01','2027-01-15');
 assert.equal(r.total,12000);assert.equal(r.paid,12000);assert.equal(r.details[1].amount,null);assert.equal(r.partial,true);assert.equal(r.openPurchases,4000);
});
test('external car debts save nulls instead of invented figures, update and delete',()=>{
 const s=seedState({email:'demo@fixture.test',hash:passwordHash('test-password-long')});
 mutate(s,{entity:'externalDebts',op:'save',data:{name:'Carro',balance:2000000,monthly:100000,nextDue:'2027-01-10',remainingInstallments:20}});
 const d=visible(s).externalDebts[0];assert.equal(d.balance,2000000);assert.equal(d.monthly,100000);
 mutate(s,{entity:'externalDebts',op:'save',data:{...d,balance:null}});assert.equal(visible(s).externalDebts[0].balance,null);
 assert.throws(()=>mutate(s,{entity:'externalDebts',op:'save',data:{...d,balance:-100}}),{status:400});
 mutate(s,{entity:'externalDebts',op:'delete',data:{id:d.id}});assert.equal(visible(s).externalDebts.length,0);
});
test('budget and fixed subscription distinguish actual charge vs forecast',()=>{
 const rows=[{type:'expense',date:'2026-12-24',title:'Anthropic Claude',amount:8500},{type:'expense',date:'2026-12-03',title:'Eleven Labs',amount:320}];
 const f=fixedCosts(rows,'2026-12',()=>true,fixedTemplates);assert.equal(f.find(x=>x.key==='claude').actual,8500);assert.equal(f.find(x=>x.key==='eleven').expected,null);assert.equal(f.find(x=>x.key==='eleven').actual,320);
 assert.equal(fixedCosts(rows,'2027-03',()=>true,fixedTemplates).find(x=>x.key==='googleai').expected,9850);
 const w=weeklyReview([{type:'expense',date:'2027-01-04',category:'Eating out',amount:6000}],PERSONAL_PLAN,'2027-01-06',()=>true,'2026-12-01',{connected:true,status:'synced'});
 assert.equal(w.caps.snacks,4615);assert.equal(w.used.snacks,6000);assert.equal(w.complete,false);
});
test('investment cash moves count once; no positive economy candle in open/partial weeks',()=>{
 const b={from:'2026-12-01',connected:true,status:'synced',accounts:[{key:'a',itemKey:'i'}],investmentGroups:[{itemKey:'i',transactionsStatus:'available',transactions:[{id:'x',date:'2027-01-04',type:'BUY',direction:'deposit',amount:5000}]}]};
 const rows=[{type:'expense',date:'2027-01-04',amount:5000,accountKey:'a',excluded:true,investmentTransfer:true,investmentDirection:'deposit'},{type:'expense',date:'2027-01-05',amount:1000,category:'Lanches'}];
 assert.equal(investmentDeposits(b,rows,'2027-01-04','2027-01-10').total,5000);
 const w=candleWeeks(rows,b,PERSONAL_PLAN,'2027-01-12',x=>!x.excluded,2);assert.equal(w[0].deposit,5000);assert.equal(w[0].spent,1000);assert.ok(w[0].economy>0);assert.equal(w[1].economy,null);
 assert.equal(candleWeeks(rows,{...b,status:'partial'},PERSONAL_PLAN,'2027-01-12',x=>!x.excluded,2)[0].economy,null);
});
test('projection flags missing loans/bills and does not claim guaranteed money',()=>{
 const d=debtOverview({status:'partial',loanGroups:[{status:'stale',bank:'Fixture',loans:[{name:'Loan',outstanding:120000}]}]},[{name:'Car',monthly:40000,balance:null}]);
 const b=monthlyBills({},[],'2027-01','2027-01-01');
 assert.equal(d.total,120000);assert.equal(d.partial,true);assert.equal(suggestedAporte(PERSONAL_PLAN,d,b,{}).uncertain,true);
});

test('private configuration is validated; generic state exposes no personal assumptions',()=>{assert.equal(readPersonalConfig('').plan,null);assert.ok(readPersonalConfig('').fixedCosts.every(x=>x.baseline===null));assert.equal(readPersonalConfig('{bad').plan,null);});
