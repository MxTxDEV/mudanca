import test from 'node:test';
import assert from 'node:assert/strict';
import {groups,toggleMuscle} from '../public/health-model.mjs';
import {ANATOMY_GROUP_MAP,groupForMesh} from '../public/muscle-3d.mjs';
test('real anatomy model metadata covers each existing workout group',()=>{
 assert.deepEqual(new Set(Object.values(ANATOMY_GROUP_MAP)),new Set(Object.keys(groups)));
 assert.equal(groupForMesh({group:'lats'}),'back');
 assert.equal(groupForMesh({group:'quadriceps'}),'quads');
 assert.equal(groupForMesh({group:'abdominals'}),'core');
 assert.equal(groupForMesh({group:'adductors'}),null);
 assert.equal(groupForMesh({kind:'bone'}),null);
 assert.equal(groupForMesh({group:'constructor'}),null);
});
test('surface clicks use the existing reversible multi-group selection',()=>{
 const target=groupForMesh({kind:'muscle',group:'chest'});
 assert.deepEqual(toggleMuscle([],target),['chest']);
 assert.deepEqual(toggleMuscle(['chest','biceps'],target),['biceps']);
});

test('local atlas asset is genuine glTF geometry with all training groups and no runtime decoder',async()=>{
 const {readFile}=await import('node:fs/promises');
 const blob=await readFile(new URL('../public/assets/anatomy/progress-muscles.glb',import.meta.url));
 assert.equal(blob.toString('ascii',0,4),'glTF');
 assert.equal(blob.readUInt32LE(4),2);
 assert.equal(blob.readUInt32LE(8),blob.length);
 const jsonLength=blob.readUInt32LE(12);
 const gltf=JSON.parse(blob.toString('utf8',20,20+jsonLength));
 assert.ok(gltf.meshes.length>400);
 assert.ok(!gltf.extensionsUsed?.includes('KHR_draco_mesh_compression'));
 assert.deepEqual(new Set(gltf.nodes.map(n=>groupForMesh(n.extras)).filter(Boolean)),new Set(Object.keys(groups)));
 assert.ok(gltf.buffers.every(b=>!b.uri));
 assert.match(await readFile(new URL('../public/assets/anatomy/LICENSE.md',import.meta.url),'utf8'),/CC BY-SA 4\.0/);
});
