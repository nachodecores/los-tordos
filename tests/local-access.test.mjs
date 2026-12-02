import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { runInNewContext } from "node:vm";

test("desarrollo permite redes privadas locales ante cambios DHCP, sin ampliar Server Actions",async()=>{
 const source=await readFile(new URL("../next.config.js",import.meta.url),"utf8");
 const configModule={exports:{}};
 runInNewContext(source,{module:configModule,require:()=>({networkInterfaces:()=>({wifi:[{family:"IPv4",internal:false,address:"192.168.1.11"},{family:"IPv4",internal:false,address:"192.168.1.11"},{family:"IPv4",internal:false,address:"8.8.8.8"}],vpn:[{family:"IPv4",internal:false,address:"10.1.2.3"}],loopback:[{family:"IPv4",internal:true,address:"127.0.0.1"}],v6:[{family:"IPv6",internal:false,address:"::1"}]})})});
 assert.deepEqual(Array.from(configModule.exports.allowedDevOrigins),["192.168.1.11","192.168.1.*","10.1.2.3","10.1.2.*"]);
 assert.equal(configModule.exports.experimental?.serverActions?.allowedOrigins,undefined);
});
test("politica de referencias conserva origen en formularios y no comparte referencias externas",async()=>{
 const proxy=await readFile(new URL("../src/proxy.js",import.meta.url),"utf8");
 const layout=await readFile(new URL("../src/app/auth/layout.jsx",import.meta.url),"utf8");
 assert.equal((proxy.match(/"Referrer-Policy", "same-origin"/g)||[]).length,2);
 assert.match(layout,/referrer: "same-origin"/);
 assert.doesNotMatch(proxy,/"Referrer-Policy", "no-referrer"/);
});
