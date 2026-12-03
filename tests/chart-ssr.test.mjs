import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {createElement} from 'react';
import {renderToString} from 'react-dom/server';
test('SSR conserva los titulos SVG como un unico texto para hidratar sin diferencias',async()=>{
 const require=createRequire(import.meta.url),swc=require('next/dist/build/swc');
 let source=await readFile(new URL('../src/components/admin/MonthlyChart.jsx',import.meta.url),'utf8');
 source=source.replace("from 'react'",`from '${pathToFileURL(require.resolve('react')).href}'`)
  .replace("'@/lib/admin/dashboard.mjs'",JSON.stringify(new URL('../src/lib/admin/dashboard.mjs',import.meta.url).href))
  .replace('"@/lib/commercial/format.mjs"',JSON.stringify(new URL('../src/lib/commercial/format.mjs',import.meta.url).href));
 await swc.loadBindings();
 const {code}=await swc.transform(source,{filename:'MonthlyChart.jsx',jsc:{parser:{syntax:'ecmascript',jsx:true},transform:{react:{runtime:'automatic'}},target:'es2020'},module:{type:'es6'}});
 const resolved=code.replace(/from ["']react\/jsx-runtime["']/g,`from '${pathToFileURL(require.resolve('react/jsx-runtime')).href}'`);
 const {default:Chart}=await import('data:text/javascript;base64,'+Buffer.from(resolved).toString('base64'));
 const weekly=renderToString(createElement(Chart,{kind:'count',frequency:'week',rows:[{week_start:'2026-08-31',period_start:'2026-09-01',period_end:'2026-09-06',provolone_count:'24',parmesan_count:'9'}]}));
 assert.ok(weekly.includes('<title>01/09/26 al 06/09/26 · Provolone: 24 hormas</title>'));
 assert.ok(!weekly.includes('<title></title>'));
 const rows=[{month:'2026-09-01',provolone_kg:'10',parmesan_kg:'3',total_kg:'13',pending_weights:'0'}];
 for(const chartType of ['line','stacked']){
  const html=renderToString(createElement(Chart,{kind:'kg',rows,chartType}));
  assert.ok(html.includes('Provolone: 10,00 kg'));assert.ok(!html.includes('<title></title>'));
 }
});
