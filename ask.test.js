import {test,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {POST} from './api/ask.js';
console.error=()=>{};
let calls,replies;
const good={candidates:[{content:{parts:[{text:'thinking',thought:true},{text:'{"kind":"meal"}'}]}}]};
globalThis.fetch=async(url,o)=>{calls.push({url,o});const r=replies.shift();return Response.json(r.body||{},{status:r.status||200})};
const ask=body=>POST(new Request('http://x/api/ask',{method:'POST',body:typeof body==='string'?body:JSON.stringify(body)}));
beforeEach(()=>{calls=[];replies=[];process.env.GEMINI_API_KEY='test'});
test('returns the parsed answer, key only in the header',async()=>{
 replies=[{body:good}];const r=await ask({mode:'meal',data:{meal:'maggi'}});
 assert.deepEqual(await r.json(),{kind:'meal'});assert.equal(calls[0].o.headers['x-goog-api-key'],'test');assert.ok(!calls[0].url.includes('test'));assert.match(calls[0].o.body,/maggi/)});
test('uses the second model when the first is busy',async()=>{replies=[{status:503},{body:good}];assert.equal((await ask({mode:'idea',data:{}})).status,200);assert.equal(calls.length,2)});
test('passes on the rate limit',async()=>{replies=[{status:429},{status:429},{status:429}];assert.equal((await ask({mode:'meal',data:{}})).status,429)});
test('blocked or broken answers fail safely',async()=>{replies=[{body:{}},{body:{}},{body:{}}];assert.equal((await ask({mode:'meal',data:{}})).status,502)});
test('rejects bad input without calling the AI',async()=>{
 for(const b of ['nope','null',{mode:'toString',data:{}},{mode:'meal'}])assert.equal((await ask(b)).status,400);
 assert.equal((await ask('x'.repeat(9000))).status,413);assert.equal(calls.length,0)});
test('missing key',async()=>{delete process.env.GEMINI_API_KEY;assert.equal((await ask({mode:'meal',data:{}})).status,503)});
