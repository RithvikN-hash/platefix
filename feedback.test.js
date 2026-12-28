import {test,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {POST,FORM} from './api/feedback.js';
console.error=()=>{};
let calls,answer;
globalThis.fetch=async(url,o)=>{calls.push({url,o});if(answer instanceof Error)throw answer;return answer};
const send=body=>POST(new Request('http://x/api/feedback',{method:'POST',body:typeof body==='string'?body:JSON.stringify(body)}));
beforeEach(()=>{calls=[];answer={ok:true,status:200,redirected:false};FORM.id='abc';FORM.FIELD='entry.1'});
test('saves the message to the form',async()=>{
 assert.equal((await send({message:' Too slow & confusing '})).status,200);
 assert.match(calls[0].url,/\/abc\/formResponse$/);assert.equal(calls[0].o.body.get('entry.1'),'Too slow & confusing')});
test('never claims success when nothing was saved',async()=>{
 for(const a of [{ok:false,status:400},{ok:true,status:200,redirected:true},new Error('down')]){answer=a;assert.equal((await send({message:'hi'})).status,502)}
 FORM.id='';assert.equal((await send({message:'hi'})).status,503)});
test('rejects bad input and drops bots',async()=>{
 for(const b of ['nope','null',{},{message:' '},{message:5},{message:'x'.repeat(1001)}])assert.equal((await send(b)).status,400);
 assert.equal((await send('x'.repeat(6000))).status,413);
 assert.equal((await send({message:'buy now',website:'spam.example'})).status,200);assert.equal(calls.length,0)});
