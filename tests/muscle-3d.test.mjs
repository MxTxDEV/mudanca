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
