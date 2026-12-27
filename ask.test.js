import {test,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {POST,unsafe,notInRoom} from './api/ask.js';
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
test('never names an avoided or excluded food',()=>{
 const veg='vegetarian, no eggs',bad=[['spread peanut butter',{avoid:'Peanuts'}],['peanut chikki',{avoid:'nuts'}],['a cup of curd',{avoid:'lactose'}],['two rotis',{avoid:'gluten'}],['tofu cubes',{avoid:'soy'}],['cashews',{avoid:'allergic to nuts'}],['a banana',{avoid:'milk, banana'}],
  ['a boiled egg',{diet:veg}],['two eggs',{diet:veg}],['chicken roll',{diet:'vegetarian plus eggs'}],['a cup of curd',{diet:'vegan'}]];
 for(const [fix,data] of bad)assert.equal(unsafe({fix},data),true,fix);
 assert.equal(unsafe({name:'x',steps:['Add peanuts']},{avoid:'peanut'}),true);assert.equal(unsafe({name:'x',steps:[],buy:'eggs'},{diet:veg}),true);
 for(const [fix,data] of [['roasted chana',{avoid:'nothing',diet:'vegan'}],['a cup of curd',{diet:veg}],['peanut butter',{diet:'vegan',avoid:'nothing'}],['a boiled egg',{diet:'vegetarian plus eggs'}],['chicken',{diet:'eats everything'}],['a graham bun',{diet:veg}]])assert.equal(unsafe({fix},data),false,fix)});
test('an unsafe tip is replaced by the next model, or not sent at all',async()=>{
 const tip=fix=>({body:{candidates:[{content:{parts:[{text:JSON.stringify({kind:'meal',fix})}]}}]}}),data={avoid:'peanuts'};
 replies=[tip('peanut butter'),tip('curd')];assert.equal((await (await ask({mode:'meal',data})).json()).fix,'curd');
 replies=[tip('peanuts'),tip('peanuts'),tip('peanuts')];assert.equal((await ask({mode:'meal',data})).status,502)});
test('room ideas use only food in the room',async()=>{
 const room='bread, 2 eggs, bananas';
 for(const [name,steps] of [['Banana bread bowl',['Stir in the curd.']],['Egg toast',['Add butter.']],['Egg toast with peanuts',[]]])assert.equal(notInRoom({name,steps},room),true,name);
 for(const [r,list] of [[{name:'Egg toast',steps:['Mash the banana with water and salt.']},room],[{name:'Noodles',steps:['Boil.']},'maggi'],[{name:'Raita',steps:[]},'dahi'],[{name:'Curd bowl',steps:[]},'Curd, chana']])assert.equal(notInRoom(r,list),false,r.name);
 const idea=x=>({body:{candidates:[{content:{parts:[{text:JSON.stringify({kind:'idea',name:x,steps:['Eat.']})}]}}]}});
 replies=[idea('Curd bread'),idea('Banana bread')];
 const r=await ask({mode:'idea',data:{room,week:{meals:1,recentFixes:['Add curd']}}});
 assert.equal((await r.json()).name,'Banana bread');assert.ok(!calls[0].o.body.includes('Add curd'))});
