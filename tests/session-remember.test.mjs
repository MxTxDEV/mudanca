import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createHandler} from '../api/index.mjs';
import {memoryStore} from '../lib/storage.mjs';
import {passwordHash,seedState,issueSession,validSession,hashToken,STANDARD_SESSION_SECONDS,REMEMBERED_SESSION_SECONDS,TEMPORARY_SESSION_SECONDS} from '../lib/core.mjs';
const email='fixture@example.test',password='Fixture-password-123',newPassword='Fixture-new-password-456';
const seed=()=>seedState({email,hash:passwordHash(password)});
test('session lifetime is absolute, opt-in only, compatible with existing records, and temporary access is short',()=>{
 const s=seed(),now=Date.now(),temp=issueSession(s,now,true);
 assert.equal(validSession(s,temp,now+TEMPORARY_SESSION_SECONDS*1000-1)?.expires,now+TEMPORARY_SESSION_SECONDS*1000);
 assert.equal(validSession(s,temp,now+TEMPORARY_SESSION_SECONDS*1000),null);
 s.account.mustChange=false;
 const normal=issueSession(s,now),long=issueSession(s,now,true),explicitFalse=issueSession(s,now,false),invalid=issueSession(s,now,'true');
 for(const token of [normal,explicitFalse,invalid]){
  assert.equal(validSession(s,token,now+STANDARD_SESSION_SECONDS*1000-1)?.expires,now+STANDARD_SESSION_SECONDS*1000);
  assert.equal(validSession(s,token,now+STANDARD_SESSION_SECONDS*1000),null);
 }
 assert.equal(validSession(s,long,now+STANDARD_SESSION_SECONDS*1000)?.expires,now+REMEMBERED_SESSION_SECONDS*1000);
 assert.ok(validSession(s,long,now+REMEMBERED_SESSION_SECONDS*1000-1));
 assert.equal(validSession(s,long,now+REMEMBERED_SESSION_SECONDS*1000),null);
 const legacy='a'.repeat(64);s.sessions.push({hash:hashToken(legacy),expires:now+100});
 assert.ok(validSession(s,legacy,now+99));
 assert.equal(validSession(s,legacy,now+100),null);
 assert.ok(!JSON.stringify(s.sessions).includes(long));
 assert.equal(Object.keys(validSession(s,long,now)).sort().join(','),'expires,hash');
});
async function fixture(t,initial){
 const store=memoryStore(initial),origin='https://fixture.example.test',handler=createHandler({store,origin,secure:true});
 const server=createServer((req,res)=>handler(req,res));
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
 t.after(()=>{server.closeAllConnections();return new Promise(resolve=>server.close(resolve))});
 const base='http://127.0.0.1:'+server.address().port;
 const req=(path,body,cookie='',requestOrigin=origin)=>fetch(base+'/api/'+path,{method:body===undefined?'GET':'POST',headers:{...(body===undefined?{}:{'Content-Type':'application/json',Origin:requestOrigin}),...(cookie?{Cookie:cookie}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});
 return {req,store};
}
function sessionCookie(res,expected){
 assert.equal(res.status,200);
 const header=res.headers.get('set-cookie');assert.ok(header);
 for(const flag of ['Path=/','HttpOnly','SameSite=Strict','Secure'])assert.ok(header.split(';').some(p=>p.trim()===flag),header);
 assert.ok(header.split(';').some(p=>p.trim()==='Max-Age='+expected),header);
 const cookie=header.split(';')[0];assert.match(cookie,/^mudanca_session=[a-f0-9]{64}$/);return cookie;
}
test('HTTP: remember option keeps a hashed session 30 days, normal stays 8h, logout and expiry revoke access',async t=>{
 const initial=seed();initial.account.mustChange=false;const {req,store}=await fixture(t,initial);
 assert.equal((await req('login',{email,password,remember:true},'','https://untrusted.example')).status,403);
 let malformed=await req('login',{email,password,remember:'true'});assert.equal(malformed.status,400);assert.equal(malformed.headers.get('set-cookie'),null);
 const omitted=sessionCookie(await req('login',{email,password}),STANDARD_SESSION_SECONDS);
 const explicit=sessionCookie(await req('login',{email,password,remember:false}),STANDARD_SESSION_SECONDS);
 const start=Date.now(),longResult=await req('login',{email,password,remember:true}),long=sessionCookie(longResult,REMEMBERED_SESSION_SECONDS),end=Date.now();
 assert.deepEqual(await longResult.json(),{ok:true,mustChange:false});
 const token=long.split('=')[1],stored=(await store.load()).state,row=stored.sessions.find(s=>s.hash===hashToken(token));
 assert.ok(row.expires>=start+REMEMBERED_SESSION_SECONDS*1000&&row.expires<=end+REMEMBERED_SESSION_SECONDS*1000);
 assert.ok(!JSON.stringify(stored.sessions).includes(token));
 const state=await req('state',undefined,long);assert.equal(state.status,200);
 const visible=await state.json();assert.equal(visible.account,undefined);assert.equal(visible.sessions,undefined);
 // Neither state reads nor a repeated auth check slide the expiration.
 assert.equal((await req('auth',undefined,long)).status,200);
 assert.equal((await store.load()).state.sessions.find(s=>s.hash===hashToken(token)).expires,row.expires);
 const logout=await req('logout',{},long);assert.equal(logout.status,200);assert.match(logout.headers.get('set-cookie'),/Max-Age=0/);
 assert.equal((await req('state',undefined,long)).status,401);
 assert.equal((await req('state',undefined,omitted)).status,200);
 assert.equal((await req('state',undefined,explicit)).status,200);
 const expired=sessionCookie(await req('login',{email,password,remember:true}),REMEMBERED_SESSION_SECONDS);
 await store.update(s=>{s.sessions.find(x=>x.hash===hashToken(expired.split('=')[1])).expires=Date.now()-1});
 assert.equal((await req('state',undefined,expired)).status,401);
 assert.deepEqual(await (await req('auth',undefined,expired)).json(),{authenticated:false,mustChange:false});
});
test('HTTP: temporary login remains 15min; password changes revoke all remembered and short sessions',async t=>{
 const {req,store}=await fixture(t,seed());
 const tempResult=await req('login',{email,password,remember:true}),temp=sessionCookie(tempResult,TEMPORARY_SESSION_SECONDS);
 assert.equal((await tempResult.json()).mustChange,true);
 assert.equal((await req('state',undefined,temp)).status,423);
 const tempOther=sessionCookie(await req('login',{email,password,remember:true}),TEMPORARY_SESSION_SECONDS);
 const changed=sessionCookie(await req('password',{current:password,password:newPassword},temp),STANDARD_SESSION_SECONDS);
 assert.equal((await req('state',undefined,temp)).status,401);
 assert.equal((await req('state',undefined,tempOther)).status,401);
 assert.equal((await req('state',undefined,changed)).status,200);
 const long=sessionCookie(await req('login',{email,password:newPassword,remember:true}),REMEMBERED_SESSION_SECONDS);
 const next=sessionCookie(await req('password',{current:newPassword,password:'Fixture-third-password-789'},long),STANDARD_SESSION_SECONDS);
 assert.equal((await req('state',undefined,long)).status,401);
 assert.equal((await req('state',undefined,changed)).status,401);
 assert.equal((await req('state',undefined,next)).status,200);
 assert.equal((await store.load()).state.sessions.length,1);
});
