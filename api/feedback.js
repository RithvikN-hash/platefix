// Saves a visitor's feedback as an answer to a private Google Form, so the site needs no database.
// The form must not ask people to sign in. FIELD is the "entry.…" name of its one question.
export const FORM={id:'',FIELD:''};
const reply=(status,body)=>Response.json(body,{status,headers:{'cache-control':'no-store'}});

// shortcut: no per-visitor limit, only a hidden trap field for simple bots; add one if junk arrives
export async function POST(request){
 const text=await request.text();
 if(text.length>5000)return reply(413,{error:'too long'});
 let body;try{body=JSON.parse(text)}catch{return reply(400,{error:'bad request'})}
 const message=typeof body?.message==='string'?body.message.trim():'';
 if(!message||message.length>1000)return reply(400,{error:'bad request'});
 if(body.website)return reply(200,{ok:true}); // only bots fill the hidden field
 if(!FORM.id||!FORM.FIELD)return reply(503,{error:'no form set'});
 try{
  const r=await fetch(`https://docs.google.com/forms/d/e/${FORM.id}/formResponse`,{method:'POST',signal:AbortSignal.timeout(8000),body:new URLSearchParams({[FORM.FIELD]:message})});
  // A form that wants a sign-in redirects to a login page with status 200, and saves nothing.
  if(r.ok&&!r.redirected)return reply(200,{ok:true});
  console.error('feedback not saved',r.status);
 }catch(err){console.error('feedback',err.name)}
 return reply(502,{error:'not saved'});
}
