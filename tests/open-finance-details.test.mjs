import {test} from 'node:test';
import assert from 'node:assert/strict';
import {normalizeAccountDetails,normalizeInvestmentPosition,normalizeBill} from '../lib/pluggy.mjs';
test('bank accounting and available balances stay distinct; absent is null',()=>{
 const a=normalizeAccountDetails({type:'BANK',balance:100,bankData:{closingBalance:150,automaticallyInvestedBalance:22,overdraftContractedLimit:200,overdraftUsedLimit:0,unarrangedOverdraftAmount:0}});
 assert.deepEqual(a,{accountingBalance:15000,blockedBalance:5000,automaticallyInvestedBalance:2200,overdraftContracted:20000,overdraftUsed:0,unarrangedOverdraft:0});
 assert.equal(normalizeAccountDetails({type:'BANK',balance:0}).blockedBalance,null);
});
test('card details keep lines separate and never retain card identifiers except four digits',()=>{
 const a=normalizeAccountDetails({type:'CREDIT',number:'1234567890123456',creditData:{brand:'VISA',level:'GOLD',isLimitFlexible:false,disaggregatedCreditLimits:[{identificationNumber:'SECRET',lineName:'CREDITO_A_VISTA',limitAmount:1000,availableAmount:400,usedAmount:600},{limitAmount:20,limitAmountCurrencyCode:'USD'}]}});
 assert.equal(a.cardBrand,'VISA');assert.equal(a.cardLastFour,null);assert.equal(a.creditLines[0].limit,100000);assert.equal(a.creditLines[1].limit,null);assert.ok(!JSON.stringify(a).includes('SECRET'));assert.equal(normalizeAccountDetails({type:'CREDIT',number:'1234'}).cardLastFour,'1234');
});
test('investment details preserve signed profit and unknown values, and bill installment flag is optional',()=>{
 const p=normalizeInvestmentPosition({name:'CDB',balance:110,amountOriginal:100,amountProfit:-1.5,rate:110,rateType:'CDI',dueDate:'2027-01-10'});
 assert.equal(p.original,10000);assert.equal(p.profit,-150);assert.equal(p.withdrawable,null);assert.equal(p.maturity,'2027-01-10');assert.equal(p.rate,110);
 assert.equal(normalizeBill({dueDate:'2027-01-10',totalAmount:100,allowsInstallments:false}).allowsInstallments,false);
});
