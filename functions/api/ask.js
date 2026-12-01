const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});

async function verifyTelegramInitData(initData,botToken){
  if(!initData||!botToken)return null;
  const params=new URLSearchParams(initData),receivedHash=params.get("hash");
  if(!receivedHash)return null;
  params.delete("hash");
  const checkString=[...params.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>k+"="+v).join("\n");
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
  try{const user=JSON.parse(params.get("user")||"{}");return user.id?user:null}catch{return null}
}

export async function onRequest({request,env}){
  if(request.method!=="POST")return json({ok:false,error:"Method not allowed."},405);
  if(!env.AI)return json({ok:false,error:"AI service is not connected yet. The project needs its Workers AI binding named AI."},503);
  if(!env.TELEGRAM_BOT_TOKEN)return json({ok:false,error:"Telegram verification is not configured."},503);
  const auth=request.headers.get("Authorization")||"";
  const user=await verifyTelegramInitData(auth.startsWith("tma ")?auth.slice(4):"",env.TELEGRAM_BOT_TOKEN).catch(()=>null);
  if(!user)return json({ok:false,error:"Telegram login is invalid or expired. Reopen the Mini App."},401);
  let body;try{body=await request.json()}catch{return json({ok:false,error:"Please send a valid question."},400)}
  const question=typeof body.question==="string"?body.question.trim():"";
  if(!question)return json({ok:false,error:"Write a question first."},400);
  if(question.length>2000)return json({ok:false,error:"Please keep your question under 2,000 characters."},413);
  const language=body.language==="ar"?"Arabic":"Afaan Oromoo";
  const system="You are the Islamic Learning Hub educational study assistant. Reply in the language used by the learner; if unclear, use "+language+". You may explain general Islamic studies, Arabic language, Quran study methods, Tajweed concepts, Seerah, Hadith studies, and help create revision questions. Be respectful, clear, beginner-friendly, and distinguish established facts from differences of scholarly opinion. CRITICAL RELIGIOUS SAFETY: You are not a mufti and must not issue personal fatwas, declare halal/haram rulings for a user's specific case, or present yourself as a scholar. For personal rulings, marriage/divorce, inheritance, finance, medical matters, or disputed issues, explain that a qualified scholar should be consulted. Never invent Quran verses, Hadith wording, source names, reference numbers, chains, or quotations. If unsure of an exact citation, say so and give no fabricated citation. Clearly label uncertain information. Do not claim to have checked external books or databases. Keep answers concise but useful. Do not request or reveal private personal information.";
  try{
    const result=await env.AI.run("@cf/meta/llama-3.1-8b-instruct",{messages:[{role:"system",content:system},{role:"user",content:question}],max_tokens:700,temperature:0.35});
    const answer=typeof result==="string"?result:(result?.response||result?.result||"");
    if(!answer)return json({ok:false,error:"The AI model returned an empty answer. Please try again."},502);
    return json({ok:true,answer:String(answer).slice(0,7000)});
  }catch(error){return json({ok:false,error:"The AI service could not complete this request. Please try again later."},502)}
}
