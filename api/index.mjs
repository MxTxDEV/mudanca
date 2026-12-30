import {timingSafeEqual} from 'node:crypto';
import {configFrom,fetchSnapshot,mergeSnapshot,bankAudit} from '../lib/pluggy.mjs';
import {blobStore} from '../lib/storage.mjs';
import {visible,validSession,reserveAttempt,issueSession,sessionMaxAge,STANDARD_SESSION_SECONDS,changePassword,verifyPassword,hashToken,mutate} from '../lib/core.mjs';
const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store, private','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer','Vary':'Cookie'};
const err=(status,message)=>Object.assign(new Error(message),{status});
const cookieName='mudanca_session';
const tokenFrom=req=>{const m=String(req.headers.cookie??'').match(/(?:^|;\s*)mudanca_session=([a-f0-9]{64})(?:;|$)/);return m?.[1]??''};
function cookie(token,secure,maxAge=STANDARD_SESSION_SECONDS){return cookieName+'='+token+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+maxAge+(secure?'; Secure':'')}
async function body(req){if(!String(req.headers['content-type']??'').startsWith('application/json'))throw err(415,'Formato inválido.');if(Number(req.headers['content-length']??0)>24000)throw err(413,'Pedido grande demais.');let v=req.body;if(v&&typeof v==='object'&&!Buffer.isBuffer(v))return v;if(v&&typeof v==='string'){if(v.length>24000)throw err(413,'Pedido grande demais.');try{return JSON.parse(v)}catch{throw err(400,'JSON inválido.')}}let n=0,buf=[];for await(const chunk of req){n+=chunk.length;if(n>24000)throw err(413,'Pedido grande demais.');buf.push(chunk)}try{return JSON.parse(Buffer.concat(buf).toString())}catch{throw err(400,'JSON inválido.')}}
export function createHandler({store,origin,secure=true,cronSecret='',fetchBank=fetchSnapshot}){
 if(!origin)throw new Error('Origem não configurada.');const url=new URL(origin);if(url.origin!==origin||secure&&url.protocol!=='https:')throw new Error('Origem inválida.');
 const authorizedCron=value=>typeof value==='string'&&cronSecret.length>=16&&Buffer.byteLength(value)===Buffer.byteLength('Bearer '+cronSecret)&&timingSafeEqual(Buffer.from(value),Buffer.from('Bearer '+cronSecret));
 async function syncBank(token=null){
  const current=(await store.load()).state,c=current.banking;
  if(token&&(!validSession(current,token)||current.account.mustChange))throw err(401,'Sessão expirada.');
  if(!c?.clientSecret)return {status:'disconnected'};
  if(c.lastAttempt&&Date.now()-Date.parse(c.lastAttempt)<60000)return {status:'recent'};
  const reserved=await store.update(s=>{if(token&&!validSession(s,token))throw err(401,'Sessão expirada.');if(s.banking?.version!==c.version||s.banking.lastAttempt&&Date.now()-Date.parse(s.banking.lastAttempt)<60000)return;s.banking.lastAttempt=new Date().toISOString();return true});
  if(!reserved)return {status:'recent'};
  try{
   const snapshot=await fetchBank(c);
   return await store.update(s=>{if(s.banking?.version!==c.version)throw err(409,'Conexão alterada durante a sincronização.');const added=mergeSnapshot(s,snapshot);bankAudit(s,'Sincronizou contas Open Finance');return {status:s.banking.status,added}});
  }catch(e){await store.update(s=>{if(s.banking?.version===c.version){s.banking.status='error';s.banking.lastError={code:typeof e.code==='string'&&/^[A-Za-z0-9_:-]{1,64}$/.test(e.code)?e.code:'SYNC_FAILED',message:e.status?e.message:'Sincronização indisponível. Seus dados foram preservados.'};bankAudit(s,'Sincronização bancária indisponível')}});throw err(e.status??502,e.status?e.message:'Sincronização indisponível. Seus dados foram preservados.')}
 }
 return async(req,res)=>{
 const send=(status,obj,extra={})=>{res.writeHead(status,{...headers,...extra});res.end(JSON.stringify(obj))};
 try{
 const u=new URL(req.url,origin),route=u.pathname==='/api/index'?'/api/'+(u.searchParams.get('route')??''):u.pathname;const method=req.method;
 if(method==='GET'&&route==='/api/bank-cron'){if(!authorizedCron(req.headers.authorization))throw err(401,'Não autorizado.');const r=await syncBank();return send(200,{status:r.status})}
 if(method==='GET'&&route==='/api/health'){return send(200,{configured:true})}
 if(method==='POST'&&req.headers.origin!==origin)throw err(403,'Origem não autorizada.');
 if(method==='POST'&&route==='/api/login'){
  const b=await body(req);if(typeof b.email!=='string'||b.email.length>200||typeof b.password!=='string'||b.password.length>128||(b.remember!==undefined&&typeof b.remember!=='boolean'))throw err(400,'Credenciais inválidas.');
  let snapshot;
  await store.update(s=>{reserveAttempt(s);snapshot={email:s.account.email,hash:s.account.hash,expired:s.account.mustChange&&s.account.expires<Date.now()};});
  const valid=verifyPassword(b.password,snapshot.hash)&&b.email.toLowerCase().trim()===snapshot.email;
  if(!valid||snapshot.expired)throw err(401,'Credenciais inválidas ou acesso inicial expirado.');
  const info=await store.update(s=>{if(s.account.hash!==snapshot.hash)throw err(409,'Senha alterada. Entre novamente.');const remember=b.remember===true;const token=issueSession(s,Date.now(),remember);return {token,mustChange:s.account.mustChange,maxAge:sessionMaxAge(s,remember)}});
  return send(200,{ok:true,mustChange:info.mustChange},{'Set-Cookie':cookie(info.token,secure,info.maxAge)})
 }
 const token=tokenFrom(req);if(!token){if(method==='GET'&&route==='/api/auth')return send(200,{authenticated:false,mustChange:false});throw err(401,'Entre para acessar seu espaço.');}const row=await store.load();const s=row.state;const session=validSession(s,token);
 if(method==='GET'&&route==='/api/auth')return send(200,{authenticated:!!session,mustChange:!!session&&s.account.mustChange});
 if(!session)throw err(401,'Entre para acessar seu espaço.');
 if(method==='POST'&&route==='/api/logout'){await store.update(s=>{s.sessions=s.sessions.filter(x=>x.hash!==hashToken(token))});return send(200,{ok:true},{'Set-Cookie':cookie('',secure,0)})}
 if(method==='POST'&&route==='/api/password'){const b=await body(req);await store.update(s=>{if(!validSession(s,token))throw err(401,'Sessão expirada.');reserveAttempt(s)});const next=await store.update(s=>changePassword(s,token,b.current,b.password));return send(200,{ok:true},{'Set-Cookie':cookie(next,secure)})}
 if(s.account.mustChange)throw err(423,'Troque a senha temporária antes de continuar.');
 if(method==='POST'&&route==='/api/bank-connect'){
  const b=await body(req);
  await store.update(s=>{if(!validSession(s,token)||s.account.mustChange)throw err(401,'Sessão expirada.');if(s.banking?.lastAttempt&&Date.now()-Date.parse(s.banking.lastAttempt)<60000)throw err(429,'Aguarde um minuto antes de reconfigurar.');const prior=s.banking,keep=prior?.clientSecret&&!b.clientId&&!b.clientSecret;
   const c=configFrom(keep?{...b,clientId:prior.clientId,clientSecret:prior.clientSecret}:b);
   if(keep){c.accounts=(prior.accounts??[]).filter(a=>!a.itemKey||c.items.some(i=>hashToken(i)===a.itemKey)).map(a=>({...a,stale:true}));c.investmentGroups=(prior.investmentGroups??[]).filter(g=>c.items.some(i=>hashToken(i)===g.itemKey)).map(g=>({...g,status:'stale',transactionsStatus:'stale'}));c.loanGroups=(prior.loanGroups??[]).filter(g=>c.items.some(i=>hashToken(i)===g.itemKey)).map(g=>({...g,status:'stale'}));c.connections=(prior.connections??[]).filter(g=>c.items.some(i=>hashToken(i)===g.itemKey)).map(g=>({...g,status:g.status==='needs_authorization'?g.status:'stale'}));c.lastSync=null;}
   s.banking=c;bankAudit(s,'Configurou conexão Open Finance')});
  const result=await syncBank(token);return send(200,result);
 }
 if(method==='POST'&&route==='/api/bank-sync')return send(200,await syncBank(token));
 if(method==='POST'&&route==='/api/bank-disconnect'){await store.update(s=>{if(!validSession(s,token)||s.account.mustChange)throw err(401,'Sessão expirada.');delete s.banking;bankAudit(s,'Removeu credenciais Open Finance')});return send(200,{ok:true})}
 if(method==='GET'&&route==='/api/state')return send(200,visible(s));
 if(method==='POST'&&route==='/api/mutate'){const b=await body(req);const result=await store.update(s=>{if(!validSession(s,token)||s.account.mustChange)throw err(401,'Sessão expirada.');if(b.expectedRevision!==s.revision)throw err(409,'Dados atualizados em outro acesso. Atualize a página antes de salvar.');mutate(s,b);return {...visible(s),revision:s.revision+1}});return send(200,result)}
 throw err(404,'Rota não encontrada.');
 }catch(e){return send(e.status??503,{error:e.status?e.message:'Serviço indisponível. Nenhum dado será sobrescrito.'})}
 }
}
let handler;
export default async function(req,res){
 try{if(!handler){const store=blobStore({key:process.env.MUDANCA_DATA_KEY,email:process.env.MUDANCA_EMAIL,hash:process.env.MUDANCA_BOOTSTRAP_HASH,seed:JSON.parse(process.env.MUDANCA_INITIAL_JSON??'{}')});handler=createHandler({store,origin:process.env.PUBLIC_ORIGIN,cronSecret:process.env.CRON_SECRET});}await handler(req,res)}
 catch{res.writeHead(503,headers);res.end(JSON.stringify({error:'Configuração segura indisponível.'}))}
}
