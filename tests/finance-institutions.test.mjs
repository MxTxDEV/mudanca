import test from 'node:test';
import assert from 'node:assert/strict';
import {monthlyBills,liquidBalances,weeklyReview,fixedCosts} from '../public/finance-dashboard.mjs';
import {readPersonalConfig} from '../lib/personal-finance.mjs';
import {budgetBucket} from '../public/financial-plan.mjs';
const today='2027-02-25';
const options={upcoming:true,watchedBanks:['Nubank','Sicoob','Inter','Mercado Pago'],references:[{bank:'Sicoob',min:15000,max:18000,asOf:'2027-02-25'},{bank:'Inter',min:35000,max:35000,asOf:'2027-02-25'}]};
test('current view shows next month bank-issued invoices plus distinct owner estimates; no doubles',()=>{
 const bank={status:'partial',accounts:[{type:'CREDIT',key:'nu',bank:'Nubank',bills:[{due:'2027-03-06',amount:12500,paymentStatus:'unknown'}]},{type:'CREDIT',key:'si',bank:'Sicob',bills:[{due:'2027-02-02',amount:20000,paymentStatus:'unknown'}]},{type:'BANK',bank:'Mercado Pago',key:'mp',balance:5000}]};
 const b=monthlyBills(bank,[],'2027-02',today,options);
 assert.equal(b.groups.length,4);assert.equal(b.currentConfirmed,12500);assert.equal(b.referenceCount,2);assert.equal(b.combinedMin,62500);assert.equal(b.combinedMax,65500);
 bank.accounts[1].bills.push({due:'2027-03-01',amount:17000,paymentStatus:'unknown'});
 const c=monthlyBills(bank,[],'2027-02',today,options);assert.equal(c.currentConfirmed,29500);assert.equal(c.referenceCount,1);assert.equal(c.combinedMin,64500);assert.equal(c.combinedMax,64500);
 assert.equal(monthlyBills(bank,[],'2027-01',today,{...options,upcoming:false}).referenceCount,0);
});
test('future pending cycle estimate distinct from bank invoice and owner estimate',()=>{
 const bank={status:'synced',accounts:[{type:'CREDIT',key:'a',bank:'Sicoob',observedOpen:{amount:6500,due:'2027-03-03'}},{type:'CREDIT',key:'b',bank:'Other',observedOpen:{amount:4500,due:'2027-03-10'}}]};
 const b=monthlyBills(bank,[],'2027-02',today,options);assert.equal(b.estimatedOpen,4500);assert.equal(b.referenceCount,2);assert.equal(b.combinedMin,54500);
});
test('balance includes bank cash only, retains negative individual balances and missing bank unknown',()=>{
 const l=liquidBalances({status:'partial',accounts:[{type:'BANK',bank:'Nubank',balance:50000},{type:'CREDIT',bank:'Nubank',balance:80000},{type:'BANK',bank:'Sicoob',balance:-2000},{type:'BANK',bank:'Mercado Pago',balance:0,stale:true}]},options.watchedBanks);
 assert.equal(l.total,50000);assert.equal(l.known,3);assert.equal(l.groups.find(x=>x.bank==='Inter').known,0);assert.equal(l.groups.find(x=>x.bank==='Sicoob').total,-2000);assert.equal(l.partial,true);
});
test('weekly spending uses actual first card purchase date and preserves later installment dates',()=>{
 const p={salary:300000,essential:40,snacks:5,optional:5,buffer:5};
 const r=weeklyReview([{id:'a',title:'Padaria Exemplo',type:'expense',category:'Transfer - PIX',amount:8000,date:'2027-02-24'},{id:'b',card:true,pending:true,type:'expense',title:'TikTok Shop',category:'Other',amount:2000,purchaseDate:'2027-02-23',date:'2027-03-01',installment:1},{id:'c',card:true,type:'expense',title:'Compra futura',category:'Shopping',amount:2000,purchaseDate:'2027-02-23',date:'2027-04-01',installment:2}],p,today,x=>!x.excluded&&x.date<=today);
 assert.equal(r.used.snacks,8000);assert.equal(r.used.optional,2000);assert.equal(r.expenses,10000);assert.equal(r.rows.length,2);assert.ok(r.used.snacks>r.caps.snacks);
 assert.equal(budgetBucket({title:'Padaria Exemplo',category:'Shopping',categoryEdited:true}),'optional');
});
test('private reference parsing, hidden subscriptions and historical expense still included',()=>{
 const p=readPersonalConfig('',JSON.stringify({watchedBanks:['Example'],reportedBills:[{bank:'Example',min:100,max:200,asOf:'2027-02-25'}],fixedOverrides:[{key:'googleai',disabled:true},{key:'chatgpt',baseline:5000},{key:'eleven',currency:'USD',foreignAmount:300,referenceBRL:1700}]}));
 assert.equal(p.reportedBills.length,1);assert.equal(p.watchedBanks[0],'Example');const f=fixedCosts([{type:'expense',title:'Google AI Pro',category:'Assinaturas digitais',amount:1000,date:'2027-01-01'},{type:'expense',title:'Google AI Pro',category:'Assinaturas digitais',amount:1000,date:'2027-02-01'}],'2027-02',()=>true,p.fixedCosts);
 assert.ok(!f.some(x=>x.key==='googleai'||x.name==='Google AI Pro'));assert.equal(f.find(x=>x.key==='chatgpt').expected,5000);assert.equal(f.find(x=>x.key==='eleven').foreignAmount,300);
});
