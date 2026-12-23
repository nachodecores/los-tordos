import test from 'node:test';
import assert from 'node:assert/strict';
import {dispatchHeaderState} from '../src/lib/production/dispatch-header-state.mjs';

test('ignora los primeros píxeles y compacta al iniciar un desplazamiento real',()=>{
 assert.equal(dispatchHeaderState(0,0),0);
 assert.equal(dispatchHeaderState(0,4),0);
 assert.equal(dispatchHeaderState(0,9),1);
});
test('mantener el dedo apoyado no revierte la compactación aunque el scroll vuelva a cero',()=>{
 let state=dispatchHeaderState(0,12,{canExpand:false});
 for(const y of [6,0,3,0,15,0])state=dispatchHeaderState(state,y,{gestureLocked:true});
 assert.equal(state,1);
 assert.equal(dispatchHeaderState(state,0,{canExpand:false}),1);
});
test('un gesto posterior para volver arriba expande una sola vez',()=>{
 assert.equal(dispatchHeaderState(1,0,{canExpand:true}),0);
 assert.equal(dispatchHeaderState(0,12,{gestureLocked:true}),0);
 assert.equal(dispatchHeaderState(1,4,{canExpand:true}),1);
});
