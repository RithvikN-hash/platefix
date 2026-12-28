// Saves each visitor's feedback as one small private file in the project's Vercel Blob store.
import {createHash} from 'node:crypto';
import {put,list,get,del} from '@vercel/blob';
const reply=(status,body)=>Response.json(body,{status,headers:{'cache-control':'no-store'}});
const READ_KEY_SHA256='9b7178ce1080288ea7398953717d7cee7aea62e3979f52f3967cde641fb9bcb3'; // the key itself is never in this repository

// shortcut: no per-visitor limit, and Vercel's free plan allows about 2,000 saves a month; move to a database if that gets close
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

const allowed=request=>createHash('sha256').update(request.headers.get('x-read-key')||'').digest('hex')===READ_KEY_SHA256;

// Returns every message, oldest first, to whoever holds the read key.
export async function GET(request){
 if(!allowed(request))return reply(401,{error:'no access'});
 try{
  const files=[];let cursor;
  do{const page=await list({prefix:'feedback/',cursor});files.push(...page.blobs);cursor=page.cursor}while(cursor);
  const messages=[];
  for(const f of files){const r=await get(f.pathname,{access:'private'});if(r?.stream)messages.push({id:f.pathname,at:f.uploadedAt,message:await new Response(r.stream).text()})}
  return reply(200,messages);
 }catch(err){console.error('feedback not read',err.name,err.message);return reply(502,{error:'not read'})}
}

// Deletes only the messages named in ids, so one that arrives while others are being read is never lost.
export async function DELETE(request){
 if(!allowed(request))return reply(401,{error:'no access'});
 let ids;try{({ids}=await request.json())}catch{}
 if(!Array.isArray(ids)||!ids.length||!ids.every(id=>typeof id==='string'&&id.startsWith('feedback/')))return reply(400,{error:'bad request'});
 try{await del(ids);return reply(200,{deleted:ids.length})}
 catch(err){console.error('feedback not deleted',err.name,err.message);return reply(502,{error:'not deleted'})}
}
