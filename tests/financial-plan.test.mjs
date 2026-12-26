import {test} from 'node:test';import assert from 'node:assert/strict';
import {budgetBucket,planFor,portfolio,expectedSystems} from '../public/financial-plan.mjs';
import {seedState,passwordHash,mutate,visible} from '../lib/core.mjs';
test('budget maps food out, essential, leisure and unknown conservatively',()=>{
 assert.equal(budgetBucket({category:'Eating out'}),'snacks');
 assert.equal(budgetBucket({category:'Pix'}),'review');
 assert.equal(budgetBucket({category:'Groceries'}),'essential');
 assert.equal(budgetBucket({category:'Shopping'}),'optional');
 const b=planFor({salary:400000,monthlyTarget:120000},[{category:'Eating out',amount:25000,type:'expense'},{category:'Eating out',amount:90000,type:'expense',excluded:true}],x=>!x.excluded,200000);
 assert.equal(b.limits.snacks,20000);assert.equal(b.over,5000);assert.equal(b.recommended,0);assert.equal(b.shortfall,20000);
});
test('portfolio does not count same-cofrinho investment twice; manual positions distinct',()=>{
 const p=portfolio({accounts:[{type:'BANK',itemKey:'a',bank:'Fixture',reserves:[{name:'Reserva',amount:10000}]}],investmentGroups:[{itemKey:'a',bank:'Fixture',positions:[{name:'Duplicate',balance:10000}]},{itemKey:'b',bank:'Other',positions:[{name:'CDB',balance:2500}]}]},[{name:'External',bank:'Third',amount:200}]);
 assert.equal(p.total,12700);assert.equal(p.omitted.length,1);
});
test('recurring forecast counts active contracts only, adjusts share',()=>{
 const rows=[{amount:20000,share:50,status:'active',start:'2027-01-01'},{amount:10000,share:100,status:'paused',start:'2026-01-01'}];
 assert.deepEqual(expectedSystems(rows,'2027-01'),{gross:20000,own:10000,count:1,saleGross:0,saleOwn:0,saleCount:0});assert.equal(expectedSystems(rows,'2026-12').count,0);
});
test('legacy state can save and update plan, monthly commitments and contract without exposing secrets',()=>{
 const s=seedState({email:'fixture@fixture.test',hash:passwordHash('fixture-password-long')});
 const profile={salary:400000,goal:10000000,monthlyTarget:100000,essentialsMonthly:160000,essential:40,snacks:5,optional:5,buffer:5};
 mutate(s,{entity:'financialPlan',op:'save',data:profile});
 assert.throws(()=>mutate(s,{entity:'financialPlan',op:'save',data:{...profile,essential:99}}),{status:400});
 mutate(s,{entity:'commitments',op:'save',data:{month:'2027-01',amount:200000,notes:'estimate'}});
 mutate(s,{entity:'systems',op:'save',data:{name:'Demo',amount:20000,share:50,day:5,start:'2027-01-01',status:'active'}});
 mutate(s,{entity:'positions',op:'save',data:{name:'Demo',bank:'Fixture',amount:10000}});
 const v=visible(s);assert.equal(v.financialPlan.salary,400000);assert.equal(v.commitments['2027-01'].amount,200000);assert.equal(v.systems.length,1);assert.equal(v.positions.length,1);assert.equal(v.account,undefined);
});

test('one-time sale appears only in receipt month; old contracts continue recurring',()=>{
 const rows=[{amount:20000,share:50,status:'active',start:'2027-01-01'},{kind:'sale',amount:100000,share:40,status:'active',start:'2027-02-15'},{kind:'sale',amount:5000,share:100,status:'paused',start:'2027-02-24'}];
 assert.deepEqual(expectedSystems(rows,'2027-02'),{gross:20000,own:10000,count:1,saleGross:100000,saleOwn:40000,saleCount:1});
 assert.equal(expectedSystems(rows,'2027-03').saleOwn,0);assert.equal(expectedSystems(rows,'2027-03').own,10000);assert.equal(expectedSystems(rows,'2027-01').saleCount,0);
});
test('server validates type and accepts sale without monthly day',()=>{
 const s=seedState({email:'fixture@fixture.test',hash:passwordHash('fixture-password-long')});
 const d={kind:'sale',name:'Demo sale',amount:100000,share:50,start:'2027-02-28',status:'active'};
 mutate(s,{entity:'systems',op:'save',data:d});assert.equal(s.systems[0].kind,'sale');assert.equal(s.systems[0].day,28);
 assert.throws(()=>mutate(s,{entity:'systems',op:'save',data:{...d,kind:'invalid'}}),{status:400});
 mutate(s,{entity:'systems',op:'save',data:{...d,id:s.systems[0].id,kind:'monthly',day:10}});assert.equal(s.systems[0].kind,'monthly');
});

test('period navigation rolls year forward and back, chart forecasts selected year',async()=>{
 const {validMonth,moveMonth,systemYear,systemsInMonth}=await import('../public/financial-plan.mjs');
 assert.equal(validMonth('2027-13'),false);assert.equal(moveMonth('2026-12',1),'2027-01');assert.equal(moveMonth('2027-01',-1),'2026-12');assert.equal(moveMonth('2049-12',1),null);
 const rows=[{amount:20000,share:50,status:'active',start:'2027-01-01'},{kind:'sale',amount:100000,share:50,status:'active',start:'2027-02-15'}];const year=systemYear(rows,'2027');
 assert.equal(year.length,12);assert.equal(year[1].saleOwn,50000);assert.equal(year[2].saleOwn,0);assert.equal(year[2].own,10000);
 assert.equal(systemsInMonth(rows,'2027-01').length,1);assert.equal(systemsInMonth(rows,'2027-02').length,2);assert.equal(systemsInMonth(rows,'2027-03',true).length,2);
});

test('trend keeps imported refunds separate and includes physical cash once',async()=>{
 const {financeSeries,expenseGroups,lastMonths,paymentMethods}=await import('../public/financial-plan.mjs');
 const rows=[{date:'2027-01-03',type:'expense',amount:2500,category:'Lanches',method:'cash'},{date:'2027-01-04',type:'income',amount:5000,category:'Venda',method:'cash'},{date:'2027-01-05',type:'income',amount:900,card:true},{date:'2027-01-06',type:'expense',amount:2500,excluded:true,category:'Lanches'}];
 assert.deepEqual(financeSeries(rows,['2027-01'],x=>!x.excluded),[{month:'2027-01',income:5000,expense:2500,creditRefund:900,count:3}]);
 assert.deepEqual(expenseGroups(rows,x=>!x.excluded),[['Lanches',2500]]);
 assert.deepEqual(lastMonths('2027-01',2),['2026-12','2027-01']);assert.equal(paymentMethods.cash,'Dinheiro físico');
});
test('manual cash payment method persists and validation rejects unknown method',()=>{
 const s=seedState({email:'fixture@fixture.test',hash:passwordHash('fixture-password-long')});
 const d={type:'expense',title:'Café teste',amount:700,category:'Lanches',date:'2027-01-08',method:'cash'};
 mutate(s,{entity:'finance',op:'save',data:d});assert.equal(visible(s).finance[0].method,'cash');
 assert.throws(()=>mutate(s,{entity:'finance',op:'save',data:{...d,method:'invalid'}}),{status:400});
 mutate(s,{entity:'finance',op:'save',data:{...d,id:s.finance[0].id,method:'cash',amount:800}});assert.equal(s.finance[0].amount,800);
 mutate(s,{entity:'finance',op:'delete',data:{id:s.finance[0].id}});assert.equal(s.finance.length,0);
});
