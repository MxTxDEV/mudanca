import {readPersonalConfig} from './personal-finance.mjs';
import {routineSections,routineView} from '../public/routine-model.mjs';
import {careSteps,skinTypes,concerns,scalpStates,productTypes,careDefault,dailyCare} from '../public/care-model.mjs';
import {isPlanned,lifeAreas} from '../public/planner-model.mjs';
import {groups,exerciseById,validGroups,suggestedExercises,mealTypes} from '../public/health-model.mjs';
import {publicBank,recordInvestmentSnapshot} from './pluggy.mjs';
import {randomBytes,randomUUID,scryptSync,timingSafeEqual,createHash,createCipheriv,createDecipheriv} from 'node:crypto';
export const MAX_STATE=1_500_000;
const fail=(status,message)=>Object.assign(new Error(message),{status});
export const hashToken=v=>createHash('sha256').update(v).digest('hex');
const opts={N:16384,r:8,p:1,maxmem:64*1024*1024};
export function passwordHash(pw,salt=randomBytes(16).toString('hex')){
 if(typeof pw!=='string'||pw.length<12||pw.length>128)throw fail(400,'Use de 12 a 128 caracteres.');
 return salt+':'+scryptSync(pw,Buffer.from(salt,'hex'),64,opts).toString('hex');
}
export function verifyPassword(pw,stored){
 if(typeof pw!=='string'||pw.length>128||typeof stored!=='string'||!/^([a-f0-9]{32}):([a-f0-9]{128})$/.test(stored))return false;
 const [salt,digest]=stored.split(':');return timingSafeEqual(scryptSync(pw,Buffer.from(salt,'hex'),64,opts),Buffer.from(digest,'hex'));
}
export function encrypt(data,key){
 if(!/^[0-9a-f]{64}$/.test(key??''))throw fail(503,'Configuração segura ausente.');
 let json=Buffer.from(JSON.stringify(data));if(json.length>MAX_STATE)throw fail(413,'Limite de dados atingido. Exporte e solicite ampliação.');
 const iv=randomBytes(12), c=createCipheriv('aes-256-gcm',Buffer.from(key,'hex'),iv);c.setAAD(Buffer.from('mudanca:v1'));
 const body=Buffer.concat([c.update(json),c.final()]);return JSON.stringify({v:1,iv:iv.toString('base64'),tag:c.getAuthTag().toString('base64'),data:body.toString('base64')});
}
export function decrypt(raw,key){
 const x=JSON.parse(raw);if(x.v!==1||! /^[0-9a-f]{64}$/.test(key??''))throw fail(503,'Configuração segura ausente.');
 const d=createDecipheriv('aes-256-gcm',Buffer.from(key,'hex'),Buffer.from(x.iv,'base64'));d.setAAD(Buffer.from('mudanca:v1'));d.setAuthTag(Buffer.from(x.tag,'base64'));
 return JSON.parse(Buffer.concat([d.update(Buffer.from(x.data,'base64')),d.final()]).toString('utf8'));
}
const str=(v,max=200,required=true)=>{if(typeof v!=='string'||v.length>max||required&&!v.trim())throw fail(400,'Confira os textos informados.');return v.trim()};
const num=(v,min,max)=>{if(!Number.isFinite(v)||v<min||v>max)throw fail(400,'Valor fora do limite.');return v};
const int=(v,min,max)=>{num(v,min,max);if(!Number.isInteger(v))throw fail(400,'Valor inteiro necessário.');return v};
const one=(v,values)=>{if(!values.includes(v))throw fail(400,'Opção inválida.');return v};
const date=v=>{if(typeof v!=='string'||!/^20[2-4]\d-\d{2}-\d{2}$/.test(v)||new Date(v+'T00:00:00Z').toString()==='Invalid Date'||new Date(v+'T00:00:00Z').toISOString().slice(0,10)!==v)throw fail(400,'Data inválida.');return v};
const time=v=>{if(v===''||v==null)return '';if(typeof v!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(v))throw fail(400,'Horário inválido.');return v};
const id=v=>{if(typeof v!=='string'||! /^[a-zA-Z0-9_-]{1,80}$/.test(v))throw fail(400,'ID inválido.');return v};
const optional=(v,fn)=>v==null||v===''?null:fn(v);
const exists=(arr,key)=>arr.find(x=>x.id===key);
const kinds=['Finanças','Patrimônio','Saúde','Estudos','Pessoal','Carreira','Outro'];
const audit=(s,action,entity='sistema',record='')=>{s.audit.unshift({id:randomUUID(),at:new Date().toISOString(),action,entity,record});s.audit=s.audit.slice(0,1200)};
function goal(s,g,old){return {id:old?.id??randomUUID(),title:str(g.title,100),category:one(g.category,kinds),description:str(g.description??'',500,false),target:optional(g.target,v=>num(v,0,1e10)),current:optional(g.current,v=>num(v,0,1e10)),unit:str(g.unit??'',25,false),deadline:optional(g.deadline,date),archived:!!g.archived}}
function trail(s,t,old){const goalId=id(t.goalId);if(!exists(s.goals,goalId))throw fail(400,'Meta não encontrada.');
 let parentId=optional(t.parentId,id),depth=0,seen=new Set([old?.id]);let p=parentId;
 while(p){if(seen.has(p)||++depth>8)throw fail(400,'Ramificação inválida.');seen.add(p);const parent=exists(s.trails,p);if(!parent||parent.goalId!==goalId)throw fail(400,'Trilha pai inválida.');p=parent.parentId}
 if(old&&old.goalId!==goalId)throw fail(400,'Não é possível mover a trilha para outra meta.');
 return {id:old?.id??randomUUID(),goalId,parentId,title:str(t.title,120),description:str(t.description??'',500,false),done:!!t.done}
}
function weeklyDays(repeat,days){if(repeat!=='weekly')return [];if(!Array.isArray(days)||!days.length||days.length>7||new Set(days).size!==days.length)throw fail(400,'Selecione os dias da semana.');return days.map(d=>int(d,0,6)).sort()}
function action(s,a,old){const goalId=optional(a.goalId,id),trailId=optional(a.trailId,id);
 if(goalId&&!exists(s.goals,goalId))throw fail(400,'Meta inválida.');if(trailId&&(!exists(s.trails,trailId)||exists(s.trails,trailId).goalId!==goalId))throw fail(400,'Trilha inválida.');
 const title=str(a.title,140);return {id:old?.id??randomUUID(),title:/^eu vou\b/i.test(title)?title:'Eu vou '+title[0].toLowerCase()+title.slice(1),goalId,trailId,date:date(a.date),repeat:one(a.repeat??'once',['once','daily','weekly']),time:time(a.time??old?.time),weekdays:weeklyDays(a.repeat??'once',a.weekdays??old?.weekdays),archived:!!a.archived}}
function finance(s,f,old){if(old?.source==='pluggy')return {...old,category:str(f.category,60),reason:str(f.reason??'',400,false),excluded:one(f.excluded??old.excluded,[true,false]),categoryEdited:true,exclusionEdited:true};return {id:old?.id??randomUUID(),date:date(f.date),type:one(f.type,['income','expense']),amount:int(f.amount,1,100_000_000_000),category:str(f.category,60),title:str(f.title,100),reason:str(f.reason??'',400,false),method:one(f.method??old?.method??'other',['cash','pix','debit','credit','other']),excluded:!!f.excluded}}
function health(s,h){return {date:date(h.date),gym:one(h.gym??null,[null,true,false]),smokeFree:one(h.smokeFree??null,[null,true,false]),sleptWell:one(h.sleptWell??null,[null,true,false]),presence:one(h.presence??null,[null,true,false]),bedtime:time(h.bedtime),wake:time(h.wake),weight:optional(h.weight,v=>num(v,20,350)),waist:optional(h.waist,v=>num(v,20,300)),chest:optional(h.chest,v=>num(v,20,300)),arm:optional(h.arm,v=>num(v,10,100)),notes:str(h.notes??'',500,false)}}
function study(s,t,old){return {id:old?.id??randomUUID(),date:date(t.date),kind:one(t.kind,['Leitura','Estudo','Reflexão']),title:str(t.title,120),minutes:int(t.minutes??0,0,1440),notes:str(t.notes??'',1500,false),...(old?.actionId?{actionId:old.actionId}:{})}}
function review(s,r){return {date:date(r.date),wins:str(r.wins??'',2000,false),improve:str(r.improve??'',2000,false),next:str(r.next??'',2000,false),score:optional(r.score,v=>int(v,1,10))}}
function recurring(s,d,old){const kind=one(d.kind??old?.kind??'monthly',['monthly','sale']),start=date(d.start);return {id:old?.id??randomUUID(),kind,name:str(d.name,100),client:str(d.client??'',100,false),amount:int(d.amount,1,10000000000),share:num(d.share,0,100),day:kind==='monthly'?int(d.day,1,31):Number(start.slice(-2)),start,status:one(d.status,['active','paused']),notes:str(d.notes??'',400,false)}}
function position(s,d,old){return {id:old?.id??randomUUID(),name:str(d.name,100),bank:str(d.bank,100),amount:int(d.amount,0,100000000000),notes:str(d.notes??'',400,false)}}
function externalDebt(s,d,old){return {id:old?.id??randomUUID(),name:str(d.name,100),balance:optional(d.balance,v=>int(v,0,100000000000)),monthly:optional(d.monthly,v=>int(v,0,100000000000)),nextDue:optional(d.nextDue,date),remainingInstallments:optional(d.remainingInstallments,v=>int(v,0,1000)),notes:str(d.notes??"",400,false)}}
function financialPlan(d){const p={progress2027:true,salary:int(d.salary,0,100000000000),goal:int(d.goal,1,100000000000),monthlyTarget:int(d.monthlyTarget,0,100000000000),essentialsMonthly:int(d.essentialsMonthly??0,0,100000000000)};for(const k of ['essential','snacks','optional','buffer'])p[k]=num(d[k],0,100);if(p.essential+p.snacks+p.optional+p.buffer>100)throw fail(400,'Os percentuais não podem ultrapassar 100%.');return p}
function meal(s,d,old){return {id:old?.id??randomUUID(),date:date(d.date),time:time(d.time),kind:one(d.kind,Object.keys(mealTypes)),title:str(d.title,160),portion:str(d.portion??'',100,false),calories:optional(d.calories,v=>int(v,0,10000)),protein:optional(d.protein,v=>num(v,0,1000)),notes:str(d.notes??'',400,false)}}
const emptySeries=()=>({kg:null,reps:null,failure:false,done:false});
function workoutPlan(s,d,old){
 const type=one(d.type,['strength','run']),day=date(d.date);if(old&&old.type!==type)throw fail(400,'Não é possível trocar o tipo deste treino.');
 const title=str(d.title,120),notes=str(d.notes??'',500,false);
 if(type==='run')return {id:old?.id??randomUUID(),actionId:old?.actionId??null,type,date:day,title,notes,groups:[],exercises:[],targetMinutes:optional(d.targetMinutes,v=>int(v,1,600)),targetKm:optional(d.targetKm,v=>num(v,0.1,200)),minutes:old?.minutes??null,km:old?.km??null,effort:old?.effort??''};
 if(!validGroups(d.groups))throw fail(400,'Selecione os grupos musculares.');
 let ids=d.exerciseIds??suggestedExercises(d.groups).map(e=>e.id);if(!Array.isArray(ids)||!ids.length||ids.length>12||new Set(ids).size!==ids.length||ids.some(id=>!exerciseById(id)||!d.groups.includes(exerciseById(id).group))||d.groups.some(g=>!ids.some(id=>exerciseById(id)?.group===g)))throw fail(400,'Escolha até 12 exercícios dos grupos selecionados.');
 if(old?.exercises.some(e=>!ids.includes(e.exerciseId)&&e.series.some(x=>x.done||x.kg!==null||x.reps!==null)))throw fail(409,'Não remova exercícios que já têm séries registradas.');
 const list=ids.map(id=>{const prev=old?.exercises.find(e=>e.exerciseId===id);if(prev)return prev;const e=exerciseById(id);return {exerciseId:id,min:e.min,max:e.max,series:Array.from({length:e.sets},emptySeries)}});
 return {id:old?.id??randomUUID(),actionId:old?.actionId??null,type,date:day,title,notes,groups:[...d.groups],exercises:list};
}
function nutritionSettings(d){return {calorieGoal:optional(d.calorieGoal,v=>int(v,1000,10000)),breakfast:time(d.breakfast),lunch:time(d.lunch),snack:time(d.snack),dinner:time(d.dinner),professional:str(d.professional??'',1000,false)}}
const validators={goals:goal,trails:trail,actions:action,finance,studies:study,systems:recurring,positions:position,externalDebts:externalDebt,meals:meal};
export function visible(s){const personal=readPersonalConfig();return {goals:s.goals,trails:s.trails,actions:s.actions,checks:s.checks,finance:s.finance,health:s.health,studies:s.studies,reviews:s.reviews,dailyReviews:s.dailyReviews??[],investmentHistory:s.investmentHistory??[],workouts:s.workouts??[],meals:s.meals??[],nutritionSettings:s.nutritionSettings??null,care:s.care??careDefault(),routine:routineView(s.routine),planner:s.planner??{days:[],inbox:[],notes:[],life:[],maps:[],settings:{}},suggestions:s.suggestions,audit:s.audit,banking:publicBank(s),financialPlan:s.financialPlan?.progress2027?s.financialPlan:personal.plan??s.financialPlan??null,fixedCosts:personal.fixedCosts,displayName:personal.displayName,watchedBanks:personal.watchedBanks,reportedBills:personal.reportedBills,commitments:s.commitments??{},externalDebts:s.externalDebts??[],systems:s.systems??[],positions:s.positions??[],revision:s.revision}}
export function seedState({email,hash,seed={},now=Date.now()}){
 if(typeof email!=='string'||!email.includes('@')||!/^([a-f0-9]{32}):([a-f0-9]{128})$/.test(hash??''))throw fail(503,'Conta inicial não configurada.');
 const s={version:1,revision:0,account:{email:email.toLowerCase(),hash,mustChange:true,expires:now+7*86400000},sessions:[],attempts:{count:0,until:0},goals:[],trails:[],actions:[],checks:[],finance:[],health:[],studies:[],reviews:[],suggestions:[],audit:[]};
 for(const g of (seed.goals??[]).slice(0,30)){const item=goal(s,g);s.goals.push(item);for(const t of (g.trails??[]).slice(0,15))s.trails.push(trail(s,{...t,goalId:item.id,parentId:null}))}
 s.suggestions=(seed.suggestions??[]).slice(0,30).map(t=>({title:str(t.title,120),text:str(t.text,700),category:one(t.category,kinds),action:str(t.action,140)}));audit(s,'Criou conta inicial');return s
}
export function validSession(s,token,now=Date.now()){
 if(typeof token!=='string'||! /^[a-f0-9]{64}$/.test(token))return null;
 return s.sessions.find(x=>x.hash===hashToken(token)&&x.expires>now)??null;
}
export function reserveAttempt(s,now=Date.now()){
 if(s.attempts.until>now&&s.attempts.count>=5)throw fail(429,'Muitas tentativas. Aguarde 15 minutos.');
 if(s.attempts.until<=now)s.attempts={count:0,until:now+15*60000};
 s.attempts.count++;
}
export const STANDARD_SESSION_SECONDS=8*3600;
export const REMEMBERED_SESSION_SECONDS=30*24*3600;
export const TEMPORARY_SESSION_SECONDS=15*60;
export function sessionMaxAge(s,remember=false){
 return s.account.mustChange?TEMPORARY_SESSION_SECONDS:remember===true?REMEMBERED_SESSION_SECONDS:STANDARD_SESSION_SECONDS;
}
export function issueSession(s,now=Date.now(),remember=false){
 const token=randomBytes(32).toString('hex');
 s.sessions=s.sessions.filter(x=>x.expires>now).slice(-9);
 s.sessions.push({hash:hashToken(token),expires:now+sessionMaxAge(s,remember)*1000});s.attempts={count:0,until:0};audit(s,'Login autorizado');return token
}
export function changePassword(s,token,current,newPassword,now=Date.now()){
 if(!validSession(s,token,now))throw fail(401,'Sessão expirada.');
 if(!verifyPassword(current,s.account.hash))throw fail(400,'Senha atual incorreta.');
 if(current===newPassword)throw fail(400,'Escolha uma senha diferente.');
 s.account.hash=passwordHash(newPassword);s.account.mustChange=false;s.account.expires=null;s.sessions=[];audit(s,'Senha alterada; sessões anteriores revogadas');return issueSession(s,now)
}
export function mutate(s,command){
 const {entity,op,data}=command??{};
 if(entity==='routine'&&op==='save'){
  const key=one(data?.section,Object.keys(routineSections)),values=data?.items,max=routineSections[key].max;
  if(!Array.isArray(values)||values.length>max||key==='schedule'&&values.length!==7)throw fail(400,'Confira a quantidade de itens da rotina.');
  const items=values.map(v=>str(v,140,false));const r=routineView(s.routine);
  r[key]=key==='schedule'?items:items.filter(Boolean);r.customized=[...new Set([...r.customized,key])];s.routine=r;
  audit(s,'Atualizou quadro de rotina','routine',key);return
 }
 if(entity==='care'){
  const c=s.care??=careDefault();
  if(op==='profile'){c.profile={skinType:one(data.skinType,skinTypes),skinGoal:str(data.skinGoal??'',500,false),hairGoal:str(data.hairGoal??'',500,false),professional:str(data.professional??'',1500,false)};audit(s,'Atualizou preferências de autocuidado','care');return}
  if(op==='product'||op==='product-delete'){
   const old=data.id?exists(c.products,id(data.id)):null;if(data.id&&!old)throw fail(404,'Produto não encontrado.');
   if(op==='product-delete'){if(!old)throw fail(400,'Produto necessário.');c.products=c.products.filter(x=>x.id!==old.id)}
   else {if(!old&&c.products.length>=100)throw fail(413,'Limite de produtos atingido.');const v={id:old?.id??randomUUID(),name:str(data.name,100),kind:one(data.kind,productTypes),when:str(data.when??'',160,false),notes:str(data.notes??'',500,false)};if(old)c.products[c.products.indexOf(old)]=v;else c.products.push(v)}
   audit(s,'Atualizou catálogo de autocuidado','care');return
  }
  if(op==='check'||op==='day'){
   const d=date(data.date),old=c.days.find(x=>x.date===d),v={...dailyCare(c,d),checks:{...dailyCare(c,d).checks}};
   if(!old&&c.days.length>=3000)throw fail(413,'Limite de registros atingido.');
   if(op==='check'){const key=one(data.key,Object.keys(careSteps));v.checks[key]=one(data.done,[null,true,false]);}
   else{if(Object.hasOwn(data,'skinNotes'))v.skinNotes=str(data.skinNotes,1000,false);if(Object.hasOwn(data,'hairNotes'))v.hairNotes=str(data.hairNotes,1000,false);if(Object.hasOwn(data,'shedding'))v.shedding=one(data.shedding,['',...concerns]);if(Object.hasOwn(data,'scalp'))v.scalp=one(data.scalp,['',...scalpStates]);if(Object.hasOwn(data,'skinReaction'))v.skinReaction=one(data.skinReaction,['','Sem incômodo','Ressecamento','Oleosidade','Ardor ou irritação','Acne ou outros sinais','Não sei'])}
   if(old)c.days[c.days.indexOf(old)]=v;else c.days.push(v);audit(s,'Registrou autocuidado','care',d);return
  }
  throw fail(400,'Operação inválida.');
 }
 if(entity==='planner'){
  const p=s.planner??={days:[],inbox:[],notes:[],life:[],maps:[],settings:{}};
  p.maps??=[];
  const bounded=(arr,max)=>{if(arr.length>=max)throw fail(413,'Limite do planner atingido.')};
  if(op==='map-save'){
   const old=data.id?exists(p.maps,id(data.id)):null;if(data.id&&!old)throw fail(404,'Mapa não encontrado.');
   const title=str(data.title,100);if(old)old.title=title;else{bounded(p.maps,100);p.maps.push({id:randomUUID(),title,nodes:[]})}audit(s,'Atualizou mapa mental',entity);return
  }
  if(['map-delete','node-save','node-delete'].includes(op)){
   const m=exists(p.maps,id(data.mapId));if(!m)throw fail(404,'Mapa não encontrado.');
   if(op==='map-delete'){p.maps=p.maps.filter(x=>x.id!==m.id);audit(s,'Excluiu mapa mental',entity,m.id);return}
   const node=data.id?exists(m.nodes,id(data.id)):null;if(data.id&&!node)throw fail(404,'Ideia não encontrada.');
   if(op==='node-save'){
    const title=str(data.title,120);if(node)node.title=title;else{bounded(m.nodes,100);const parentId=optional(data.parentId,id);let n=parentId,depth=0;while(n){const parent=exists(m.nodes,n);if(!parent||++depth>8)throw fail(400,'Ramificação inválida.');n=parent.parentId}m.nodes.push({id:randomUUID(),title,parentId})}
   }else{if(!node)throw fail(400,'Ideia necessária.');if(m.nodes.some(n=>n.parentId===node.id))throw fail(409,'Remova primeiro as sub-ideias.');m.nodes=m.nodes.filter(x=>x.id!==node.id)}
   audit(s,'Atualizou ramificação mental',entity,m.id);return
  }
  if(op==='settings'){p.settings={waterGoal:optional(data.waterGoal,v=>int(v,1,10000)),pagesGoal:optional(data.pagesGoal,v=>int(v,1,1000))};audit(s,'Ajustou metas do planner',entity);return}
  if(op==='day'){
   const day=date(data.date),old=p.days.find(x=>x.date===day),priorities=data.priorities??(old?.priorities??[]).filter(k=>s.actions.some(a=>a.id===k&&isPlanned(a,day)));
   if(!Array.isArray(priorities)||priorities.length>3||new Set(priorities).size!==priorities.length||priorities.some(k=>!s.actions.some(a=>a.id===k&&isPlanned(a,day))))throw fail(400,'Escolha até três ações planejadas para o dia.');
   const item={date:day,priorities,water:optional(Object.hasOwn(data,'water')?data.water:old?.water,v=>int(v,0,20000)),pages:optional(Object.hasOwn(data,'pages')?data.pages:old?.pages,v=>int(v,0,3000)),mood:one(data.mood??old?.mood??'',['','ótimo','bem','regular','baixo','difícil']),energy:optional(Object.hasOwn(data,'energy')?data.energy:old?.energy,v=>int(v,1,5)),line:str(data.line??old?.line??'',500,false)};
   if(!old)bounded(p.days,3000);p.days=p.days.filter(x=>x.date!==day);p.days.push(item);audit(s,'Registrou dia do planner',entity,day);return
  }
  if(op==='life'){
   const day=date(data.date);if(!data.scores||typeof data.scores!=='object')throw fail(400,'Avalie as áreas.');const scores=Object.fromEntries(lifeAreas.map(k=>[k,optional(data.scores[k],v=>int(v,1,10))]));
   if(!p.life.some(x=>x.date===day))bounded(p.life,3000);p.life=p.life.filter(x=>x.date!==day);p.life.push({date:day,scores});audit(s,'Atualizou roda da vida',entity,day);return
  }
  if(op==='capture'){
   if(!Array.isArray(data.items)||!data.items.length||data.items.length>25)throw fail(400,'Envie de 1 a 25 itens.');
   const prepared=data.items.map(x=>{const title=str(x.title,120),target=one(x.target,['agenda','inbox']);return target==='agenda'?{target,item:action(s,{title,date:x.date,time:x.time,repeat:x.repeat,weekdays:x.weekdays})}:{target,item:{id:randomUUID(),title,done:false,created:date(data.date)}}});
   if(p.inbox.length+prepared.filter(x=>x.target==='inbox').length>3000||s.actions.length+prepared.filter(x=>x.target==='agenda').length>3000)throw fail(413,'Limite de itens atingido.');
   for(const x of prepared)(x.target==='agenda'?s.actions:p.inbox).push(x.item);audit(s,'Organizou captura rápida',entity);return
  }
  if(op==='inbox-toggle'||op==='inbox-delete'||op==='inbox-plan'){
   const key=id(data.id),item=exists(p.inbox,key);if(!item)throw fail(404,'Item não encontrado.');
   if(op==='inbox-toggle')item.done=one(data.done,[true,false]);
   else if(op==='inbox-delete')p.inbox=p.inbox.filter(x=>x.id!==key);
   else{bounded(s.actions,3000);const a=action(s,{title:item.title,date:data.date,time:data.time,repeat:data.repeat,weekdays:data.weekdays});s.actions.push(a);p.inbox=p.inbox.filter(x=>x.id!==key)}
   audit(s,'Atualizou lista do planner',entity,key);return
  }
  if(op==='note'||op==='note-delete'){
   const old=data.id?exists(p.notes,id(data.id)):null;if(data.id&&!old)throw fail(404,'Nota não encontrada.');
   if(op==='note-delete'){if(!old)throw fail(400,'Nota necessária.');p.notes=p.notes.filter(x=>x.id!==old.id)}
   else{if(!old)bounded(p.notes,1000);const item={id:old?.id??randomUUID(),title:str(data.title,100),text:str(data.text??'',4000,false),date:date(data.date)};if(old)p.notes[p.notes.indexOf(old)]=item;else p.notes.push(item)}
   audit(s,'Atualizou notas do planner',entity,old?.id??'');return
  }
  throw fail(400,'Operação inválida.');
 }
 if(entity==='financialPlan'&&op==='save'){s.financialPlan=financialPlan(data??{});audit(s,'Atualizou planejamento financeiro',entity);return}
 if(entity==='commitments'&&op==='save'){const m=str(data?.month,7);date(m+'-01');s.commitments??={};s.commitments[m]={amount:int(data.amount,0,100000000000),notes:str(data.notes??'',500,false)};audit(s,'Atualizou compromissos do mês',entity,m);return}
 if(entity==='nutritionSettings'&&op==='save'){s.nutritionSettings=nutritionSettings(data??{});audit(s,'Atualizou preferências alimentares',entity);return}
 if(entity==='workouts'){
  s.workouts??=[];
  if(op==='save'){
   const old=data?.id?exists(s.workouts,id(data.id)):null;if(data?.id&&!old)throw fail(404,'Treino não encontrado.');if(!old&&s.workouts.length>=1000)throw fail(413,'Limite de treinos atingido.');
   const next=workoutPlan(s,data??{},old),linked=old?.actionId?exists(s.actions,old.actionId):null;
   if(!linked&&s.actions.length>=3000)throw fail(413,'Limite de ações atingido.');
   const healthGoals=s.goals.filter(g=>g.category==='Saúde'&&!g.archived);
   const a=action(s,{title:('Eu vou '+(next.type==='run'?'correr: ':'treinar: ')+next.title).slice(0,140),goalId:linked?.goalId??(healthGoals.length===1?healthGoals[0].id:null),trailId:linked?.trailId??null,date:next.date,repeat:'once',archived:false},linked);
   next.actionId=a.id;
   if(linked){s.actions[s.actions.indexOf(linked)]=a;if(linked.date!==a.date){const prev=s.checks.find(x=>x.actionId===a.id&&x.date===linked.date);s.checks=s.checks.filter(x=>x.actionId!==a.id);if(prev)s.checks.push({...prev,date:a.date})}}else s.actions.push(a);
   if(old)s.workouts[s.workouts.indexOf(old)]=next;else s.workouts.push(next);audit(s,old?'Editou treino':'Planejou treino',entity,next.id);return
  }
  const w=exists(s.workouts,id(data?.id));if(!w)throw fail(404,'Treino não encontrado.');
  if(op==='delete'){s.workouts=s.workouts.filter(x=>x.id!==w.id);s.actions=s.actions.filter(x=>x.id!==w.actionId);s.checks=s.checks.filter(x=>x.actionId!==w.actionId);audit(s,'Excluiu treino e atividade',entity,w.id);return}
  if(op==='run'&&w.type==='run'){w.minutes=optional(data.minutes,v=>num(v,0.1,600));w.km=optional(data.km,v=>num(v,0.01,200));w.effort=one(data.effort??'',['','leve','moderado','intenso']);audit(s,'Registrou corrida',entity,w.id);return}
  if(w.type!=='strength')throw fail(400,'Treino de musculação necessário.');
  const e=w.exercises.find(x=>x.exerciseId===data.exerciseId);if(!e)throw fail(400,'Exercício não encontrado.');
  if(op==='configure'){
   const n=int(data.sets,1,6),min=int(data.min,1,300),max=int(data.max,min,300);
   if(e.series.slice(n).some(x=>x.done||x.kg!==null||x.reps!==null))throw fail(409,'Há registros nessas séries; mantenha-as.');
   e.min=min;e.max=max;e.series=e.series.slice(0,n);while(e.series.length<n)e.series.push(emptySeries());audit(s,'Ajustou exercício do treino',entity,w.id);return
  }
  if(op==='series'){
   const idx=int(data.index,0,e.series.length-1),done=one(data.done,[true,false]),reps=optional(data.reps,v=>int(v,1,300)),kg=optional(data.kg,v=>num(v,0,500));
   if(done&&reps===null)throw fail(400,'Informe as repetições ou segundos realizados.');
   e.series[idx]={kg,reps,failure:one(data.failure??false,[true,false]),done};audit(s,done?'Registrou série':'Reabriu série',entity,w.id);return
  }
  throw fail(400,'Operação inválida.');
 }
 if(entity==='studies'&&op==='save'){
  const old=data?.id?exists(s.studies,id(data.id)):null;if(data?.id&&!old)throw fail(404,'Estudo não encontrado.');
  if(!old&&s.studies.length>=3000)throw fail(413,'Limite de estudos atingido.');
  const next=study(s,data??{},old),linked=old?.actionId?exists(s.actions,old.actionId):null,needsAction=!old||!!old.actionId||data?.planExisting===true;
  if(needsAction){
   if(!linked&&s.actions.length>=3000)throw fail(413,'Limite de ações atingido.');
   const goals=s.goals.filter(g=>g.category==='Estudos'&&!g.archived);
   const prefix=next.kind==='Leitura'?'Eu vou ler: ':next.kind==='Reflexão'?'Eu vou refletir: ':'Eu vou estudar: ';
   const a=action(s,{title:(prefix+next.title).slice(0,140),goalId:linked?.goalId??(goals.length===1?goals[0].id:null),trailId:linked?.trailId??null,date:next.date,repeat:'once',archived:false},linked);
   next.actionId=a.id;
   if(linked){s.actions[s.actions.indexOf(linked)]=a;if(linked.date!==a.date){const prev=s.checks.find(x=>x.actionId===a.id&&x.date===linked.date);s.checks=s.checks.filter(x=>x.actionId!==a.id);if(prev)s.checks.push({...prev,date:a.date})}}
   else s.actions.push(a);
  }
  if(old)s.studies[s.studies.indexOf(old)]=next;else s.studies.push(next);
  audit(s,old?'Editou estudo':'Planejou estudo',entity,next.id);return
 }
 if(entity==='studies'&&op==='delete'){
  const key=id(data?.id),old=exists(s.studies,key);if(!old)throw fail(404,'Estudo não encontrado.');
  s.studies=s.studies.filter(x=>x.id!==key);if(old.actionId){s.actions=s.actions.filter(x=>x.id!==old.actionId);s.checks=s.checks.filter(x=>x.actionId!==old.actionId);}
  audit(s,'Excluiu estudo e sua atividade',entity,key);return
 }
 if(entity==='actions'&&op==='schedule'){const a=exists(s.actions,id(data?.id));if(!a)throw fail(404,'Ação não encontrada.');a.time=time(data.time);audit(s,'Ajustou horário da atividade','actions',a.id);return}
 if(entity==='actions'&&data?.id&&s.studies.some(x=>x.actionId===data.id))throw fail(409,'Edite o estudo ligado a esta atividade.');
 if(entity==='actions'&&data?.id&&(s.workouts??[]).some(x=>x.actionId===data.id))throw fail(409,'Edite o treino ligado a esta atividade.');
 if(entity==='systems'||entity==='positions'||entity==='meals'||entity==='externalDebts')s[entity]??=[];
 if(op==='save'&&Object.hasOwn(validators,entity)){
  const arr=s[entity];const old=data?.id?exists(arr,id(data.id)):null;if(data?.id&&!old)throw fail(404,'Registro não encontrado.');
  if(!old&&arr.length>=3000)throw fail(413,'Limite de registros atingido.');
  const next=validators[entity](s,data??{},old);if(old)arr[arr.indexOf(old)]=next;else arr.push(next);audit(s,old?'Editou':'Criou',entity,next.id);if(entity==='positions')recordInvestmentSnapshot(s);return
 }
 if(op==='delete'&&Object.hasOwn(validators,entity)){
  const arr=s[entity],key=id(data?.id);if(!exists(arr,key))throw fail(404,'Registro não encontrado.');
  if(entity==='finance'&&exists(arr,key)?.source==='pluggy')throw fail(400,'Movimentações importadas podem ser excluídas dos totais, mas não apagadas individualmente.');
  if(entity==='goals'&&(s.trails.some(x=>x.goalId===key)||s.actions.some(x=>x.goalId===key)))throw fail(409,'Remova as ramificações ou arquive a meta.');
  if(entity==='trails'&&(s.trails.some(x=>x.parentId===key)||s.actions.some(x=>x.trailId===key)))throw fail(409,'Remova primeiro as ramificações e ações ligadas.');
  s[entity]=arr.filter(x=>x.id!==key);if(entity==='actions')s.checks=s.checks.filter(x=>x.actionId!==key);audit(s,'Excluiu',entity,key);if(entity==='positions')recordInvestmentSnapshot(s);return
 }
 if(entity==='checks'&&(op==='save'||op==='clear')){
  const actionId=id(data?.actionId),a=exists(s.actions,actionId),day=date(data.date);if(!a||!isPlanned(a,day))throw fail(400,'Ação não planejada para esta data.');
  if(op==='clear'){s.checks=s.checks.filter(x=>x.actionId!==actionId||x.date!==day);audit(s,'Reabriu ação','actions',actionId);return}const done=one(data.done,[true,false]);s.checks=s.checks.filter(x=>x.actionId!==actionId||x.date!==day);s.checks.push({actionId,date:day,done});audit(s,done?'Concluiu ação':'Marcou não concluída','actions',actionId);return
 }
 if(op==='save'&&(entity==='health'||entity==='reviews'||entity==='dailyReviews')){
  const item=(entity==='health'?health:review)(s,data??{});s[entity]=(s[entity]??[]).filter(x=>x.date!==item.date);if(s[entity].length>=3000)throw fail(413,'Limite de registros atingido.');s[entity].push(item);audit(s,'Registrou',entity,item.date);return
 }
 throw fail(400,'Operação inválida.');
}
