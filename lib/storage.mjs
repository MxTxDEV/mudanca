import {get,head,put,BlobPreconditionFailedError} from '@vercel/blob';
import {encrypt,decrypt,seedState} from './core.mjs';
const path='mudanca-state-v1.enc';
export function blobStore({key,email,hash,seed}){
 if(!/^[a-f0-9]{64}$/.test(key??''))throw new Error('Configuração segura ausente.');
 const read=async()=>{const r=await get(path,{access:'private',useCache:false});if(!r)return null;if(r.statusCode!==200||!r.stream||!r.blob.etag)throw new Error('Armazenamento indisponível.');const raw=await new Response(r.stream).text();return {state:decrypt(raw,key),etag:r.blob.etag,url:r.blob.url}};
 const load=async()=>{let row=await read();if(row)return row;try{await put(path,encrypt(seedState({email,hash,seed}),key),{access:'private',addRandomSuffix:false,allowOverwrite:false,contentType:'application/octet-stream'});}catch(e){row=await read();if(!row)throw e;return row}row=await read();if(!row)throw new Error('Armazenamento indisponível.');return row};
 // Use the control-plane metadata ETag for compare-and-swap, not the delivery
 // header, which may be represented differently by the storage CDN. A stable
 // metadata version around an uncached read binds the payload to that version.
 const stableRead=async()=>{await load();for(let i=0;i<5;i++){
  const before=await head(path);const row=await read();if(!row)throw new Error('Armazenamento indisponível.');
  const after=await head(row.url);if(before.etag&&before.etag===after.etag)return {state:row.state,etag:after.etag};
 }throw Object.assign(new Error('Houve uma atualização simultânea. Tente novamente.'),{status:409})};
 return {load,async update(fn){for(let i=0;i<5;i++){const row=await stableRead();const state=structuredClone(row.state);const result=await fn(state);state.revision++;
  try{await put(path,encrypt(state,key),{access:'private',addRandomSuffix:false,allowOverwrite:true,ifMatch:row.etag,contentType:'application/octet-stream'});return result}catch(e){if(!(e instanceof BlobPreconditionFailedError))throw e;}
 }throw Object.assign(new Error('Houve uma atualização simultânea. Tente novamente.'),{status:409})}};
}
export function memoryStore(state){let chain=Promise.resolve();return {async load(){await chain;return {state:structuredClone(state)}},update(fn){const task=chain.then(async()=>{const copy=structuredClone(state);const result=await fn(copy);copy.revision++;state=copy;return result});chain=task.catch(()=>{});return task}}}
