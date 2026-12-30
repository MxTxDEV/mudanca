import {defaultPlan} from '../public/financial-plan.mjs';
// Public repository; owner-specific values are supplied only through sensitive
// server environment configuration and returned by the authenticated endpoint.
const templateKeys={claude:'Claude Pro',internet:'Internet residencial',vivo:'Vivo · telefone',youtube:'YouTube Premium',eleven:'ElevenLabs',chatgpt:'ChatGPT',googleai:'Google AI Pro'};
const moneyValue=v=>Number.isSafeInteger(v)&&v>=0&&v<=100000000000;
const dateValue=v=>typeof v==='string'&&/^20\d{2}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const safeText=(v,limit,fallback='')=>typeof v==='string'?v.trim().slice(0,limit):fallback;
const decode=raw=>{try{return JSON.parse(raw)||{}}catch{return {}}};
export function readPersonalConfig(raw,referenceRaw){
 // Explicit arguments are isolated fixtures; normal runtime reads both secrets.
 if(arguments.length===0){raw=process.env.PROGRESS_PERSONAL_CONFIG;referenceRaw=process.env.PROGRESS_FINANCE_REFERENCES}
 const x=decode(raw),r=decode(referenceRaw),plan=x.plan;
 const valid=plan&&['salary','goal','monthlyTarget','essentialsMonthly'].every(k=>moneyValue(plan[k]))&&plan.goal>0&&['essential','snacks','optional','buffer'].every(k=>Number.isFinite(plan[k])&&plan[k]>=0&&plan[k]<=100)&&plan.essential+plan.snacks+plan.optional+plan.buffer<=100;
 const fixedCosts=Object.entries(templateKeys).map(([key,name])=>{
  const base=Array.isArray(x.fixedCosts)?x.fixedCosts.find(t=>t?.key===key):null,override=Array.isArray(r.fixedOverrides)?r.fixedOverrides.find(t=>t?.key===key):null;
  const f={...base,...override};
  return {key,name:safeText(f.name,100,name),baseline:moneyValue(f.baseline)?f.baseline:null,note:safeText(f.note,220,'Aguardando identificação da cobrança'),disabled:f.disabled===true,...(typeof f.futureMonth==='string'&&/^20\d\d-(0[1-9]|1[0-2])$/.test(f.futureMonth)&&moneyValue(f.futureAmount)?{futureMonth:f.futureMonth,futureAmount:f.futureAmount}:{}),...(f.currency==='USD'&&moneyValue(f.foreignAmount)?{currency:f.currency,foreignAmount:f.foreignAmount,...(moneyValue(f.referenceBRL)?{referenceBRL:f.referenceBRL}:{})}:{})};
 });
 const watchedBanks=Array.isArray(r.watchedBanks)?[...new Set(r.watchedBanks.map(v=>safeText(v,60)).filter(Boolean))].slice(0,15):[];
 const reportedBills=Array.isArray(r.reportedBills)?r.reportedBills.filter(v=>v&&safeText(v.bank,60)&&moneyValue(v.min)&&moneyValue(v.max)&&v.max>=v.min&&dateValue(v.asOf)).slice(0,15).map(v=>({bank:safeText(v.bank,60),min:v.min,max:v.max,asOf:v.asOf})): [];
 return {plan:valid?{...defaultPlan,...Object.fromEntries(['salary','goal','monthlyTarget','essentialsMonthly','essential','snacks','optional','buffer'].map(k=>[k,plan[k]]))}:null,fixedCosts,displayName:safeText(x.displayName,60),watchedBanks,reportedBills};
}
