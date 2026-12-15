import test from 'node:test';import assert from 'node:assert/strict';
import {nextQuarterTurn,canRotateItem,rotateWithValidation} from '../rotation-rules.js';
test('four turns return to start',()=>{let a=0;for(let i=0;i<4;i++)a=nextQuarterTurn(a);assert.equal(a,0);assert.equal(nextQuarterTurn(-Math.PI/2),0)});
test('rotating static items excludes auto roads, livestock and animated items',()=>{assert.equal(canRotateItem(),true);for(const k of ['road','liveAnimal','legacyPond','animated'])assert.equal(canRotateItem({[k]:true}),false)});
function fixture(error='',snap=(x,z)=>[x,z]){let a=0,x=3,z=5;const getCenter=()=>({x:x+2*Math.cos(a),z:z-2*Math.sin(a)});return {getAngle:()=>a,setAngle:v=>{a=v},getPosition:()=>({x,z}),getCenter,move:(u,v)=>{x=u;z=v},snap,validate:()=>error}}
test('off-center model preserves visual center',()=>{const f=fixture(),before=f.getCenter();assert.equal(rotateWithValidation(f).ok,true);assert.ok(Math.abs(f.getCenter().x-before.x)<1e-10);assert.ok(Math.abs(f.getCenter().z-before.z)<1e-10)});
test('collision or outside land rolls back angle and position',()=>{for(const err of ['occupied','outside']){const f=fixture(err);assert.deepEqual(rotateWithValidation(f),{ok:false,error:err});assert.equal(f.getAngle(),0);assert.deepEqual(f.getPosition(),{x:3,z:5})}});
test('grid snap is applied before validation',()=>{const f=fixture('',(x,z)=>[Math.round(x),Math.round(z)]);f.validate=()=>Number.isInteger(f.getPosition().x)&&Number.isInteger(f.getPosition().z)?'':'off grid';assert.equal(rotateWithValidation(f).ok,true)});
test('exception rolls back',()=>{const f=fixture();f.validate=()=>{throw Error('failure')};assert.throws(()=>rotateWithValidation(f));assert.equal(f.getAngle(),0);assert.deepEqual(f.getPosition(),{x:3,z:5})});
