const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});
async function verify(initData,token){
 if(!initData||!token)return null;const p=new URLSearchParams(initData),hash=p.get("hash");if(!hash)return null;p.delete("hash");
 const check=[...p.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>k+"="+v).join("\n"),enc=new TextEncoder();
 const key=await crypto.subtle.importKey("raw",enc.encode("WebAppData"),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 const secret=await crypto.subtle.sign("HMAC",key,enc.encode(token));
 const hkey=await crypto.subtle.importKey("raw",secret,{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 const sig=new Uint8Array(await crypto.subtle.sign("HMAC",hkey,enc.encode(check)));
 const expected=[...sig].map(b=>b.toString(16).padStart(2,"0")).join("");
 if(expected.length!==hash.length)return null;let diff=0;for(let i=0;i<expected.length;i++)diff|=expected.charCodeAt(i)^hash.charCodeAt(i);if(diff)return null;
 const date=Number(p.get("auth_date"));if(!Number.isFinite(date)||Math.abs(Date.now()/1000-date)>86400)return null;
 try{const u=JSON.parse(p.get("user")||"{}");return u.id?u:null}catch{return null}
}
const clean=s=>String(s||"").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g,"").trim();
const conv=(a,b)=>[String(a),String(b)].sort().join(":");
export async function onRequest({request,env}){
 if(!env.DB)return json({ok:false,error:"Chat database is not configured."},503);
 if(!env.TELEGRAM_BOT_TOKEN)return json({ok:false,error:"Telegram login is not configured."},503);
 if(!["GET","POST"].includes(request.method))return json({ok:false,error:"Method not allowed."},405);
 const auth=request.headers.get("Authorization")||"",user=await verify(auth.startsWith("tma ")?auth.slice(4):"",env.TELEGRAM_BOT_TOKEN).catch(()=>null);
 if(!user)return json({ok:false,error:"Telegram login is invalid or expired. Reopen the Mini App."},401);
 const uid=String(user.id),name=clean(user.first_name||"Learner").slice(0,64)||"Learner",username=clean(user.username||"").replace(/^@/,"").slice(0,64);
 const teachers=new Set(String(env.TEACHER_TELEGRAM_IDS||"").split(",").map(x=>x.trim()).filter(Boolean));
 const isTeacher=teachers.has(uid);
 try{
  await env.DB.prepare("INSERT INTO students (telegram_id,first_name,username) VALUES (?,?,?) ON CONFLICT(telegram_id) DO UPDATE SET first_name=excluded.first_name,username=excluded.username,updated_at=CURRENT_TIMESTAMP").bind(uid,name,username).run();
  if(request.method==="GET"){
   const url=new URL(request.url),action=url.searchParams.get("action")||"rooms";
   if(action==="rooms"){
    const r=await env.DB.prepare("SELECT id,title,description,kind FROM chat_rooms ORDER BY CASE id WHEN 'lounge' THEN 0 WHEN 'teachers' THEN 1 ELSE 2 END,title").all();
    return json({ok:true,rooms:r.results||[],isTeacher});
   }
   if(action==="messages"){
    const room=clean(url.searchParams.get("room")).slice(0,32),after=Math.max(0,Number(url.searchParams.get("after"))||0);
    const exists=await env.DB.prepare("SELECT id FROM chat_rooms WHERE id=?").bind(room).first();if(!exists)return json({ok:false,error:"Chat room not found."},404);
    let r;if(after){r=await env.DB.prepare("SELECT id,sender_id,sender_name,sender_username,message,created_at FROM chat_messages WHERE room_id=? AND id>? ORDER BY id ASC LIMIT 60").bind(room,after).all()}
    else{r=await env.DB.prepare("SELECT id,sender_id,sender_name,sender_username,message,created_at FROM chat_messages WHERE room_id=? ORDER BY id DESC LIMIT 60").bind(room).all();r.results=(r.results||[]).reverse()}
    return json({ok:true,messages:(r.results||[]).map(m=>({id:m.id,name:m.sender_name,username:m.sender_username,message:m.message,createdAt:m.created_at,isMine:m.sender_id===uid,isTeacher:teachers.has(String(m.sender_id))}))});
   }
   if(action==="lookup"||action==="dm"){
    const targetName=clean(url.searchParams.get("username")).replace(/^@/,"").toLowerCase().slice(0,64);if(!targetName)return json({ok:false,error:"Enter a student's Telegram username."},400);
    const target=await env.DB.prepare("SELECT telegram_id,first_name,username FROM students WHERE lower(username)=?").bind(targetName).first();
    if(!target)return json({ok:false,error:"Student not found yet. Ask them to open the Hub and visit Live Chat first."},404);
    if(String(target.telegram_id)===uid)return json({ok:false,error:"You cannot start a chat with yourself."},400);
    const conversation=conv(uid,target.telegram_id);
    if(action==="lookup")return json({ok:true,target:{name:target.first_name,username:target.username}});
    const after=Math.max(0,Number(url.searchParams.get("after"))||0);
    let r;if(after){r=await env.DB.prepare("SELECT id,sender_id,sender_name,sender_username,message,created_at FROM chat_dm_messages WHERE conversation_id=? AND id>? ORDER BY id ASC LIMIT 60").bind(conversation,after).all()}
    else{r=await env.DB.prepare("SELECT id,sender_id,sender_name,sender_username,message,created_at FROM chat_dm_messages WHERE conversation_id=? ORDER BY id DESC LIMIT 60").bind(conversation).all();r.results=(r.results||[]).reverse()}
    return json({ok:true,target:{name:target.first_name,username:target.username},messages:(r.results||[]).map(m=>({id:m.id,name:m.sender_name,username:m.sender_username,message:m.message,createdAt:m.created_at,isMine:m.sender_id===uid,isTeacher:teachers.has(String(m.sender_id))}))});
   }
   return json({ok:false,error:"Unknown chat action."},400);
  }
  let body;try{body=await request.json()}catch{return json({ok:false,error:"Invalid chat request."},400)}
  const action=body.action||"send",message=clean(body.message).slice(0,1200);
  if(action==="report"){
   const id=Number(body.messageId),reason=clean(body.reason||"other").slice(0,40);if(!Number.isInteger(id)||id<1)return json({ok:false,error:"Invalid message."},400);
   const exists=await env.DB.prepare("SELECT id FROM chat_messages WHERE id=?").bind(id).first();if(!exists)return json({ok:false,error:"Message not found."},404);
   await env.DB.prepare("INSERT OR IGNORE INTO chat_reports(message_id,reporter_id,reason) VALUES (?,?,?)").bind(id,uid,reason).run();return json({ok:true,reported:true});
  }
  if(!message)return json({ok:false,error:"Write a message first."},400);
  if(message.length>1200)return json({ok:false,error:"Messages must be 1,200 characters or fewer."},413);
  const rate=await env.DB.prepare("SELECT COUNT(*) AS n,MAX(created_at) AS last_at FROM chat_messages WHERE sender_id=? AND created_at>=datetime('now','-1 minute')").bind(uid).first();
  const dmRate=await env.DB.prepare("SELECT COUNT(*) AS n,MAX(created_at) AS last_at FROM chat_dm_messages WHERE sender_id=? AND created_at>=datetime('now','-1 minute')").bind(uid).first();
  if(Number(rate?.n||0)+Number(dmRate?.n||0)>=12)return json({ok:false,error:"Please slow down. You can send up to 12 messages per minute."},429);
  if(action==="dm"){
   const targetName=clean(body.username).replace(/^@/,"").toLowerCase().slice(0,64);
   const target=await env.DB.prepare("SELECT telegram_id FROM students WHERE lower(username)=?").bind(targetName).first();
   if(!target)return json({ok:false,error:"Student not found. Ask them to open Live Chat first."},404);
   if(String(target.telegram_id)===uid)return json({ok:false,error:"You cannot message yourself."},400);
   const conversation=conv(uid,target.telegram_id);
   const result=await env.DB.prepare("INSERT INTO chat_dm_messages(conversation_id,sender_id,sender_name,sender_username,message) VALUES (?,?,?,?,?)").bind(conversation,uid,name,username,message).run();
   return json({ok:true,id:result.meta?.last_row_id||null});
  }
  const room=clean(body.room).slice(0,32),roomRow=await env.DB.prepare("SELECT id,kind FROM chat_rooms WHERE id=?").bind(room).first();
  if(!roomRow)return json({ok:false,error:"Chat room not found."},404);
  const recent=await env.DB.prepare("SELECT created_at FROM chat_messages WHERE sender_id=? ORDER BY id DESC LIMIT 1").bind(uid).first();
  if(recent?.created_at&&Date.now()-Date.parse(recent.created_at.replace(" ","T")+"Z")<1200)return json({ok:false,error:"Please wait a moment before sending another message."},429);
  const result=await env.DB.prepare("INSERT INTO chat_messages(room_id,sender_id,sender_name,sender_username,message) VALUES (?,?,?,?,?)").bind(room,uid,name,username,message).run();
  return json({ok:true,id:result.meta?.last_row_id||null});
 }catch(error){return json({ok:false,error:"The chat service could not complete that request."},500)}
}
