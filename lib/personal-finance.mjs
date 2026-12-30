import {defaultPlan} from '../public/financial-plan.mjs';
// This repository is public. Never put personal values or receipt data here.
// The deployment owner can optionally supply a server-only private config.
const templateKeys={claude:'Claude Pro',internet:'Internet residencial',vivo:'Vivo · telefone',youtube:'YouTube Premium',eleven:'ElevenLabs',chatgpt:'ChatGPT',googleai:'Google AI Pro'};
export function readPersonalConfig(raw=process.env.PROGRESS_PERSONAL_CONFIG){
 const generic={plan:null,fixedCosts:Object.entries(templateKeys).map(([key,name])=>({key,name,baseline:null,note:'Aguardando identificação da cobrança'})),displayName:''};
 if(!raw)return generic;
 try{
  const x=JSON.parse(raw),plan=x.plan;
  const valid=plan&&['salary','goal','monthlyTarget','essentialsMonthly'].every(k=>Number.isSafeInteger(plan[k])&&plan[k]>=0&&plan[k]<=100000000000)&&plan.goal>0&&['essential','snacks','optional','buffer'].every(k=>Number.isFinite(plan[k])&&plan[k]>=0&&plan[k]<=100)&&plan.essential+plan.snacks+plan.optional+plan.buffer<=100;
  const fixedCosts=generic.fixedCosts.map(item=>{
   const f=Array.isArray(x.fixedCosts)&&x.fixedCosts.find(t=>t.key===item.key);
   if(!f)return item;
   return {...item,name:typeof f.name==='string'?f.name.slice(0,100):item.name,baseline:Number.isSafeInteger(f.baseline)&&f.baseline>=0?f.baseline:null,note:typeof f.note==='string'?f.note.slice(0,220):item.note,...(typeof f.futureMonth==='string'&&/^20\d\d-(0[1-9]|1[0-2])$/.test(f.futureMonth)&&Number.isSafeInteger(f.futureAmount)&&f.futureAmount>=0?{futureMonth:f.futureMonth,futureAmount:f.futureAmount}:{})};
  });
  return {plan:valid?{...defaultPlan,...Object.fromEntries(['salary','goal','monthlyTarget','essentialsMonthly','essential','snacks','optional','buffer'].map(k=>[k,plan[k]]))}:null,fixedCosts,displayName:typeof x.displayName==='string'?x.displayName.slice(0,60):''};
 }catch{return generic}
}
