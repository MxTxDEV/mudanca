import {blobStore} from '../lib/storage.mjs';
import {visible,validSession,reserveAttempt,issueSession,changePassword,verifyPassword,hashToken,mutate} from '../lib/core.mjs';
const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store, private','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer','Vary':'Cookie'};
const err=(status,message)=>Object.assign(new Error(message),{status});
const cookieName='mudanca_session';
const tokenFrom=req=>{const m=String(req.headers.cookie??'').match(/(?:^|;\s*)mudanca_session=([a-f0-9]{64})(?:;|$)/);return m?.[1]??''};
function cookie(token,secure,maxAge=8*3600){return cookieName+'='+token+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+maxAge+(secure?'; Secure':'')}
async function body(req){if(!String(req.headers['content-type']??'').startsWith('application/json'))throw err(415,'Formato inválido.');if(Number(req.headers['content-length']??0)>24000)throw err(413,'Pedido grande demais.');let v=req.body;if(v&&typeof v==='object'&&!Buffer.isBuffer(v))return v;if(v&&typeof v==='string'){if(v.length>24000)throw err(413,'Pedido grande demais.');try{return JSON.parse(v)}catch{throw err(400,'JSON inválido.')}}let n=0,buf=[];for await(const chunk of req){n+=chunk.length;if(n>24000)throw err(413,'Pedido grande demais.');buf.push(chunk)}try{return JSON.parse(Buffer.concat(buf).toString())}catch{throw err(400,'JSON inválido.')}}
export function createHandler({store,origin,secure=true}){
 if(!origin)throw new Error('Origem não configurada.');const url=new URL(origin);if(url.origin!==origin||secure&&url.protocol!=='https:')throw new Error('Origem inválida.');
 return async(req,res)=>{
 const send=(status,obj,extra={})=>{res.writeHead(status,{...headers,...extra});res.end(JSON.stringify(obj))};
 try{
 const u=new URL(req.url,origin),route=u.pathname==='/api/index'?'/api/'+(u.searchParams.get('route')??''):u.pathname;const method=req.method;
 if(method==='GET'&&route==='/api/health'){await store.load();return send(200,{ready:true})}
 if(method==='POST'&&req.headers.origin!==origin)throw err(403,'Origem não autorizada.');
 if(method==='POST'&&route==='/api/login'){
  const b=await body(req);if(typeof b.email!=='string'||b.email.length>200||typeof b.password!=='string'||b.password.length>128)throw err(400,'Credenciais inválidas.');
  let snapshot;
  await store.update(s=>{reserveAttempt(s);snapshot={email:s.account.email,hash:s.account.hash,expired:s.account.mustChange&&s.account.expires<Date.now()};});
  const valid=verifyPassword(b.password,snapshot.hash)&&b.email.toLowerCase().trim()===snapshot.email;
  if(!valid||snapshot.expired)throw err(401,'Credenciais inválidas ou acesso inicial expirado.');
  const info=await store.update(s=>{if(s.account.hash!==snapshot.hash)throw err(409,'Senha alterada. Entre novamente.');const token=issueSession(s);return {token,mustChange:s.account.mustChange}});
  return send(200,{ok:true,mustChange:info.mustChange},{'Set-Cookie':cookie(info.token,secure,info.mustChange?900:28800)})
 }
 const token=tokenFrom(req);if(!token){if(method==='GET'&&route==='/api/auth')return send(200,{authenticated:false,mustChange:false});throw err(401,'Entre para acessar seu espaço.');}const row=await store.load();const s=row.state;const session=validSession(s,token);
 if(method==='GET'&&route==='/api/auth')return send(200,{authenticated:!!session,mustChange:!!session&&s.account.mustChange});
 if(!session)throw err(401,'Entre para acessar seu espaço.');
 if(method==='POST'&&route==='/api/logout'){await store.update(s=>{s.sessions=s.sessions.filter(x=>x.hash!==hashToken(token))});return send(200,{ok:true},{'Set-Cookie':cookie('',secure,0)})}
 if(method==='POST'&&route==='/api/password'){const b=await body(req);await store.update(s=>{if(!validSession(s,token))throw err(401,'Sessão expirada.');reserveAttempt(s)});const next=await store.update(s=>changePassword(s,token,b.current,b.password));return send(200,{ok:true},{'Set-Cookie':cookie(next,secure)})}
 if(s.account.mustChange)throw err(423,'Troque a senha temporária antes de continuar.');
 if(method==='GET'&&route==='/api/state')return send(200,visible(s));
 if(method==='POST'&&route==='/api/mutate'){const b=await body(req);const result=await store.update(s=>{if(!validSession(s,token)||s.account.mustChange)throw err(401,'Sessão expirada.');if(b.expectedRevision!==s.revision)throw err(409,'Dados atualizados em outro acesso. Atualize a página antes de salvar.');mutate(s,b);return {...visible(s),revision:s.revision+1}});return send(200,result)}
 throw err(404,'Rota não encontrada.');
 }catch(e){return send(e.status??503,{error:e.status?e.message:'Serviço indisponível. Nenhum dado será sobrescrito.'})}
 }
}
let handler;
export default async function(req,res){
 try{if(!handler){const store=blobStore({key:process.env.MUDANCA_DATA_KEY,email:process.env.MUDANCA_EMAIL,hash:process.env.MUDANCA_BOOTSTRAP_HASH,seed:JSON.parse(process.env.MUDANCA_INITIAL_JSON??'{}')});handler=createHandler({store,origin:process.env.PUBLIC_ORIGIN});}await handler(req,res)}
 catch{res.writeHead(503,headers);res.end(JSON.stringify({error:'Configuração segura indisponível.'}))}
}
