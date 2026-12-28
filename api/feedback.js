// Saves each visitor's feedback as one small private file in the project's Vercel Blob store.
import {createHash} from 'node:crypto';
import {put,list,get} from '@vercel/blob';
const reply=(status,body)=>Response.json(body,{status,headers:{'cache-control':'no-store'}});
const READ_KEY_SHA256='9b7178ce1080288ea7398953717d7cee7aea62e3979f52f3967cde641fb9bcb3'; // the key itself is never in this repository

// shortcut: no per-visitor limit, only a hidden trap field for simple bots; add one if junk arrives
export async function POST(request){
 const text=await request.text();
 if(text.length>5000)return reply(413,{error:'too long'});
 let body;try{body=JSON.parse(text)}catch{return reply(400,{error:'bad request'})}
 const message=typeof body?.message==='string'?body.message.trim():'';
 if(!message||message.length>1000)return reply(400,{error:'bad request'});
 if(body.website)return reply(200,{ok:true}); // only bots fill the hidden field
 try{
  await put(`feedback/${new Date().toISOString()}.txt`,message,{access:'private',addRandomSuffix:true,contentType:'text/plain; charset=utf-8',abortSignal:AbortSignal.timeout(8000)});
  return reply(200,{ok:true});
 }catch(err){console.error('feedback not saved',err.name,err.message);return reply(502,{error:'not saved'})}
}

// Returns every message, oldest first, to whoever holds the read key.
export async function GET(request){
 const key=request.headers.get('x-read-key')||'';
 if(createHash('sha256').update(key).digest('hex')!==READ_KEY_SHA256)return reply(401,{error:'no access'});
 try{
  const files=[];let cursor;
  do{const page=await list({prefix:'feedback/',cursor});files.push(...page.blobs);cursor=page.cursor}while(cursor);
  const messages=[];
  for(const f of files){const r=await get(f.pathname,{access:'private'});if(r?.stream)messages.push({at:f.uploadedAt,message:await new Response(r.stream).text()})}
  return reply(200,messages);
 }catch(err){console.error('feedback not read',err.name,err.message);return reply(502,{error:'not read'})}
}
