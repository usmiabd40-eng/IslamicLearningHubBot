const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});

async function verifyTelegramInitData(initData,botToken){
  if(!initData||!botToken)return null;
  const params=new URLSearchParams(initData);
  const receivedHash=params.get("hash");
  if(!receivedHash)return null;
  params.delete("hash");
  const entries=[...params.entries()].sort(([a],[b])=>a.localeCompare(b));
  const checkString=entries.map(([k,v])=>k+"="+v).join("\n");
  const encoder=new TextEncoder();
  const key=await crypto.subtle.importKey("raw",encoder.encode("WebAppData"),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  const secret=await crypto.subtle.sign("HMAC",key,encoder.encode(botToken));
  const hmacKey=await crypto.subtle.importKey("raw",secret,{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  const signature=new Uint8Array(await crypto.subtle.sign("HMAC",hmacKey,encoder.encode(checkString)));
  const expected=[...signature].map(b=>b.toString(16).padStart(2,"0")).join("");
  if(expected.length!==receivedHash.length)return null;
  let diff=0;for(let i=0;i<expected.length;i++)diff|=expected.charCodeAt(i)^receivedHash.charCodeAt(i);
  if(diff!==0)return null;
  const authDate=Number(params.get("auth_date"));
  if(!Number.isFinite(authDate)||Math.abs(Date.now()/1000-authDate)>86400)return null;
  try{const user=JSON.parse(params.get("user")||"{}");if(!user.id)return null;return user}catch{return null}
}

export async function onRequest(context){
  const {request,env}=context;
  if(request.method!=="GET"&&request.method!=="POST")return json({ok:false,error:"Method not allowed"},405);
  if(!env.DB)return json({ok:false,error:"Database binding DB is not configured."},503);
  if(!env.TELEGRAM_BOT_TOKEN)return json({ok:false,error:"Telegram verification secret is not configured."},503);
  const authorization=request.headers.get("Authorization")||"";
  const initData=authorization.startsWith("tma ")?authorization.slice(4):"";
  let user;
  try{user=await verifyTelegramInitData(initData,env.TELEGRAM_BOT_TOKEN)}catch{return json({ok:false,error:"Could not verify Telegram login."},401)}
  if(!user)return json({ok:false,error:"Telegram login is invalid or expired. Reopen the Mini App."},401);
  const telegramId=String(user.id);
  const firstName=String(user.first_name||"").slice(0,128);
  const username=String(user.username||"").slice(0,64);
  try{
    await env.DB.prepare("INSERT INTO students (telegram_id,first_name,username) VALUES (?,?,?) ON CONFLICT(telegram_id) DO UPDATE SET first_name=excluded.first_name,username=excluded.username,updated_at=CURRENT_TIMESTAMP").bind(telegramId,firstName,username).run();
    if(request.method==="GET"){
      const row=await env.DB.prepare("SELECT completed_json,bookmarks_json,quiz_best,quiz_score,dhikr,(SELECT language FROM students WHERE telegram_id=?) AS language FROM learning_progress WHERE telegram_id=?").bind(telegramId,telegramId).first();
      if(!row)return json({ok:true,progress:null});
      return json({ok:true,progress:{completed:JSON.parse(row.completed_json),bookmarks:JSON.parse(row.bookmarks_json),quizBest:row.quiz_best,quizScore:row.quiz_score,dhikr:row.dhikr,language:row.language==="ar"?"ar":"om"}});
    }
    const body=await request.json();
    const completed=Array.isArray(body.completed)?body.completed.filter(x=>typeof x==="string").slice(0,100):[];
    const bookmarks=Array.isArray(body.bookmarks)?body.bookmarks.filter(x=>typeof x==="string").slice(0,200):[];
    const int=(v,min,max)=>Number.isInteger(v)?Math.min(max,Math.max(min,v)):0;
    const quizBest=int(body.quizBest,0,100),quizScore=int(body.quizScore,0,100),dhikr=int(body.dhikr,0,33);
    const language=body.language==="ar"?"ar":"om";
    await env.DB.prepare("UPDATE students SET language=?,updated_at=CURRENT_TIMESTAMP WHERE telegram_id=?").bind(language,telegramId).run();
    await env.DB.prepare("INSERT INTO learning_progress (telegram_id,completed_json,bookmarks_json,quiz_best,quiz_score,dhikr) VALUES (?,?,?,?,?,?) ON CONFLICT(telegram_id) DO UPDATE SET completed_json=excluded.completed_json,bookmarks_json=excluded.bookmarks_json,quiz_best=excluded.quiz_best,quiz_score=excluded.quiz_score,dhikr=excluded.dhikr,updated_at=CURRENT_TIMESTAMP").bind(telegramId,JSON.stringify(completed),JSON.stringify(bookmarks),quizBest,quizScore,dhikr).run();
    return json({ok:true,saved:true});
  }catch(error){return json({ok:false,error:"Could not save learning progress."},500)}
}
