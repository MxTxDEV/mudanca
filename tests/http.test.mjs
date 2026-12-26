import {test} from 'node:test';import assert from 'node:assert/strict';
import {createServer} from 'node:http';import {createHandler} from '../api/index.mjs';import {memoryStore} from '../lib/storage.mjs';import {passwordHash,seedState} from '../lib/core.mjs';
test('full HTTP flow: origin, anonymous, login, forced change, CRUD, stale and revoke',async()=>{
 const store=memoryStore(seedState({email:'fixture@example.test',hash:passwordHash('Fixture-password-123')}));let h;const server=createServer((req,res)=>h(req,res));await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;h=createHandler({store,origin,secure:false});
 try{let c='';const req=(path,body,options={})=>fetch(origin+'/api/'+path,{method:body===undefined?'GET':'POST',headers:{...(body===undefined?{}:{'content-type':'application/json',origin:options.origin??origin}),...(options.cookie!==undefined?{cookie:options.cookie}:c?{cookie:c}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});
 assert.equal((await req('state')).status,401);assert.equal((await req('auth')).status,200);assert.equal((await req('health')).status,200);
 assert.equal((await req('login',{email:'fixture@example.test',password:'Fixture-password-123'},{origin:'http://evil.example'})).status,403);
 const login=await req('login',{email:'fixture@example.test',password:'Fixture-password-123'});assert.equal(login.status,200);assert.equal((await login.json()).mustChange,true);c=login.headers.get('set-cookie').split(';')[0];assert.match(login.headers.get('set-cookie'),/HttpOnly/);
 assert.equal((await req('state')).status,423);
 let old=c;let rotate=await req('password',{current:'Fixture-password-123',password:'Fixture-new-password-456'});assert.equal(rotate.status,200);c=rotate.headers.get('set-cookie').split(';')[0];assert.equal((await req('state',undefined,{cookie:old})).status,401);
 let r=await req('state');assert.equal(r.status,200);let v=await r.json();assert.equal(v.account,undefined);assert.equal(v.goals.length,0);
 const cmd={entity:'goals',op:'save',data:{title:'Goal fixture',category:'Pessoal'},expectedRevision:v.revision};
 r=await req('mutate',cmd);assert.equal(r.status,200);v=await r.json();assert.equal(v.goals.length,1);assert.equal((await req('mutate',cmd)).status,409);
 assert.equal((await req('logout',{})).status,200);assert.equal((await req('state')).status,401);
 }finally{server.close()}
});
test('bank integration is authenticated, origin-bound and secret-redacted; cron rejects unauthenticated',async()=>{
 const initial=seedState({email:'fixture@example.test',hash:passwordHash('Fixture-password-123')});initial.account.mustChange=false;
 const store=memoryStore(initial);let h;const server=createServer((req,res)=>h(req,res));await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 let called=0;h=createHandler({store,origin,secure:false,cronSecret:'fixture-cron-secret',fetchBank:async()=>{called++;return {accounts:[],transactions:[],from:'2026-01-01',to:'2026-12-31'}}});
 try{
 let c='';const req=(path,body,extras={})=>fetch(origin+'/api/'+path,{method:body===undefined?'GET':'POST',headers:{...(body===undefined?{}:{'content-type':'application/json',origin}),...(c?{cookie:c}:{}),...extras},...(body===undefined?{}:{body:JSON.stringify(body)})});
 const config={clientId:'fixture-id',clientSecret:'fixture-secret',items:['10000000-0000-4000-8000-000000000001'],from:new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())};
 assert.equal((await req('bank-cron')).status,401);assert.equal((await req('bank-connect',config)).status,401);
 const login=await req('login',{email:'fixture@example.test',password:'Fixture-password-123'});c=login.headers.get('set-cookie').split(';')[0];
 assert.equal((await req('bank-connect',config,{origin:'http://evil.example'})).status,403);
 assert.equal((await req('bank-connect',config)).status,200);assert.equal(called,1);
 const v=await (await req('state')).json();assert.equal(v.banking.connected,true);assert.ok(!JSON.stringify(v).includes('fixture-secret'));assert.ok(!JSON.stringify(v).includes('fixture-id'));
 assert.equal((await req('bank-sync',{})).status,200);assert.equal(called,1);
 assert.equal((await req('bank-disconnect',{})).status,200);assert.equal((await (await req('state')).json()).banking.connected,false);
 assert.equal((await req('bank-cron',undefined,{authorization:'Bearer fixture-cron-secret'})).status,200);assert.equal(called,1);
 }finally{server.close()}
});
