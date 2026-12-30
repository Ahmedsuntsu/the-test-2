const QUESTIONS=10;
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}});
const token=()=>{let b=new Uint8Array(24);crypto.getRandomValues(b);return Array.from(b,x=>x.toString(16).padStart(2,'0')).join('')};
function validAnswers(a){return Array.isArray(a)&&a.length===QUESTIONS&&a.every(x=>Number.isInteger(x)&&x>=1&&x<=10)}
function hash(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return (h>>>0).toString(16)}
const ends=[['روح الجلسة','الغامض اللطيف'],['سند الفريق','العفوي الجميل'],['المغامر الذكي','القلب الهادي'],['مرن من الطراز الأول','يحب الخطة الواضحة'],['صريح ورايق','دبلوماسي'],['جريء ويبدأ','يفكرها على مهله'],['ملك الحلول','يحوّلها لسالفة'],['قلب الفريق','يحتاج مساحة هدوء'],['جريء ويبدأ','يخطط بثبات'],['قلبه يسبق كلامه','تفاصيله عالمه الخاص']];
const dimensions=['الحضور','مواقف التأخير','الذكاء الاجتماعي','المرونة','المسؤولية','الصراحة','المرونة','الاهتمام','الجرأة','الاهتمام'];
const radarGroups=[[0,2],[4],[8],[6],[7]];
export async function onRequest({request,env,params}){
  if(!env.DB)return json({error:'قاعدة البيانات غير مربوطة. راجع إعدادات D1.'},503);
  let path=Array.isArray(params.path)?params.path.join('/'):String(params.path||'');
  try{
    if(request.method==='POST'&&path==='create'){
      let b=await request.json();if(!b||!validAnswers(b.answers))return json({error:'الإجابات غير مكتملة أو غير صالحة.'},400);
      let share=token(),result=token();await env.DB.prepare('INSERT INTO quizzes (share_token,result_token,self_answers) VALUES (?,?,?)').bind(share,result,JSON.stringify(b.answers)).run();return json({share,result});
    }
    if(request.method==='POST'&&path==='submit'){
      let b=await request.json();if(!b||typeof b.token!=='string'||!/^[a-f0-9]{48}$/.test(b.token)||!validAnswers(b.answers)||typeof b.device!=='string'||!/^[a-f0-9-]{32,40}$/i.test(b.device))return json({error:'بيانات الإجابة غير صالحة.'},400);
      let q=await env.DB.prepare('SELECT id FROM quizzes WHERE share_token=?').bind(b.token).first();if(!q)return json({error:'رابط المشاركة غير صالح.'},404);
      let previous=await env.DB.prepare('SELECT answers FROM responses WHERE quiz_id=?').bind(q.id).all(),comparison=null;if(previous.results.length>=2){let av=Array(10).fill(0);for(let row of previous.results)JSON.parse(row.answers).forEach((v,i)=>av[i]+=v/previous.results.length);let matches=b.answers.reduce((s,v,i)=>s+(Math.abs(v-av[i])<=1?1:0),0);comparison=Math.round(matches/10*100)}
      let out=await env.DB.prepare('INSERT OR IGNORE INTO responses (quiz_id,device_hash,answers) VALUES (?,?,?)').bind(q.id,hash(b.device),JSON.stringify(b.answers)).run();if(!out.meta.changes)return json({error:'تم تسجيل إجابة من هذا الجهاز لهذا الاختبار مسبقًا.'},429);return json({ok:true,comparison});
    }
    if(request.method==='GET'&&path.startsWith('results/')){
      let t=path.slice(8);if(!/^[a-f0-9]{48}$/.test(t))return json({error:'الرابط غير صالح.'},404);let q=await env.DB.prepare('SELECT id,self_answers,share_token FROM quizzes WHERE result_token=?').bind(t).first();if(!q)return json({error:'الرابط غير صالح.'},404);
      let rows=await env.DB.prepare('SELECT answers FROM responses WHERE quiz_id=?').bind(q.id).all(),self=JSON.parse(q.self_answers),n=rows.results.length;if(n<3)return json({count:n,remaining:Math.max(0,3-n)});let sums=Array(10).fill(0),matches=rows.results.reduce((acc,r)=>{let a=JSON.parse(r.answers);a.forEach((x,i)=>{sums[i]+=x});return acc+a.reduce((z,x,i)=>z+(Math.abs(x-self[i])<=1?1:0),0)},0);let avg=sums.map(x=>x/n),diff=avg.map((x,i)=>({i,d:Math.abs(x-self[i])})).sort((a,b)=>b.d-a.d)[0],groupAvg=radarGroups.map(g=>g.reduce((s,i)=>s+avg[i],0)/g.length),top=groupAvg.indexOf(Math.max(...groupAvg)),rep=[0,4,8,6,7][top];return json({count:n,remaining:0,match:Math.round(matches/(n*10)*100),scores:avg,selfScores:self,share:q.share_token,topLabel:avg[rep]>=5?ends[rep][0]:ends[rep][1],diffLabel:dimensions[diff.i],diffText:`أنت قيّمتها ${self[diff.i]} من ١٠، وأصحابك حوالي ${Math.round(avg[diff.i])} من ١٠.`});
    }
    return json({error:'المسار غير موجود.'},404);
  }catch(e){return json({error:'تعذر إكمال الطلب. حاول مجددًا.'},500)}
}
