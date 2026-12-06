import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {createElement} from 'react';
import {renderToString} from 'react-dom/server';

test('torta conserva atributos SSR ante diferencias trigonométricas minimas de navegadores moviles',async()=>{
 const require=createRequire(import.meta.url),swc=require('next/dist/build/swc');
 let source=await readFile(new URL('../src/components/admin/CustomerIncomePie.jsx',import.meta.url),'utf8');
 source=source.replace("from 'react'",`from '${pathToFileURL(require.resolve('react')).href}'`)
  .replace("'@/lib/admin/customer-income-pie.mjs'",JSON.stringify(new URL('../src/lib/admin/customer-income-pie.mjs',import.meta.url).href))
  .replace("'@/lib/commercial/format.mjs'",JSON.stringify(new URL('../src/lib/commercial/format.mjs',import.meta.url).href));
 await swc.loadBindings();
 const {code}=await swc.transform(source,{filename:'CustomerIncomePie.jsx',jsc:{parser:{syntax:'ecmascript',jsx:true},transform:{react:{runtime:'automatic'}},target:'es2020'},module:{type:'es6'}});
 const resolved=code.replace(/from ["']react\/jsx-runtime["']/g,`from '${pathToFileURL(require.resolve('react/jsx-runtime')).href}'`);
 const {default:Pie}=await import('data:text/javascript;base64,'+Buffer.from(resolved).toString('base64'));
 const rows=['1652.37','940.18','527.43','153.89','99.21','70.08'].map((amount,index)=>({customer_id:String(index),name:'Cliente '+index,amount,kg:'12.345',pending_weights:'0',pending_values:'0'}));
 const server=renderToString(createElement(Pie,{rows}));
 const originalSin=Math.sin,originalCos=Math.cos;
 let mobile;
 try{
  Math.sin=value=>originalSin(value)+Number.EPSILON;
  Math.cos=value=>originalCos(value)-Number.EPSILON;
  mobile=renderToString(createElement(Pie,{rows}));
 }finally{Math.sin=originalSin;Math.cos=originalCos;}
 assert.equal(mobile,server);
 assert.equal((server.match(/class="income-pie-percent"/g)||[]).length,5);
 assert.ok(!/\b[xy]="-?\d+\.\d{6,}"/.test(server));
});