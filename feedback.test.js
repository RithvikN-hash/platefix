import {test,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
process.env.BLOB_READ_WRITE_TOKEN='vercel_blob_rw_store1_secret';process.env.BLOB_RETRIES='0';
const {POST,GET,DELETE}=await import('./api/feedback.js');
console.error=()=>{};
let calls,status;
globalThis.fetch=async(url,o)=>{calls.push({url:String(url),o});return Response.json(status===200?{url:'https://store1.private.blob.vercel-storage.com/feedback/a.txt',pathname:'feedback/a.txt'}:{error:{code:'forbidden',message:'no'}},{status})};
const send=body=>POST(new Request('http://x/api/feedback',{method:'POST',body:typeof body==='string'?body:JSON.stringify(body)}));
beforeEach(()=>{calls=[];status=200});
test('saves the message privately',async()=>{
 assert.equal((await send({message:' Too slow & confusing '})).status,200);
 assert.equal(calls.length,1);assert.match(decodeURIComponent(calls[0].url),/feedback\/20.*\.txt/);
 assert.equal(calls[0].o.body,'Too slow & confusing');assert.equal(new Headers(calls[0].o.headers).get('x-vercel-blob-access'),'private')});
test('never claims success when nothing was saved',async()=>{status=403;assert.equal((await send({message:'hi'})).status,502)});
test('rejects bad input and drops bots',async()=>{
 for(const b of ['nope','null',{},{message:' '},{message:5},{message:'x'.repeat(1001)}])assert.equal((await send(b)).status,400);
 assert.equal((await send('x'.repeat(6000))).status,413);
 assert.equal((await send({message:'buy now',website:'spam.example'})).status,200);assert.equal(calls.length,0)});
test('nobody reads or deletes feedback without the key',async()=>{
 for(const headers of [{},{'x-read-key':'guess'}])assert.equal((await GET(new Request('http://x/api/feedback',{headers}))).status,401);
 assert.equal((await DELETE(new Request('http://x/api/feedback',{method:'DELETE',body:'{"ids":["feedback/a.txt"]}'}))).status,401);
 assert.equal(calls.length,0)});
