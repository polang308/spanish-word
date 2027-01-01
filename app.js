{
{const l=document.createElement('link');l.rel='stylesheet';l.href='https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.css';document.head.append(l)}
const {DAY,GAP,shuf,norm,parse,entries,find,judge,options,mix}=Core;
const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const today=()=>{const d=new Date();return Math.floor((d-d.getTimezoneOffset()*6e4)/DAY)};
const CHK='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.500 12.500l4.300 4.300 8.700-9.300"/></svg>';

/* ---------- 단어 ---------- */
let base=[],E=[],byId=new Map(),DS=[],ready=false;
function rebuild(){byId=new Map();E=[];const has=new Set(base.map(r=>r[0]+'|'+norm(r[1])));
  for(const r of [...base,...(M.x||[]).filter(r=>!has.has(r[0]+'|'+norm(r[1])))])for(const e of entries(r))if(!byId.has(e.id)){byId.set(e.id,e);E.push(e)}
  E=E.map((e,i)=>[e,i]).sort((a,b)=>a[0].d-b[0].d||a[1]-b[1]).map(x=>x[0]);DS=[...new Set(E.map(e=>e.d))];
  // 새 Day 단어가 들어오면 이번 Day가 저절로 넘어간다
  const mx=DS.at(-1)||0;if(mx>(M.mx||0)){M.day=mx;M.mx=mx}if(!DS.includes(M.day))M.day=mx}
const of=d=>E.filter(e=>e.d===d),prevDay=()=>DS[DS.indexOf(M.day)-1];

/* ---------- 저장 ---------- */
// P[단어]=[단계, 다시 나올 날, 맞힘, 틀림, 저장한 때, 별표, 익힘, 연속 맞힘]
const P={};let M={day:0,mx:0,size:10,days:{},s:{},t:{},x:[],rd:0,rw:0,ts:0};
const LS='es1.';const lget=k=>{try{return JSON.parse(localStorage.getItem(LS+k))}catch{return null}},lset=(k,v)=>{try{localStorage.setItem(LS+k,JSON.stringify(v))}catch{}};
let db=null,uid=null,synced=false,timer=0,busy=false;const dirty=new Set();
const mergeP=o=>{for(const k in o||{})if(Array.isArray(o[k])&&(!P[k]||o[k][4]>P[k][4]))P[k]=o[k]};
function mergeM(o){if(!o||typeof o!=='object')return;const mx=(a,b)=>{const r={...a};for(const k in b||{})r[k]=Math.max(r[k]||0,b[k]);return r};
  const days=mx(M.days,o.days),t=mx(M.t,o.t),x=[...(M.x||[])],xd=new Set([...(M.xd||[]),...(o.xd||[])]);
  for(const r of o.x||[])if(!x.some(y=>y[0]===r[0]&&y[1]===r[1]))x.push(r);
  if((o.ts||0)>(M.ts||0))M={...M,...o};
  M.days=days;M.t=t;M.xd=[...xd];M.x=x.filter(r=>!xd.has(r[5]))}
mergeP(lget('p'));mergeM(lget('m'));
function saveP(){lset('p',P);dirty.add('p');later()}
function saveM(){M.ts=Date.now();lset('m',M);dirty.add('m');later()}
function later(){clearTimeout(timer);timer=setTimeout(flush,1200)}
const ref=k=>db.doc('data/users/'+uid+'/'+k);
async function flush(){if(!db||!synced||busy||!dirty.size)return;busy=true;
  try{for(const k of [...dirty]){const s=await ref(k).get(),o=s.exists?JSON.parse(s.data().j):null;
    k==='m'?mergeM(o):mergeP(o);dirty.delete(k);try{await ref(k).set({j:JSON.stringify(k==='m'?M:P)})}catch(e){dirty.add(k);throw e}}syncMsg(1)}catch(e){syncMsg(0)}
  busy=false}
const syncMsg=v=>$('sync').textContent=v?'학습 기록은 내 계정에 저장돼요. 다른 기기에서도 이어서 할 수 있어요.':'지금은 이 기기에만 기록이 저장되고 있어요.';
addEventListener('visibilitychange',()=>{if(document.hidden)flush()});
async function connect(){syncMsg(0);if(!window.claude?.use){$('sync').textContent='학습 기록은 이 기기에 저장돼요.';return}
  claude.use('tts').then(t=>{tts=t}).catch(()=>{});
  try{const [d,u]=await Promise.all([claude.use('db'),claude.use('user')]);if(!d||!u)return;db=d;uid=await u.id();if(!uid)return;
    for(const k of ['m','p']){const s=await ref(k).get();if(s.exists){const o=JSON.parse(s.data().j);k==='m'?mergeM(o):mergeP(o)}}
    synced=true;syncMsg(1);if(Object.keys(P).length)dirty.add('p');if(M.ts)dirty.add('m');later();
    if($('play').hidden){rebuild();draw()}}catch(e){}}

/* ---------- 소리 ---------- */
let ev=null,tts=null;
const pick=()=>{try{const v=speechSynthesis.getVoices().filter(v=>/^es/i.test(v.lang));ev=v.find(v=>/^es[-_]ES/i.test(v.lang))||v[0]||ev}catch{}};
if('speechSynthesis' in window){pick();speechSynthesis.addEventListener?.('voiceschanged',pick)}
// 미리 만든 음성: voice-Day.json 안에 {글: mp3(base64)}. 없는 글(직접 붙여 넣은 단어)만 휴대폰 음성으로 읽는다
const VO={},au=new Audio();let sayNo=0;
const voice=d=>VO[d]||(VO[d]=fetch('voice-'+d+'.json').then(r=>{if(!r.ok)throw 0;return r.json()}).then(o=>VO[d].o=o).catch(()=>{const p=VO[d];setTimeout(()=>{if(VO[d]===p)delete VO[d]},5000);return p?.o||{}}));
function play(b){const u=Uint8Array.from(atob(b),c=>c.charCodeAt(0));if(au.src)URL.revokeObjectURL(au.src);au.src=URL.createObjectURL(new Blob([u],{type:'audio/mpeg'}));return au.play()}
function speak(t,rate,d){const k=++sayNo,go=o=>{if(k!==sayNo)return;try{speechSynthesis.cancel()}catch{}if(o[t])play(o[t]).catch(()=>{});else{au.pause();device(t,rate)}};const v=voice(d);v.o?go(v.o):v.then(go)}
function device(t,rate){pick();if('speechSynthesis' in window&&(ev||!tts)){const u=new SpeechSynthesisUtterance(t);u.lang='es-ES';if(ev)u.voice=ev;u.rate=rate;speechSynthesis.cancel();speechSynthesis.speak(u)}else if(tts)tts.speak(t,{language:'es-ES',rate}).catch(()=>{})}
const SPK='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/></svg>';
const spk=(t,d,l)=>`<button class="sp" type="button" data-say="${esc(t)}" data-r="${l?.7:.8}" data-d="${d}" aria-label="${l||'발음 듣기'}">${SPK}</button>`;
const sayOf=e=>e.forms.join(', ');
const star=id=>`<button class="star" type="button" data-star="${esc(id)}" aria-pressed="${!!P[id]?.[5]}" aria-label="저장"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.800l2.500 5.200 5.700.8-4.100 4 1 5.700-5.100-2.700-5.100 2.700 1-5.700-4.100-4 5.700-.8z"/></svg></button>`;
const rec=id=>P[id]?[...P[id]]:[0,0,0,0,0,0,0,0];
document.addEventListener('click',x=>{const b=x.target.closest('[data-say]');if(b)return speak(b.dataset.say,+b.dataset.r,+b.dataset.d);
  const s=x.target.closest('[data-star]');if(s){const id=s.dataset.star,p=rec(id);p[5]=p[5]?0:1;p[4]=Date.now();P[id]=p;saveP();s.setAttribute('aria-pressed',!!p[5]);counts()}});

/* ---------- 그림 ---------- */
function tile(n){const c='#1b49b4',y='#f0a02c',w='#fffdf6',fl=(x,z)=>`<g transform="translate(${x} ${z})"><path d="M0-15C5-9 9-5 15 0 9 5 5 9 0 15-5 9-9 5-15 0-9-5-5-9 0-15Z" fill="${c}"/><circle r="4.500" fill="${y}"/></g>`,
  sp=(x,z,r)=>`<g transform="translate(${x} ${z}) rotate(${r})"><path d="M-17 0C-10-7-4-6 0 0 4-6 10-7 17 0 10 4 4 5 0 0-4 5-10 4-17 0Z" fill="${c}" opacity=".78"/><circle cy="0" r="2.600" fill="${y}"/></g>`;
  return`<svg class="tile" viewBox="0 0 172 177" role="img" aria-label="${n==='ok'?'완료':'Day '+n}"><path d="M0 10h172v162a5 5 0 0 1-5 5H5a5 5 0 0 1-5-5Z" fill="#e2d9c4"/><rect width="172" height="172" rx="5" fill="${w}"/><rect x="7" y="7" width="158" height="158" fill="none" stroke="${c}" stroke-width="5"/><rect x="40" y="40" width="92" height="92" fill="none" stroke="${c}" stroke-width="1.800"/>${fl(25,25)+fl(147,25)+fl(25,147)+fl(147,147)}${[64,108].map(p=>sp(p,25,0)+sp(p,147,180)+sp(25,p,-90)+sp(147,p,90)).join('')}${n==='ok'?`<path d="M64 88l16 16 28-33" fill="none" stroke="${c}" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>`:`<text x="86" y="66" text-anchor="middle" font-family="Alegreya,Georgia,serif" font-size="19" font-weight="700" fill="${c}">Day</text><text x="86" y="${n>99?114:118}" text-anchor="middle" font-family="Alegreya,Georgia,serif" font-size="${n>99?46:60}" font-weight="900" fill="${c}" style="font-variant-numeric:lining-nums">${n}</text>`}</svg>`}

/* ---------- 예문과 카드 ---------- */
const mk=e=>{const r=find(e.es,e.ex);return r?esc(e.ex.slice(0,r[0]))+'<mark>'+esc(e.ex.slice(...r))+'</mark>'+esc(e.ex.slice(r[1])):esc(e.ex)};
const exb=e=>e.ex?`<div class="exb"><div><p class="es" lang="es" style="color:var(--ink)">${mk(e)}</p><p>${esc(e.tr)}</p></div>${spk(e.ex,e.d,'예문 듣기')}</div>`:'';
// 답이 적힌 괄호 (uno → un) 는 문제에서 뺀다
const hintKo=e=>e.tr.replace(/\s*\([^)]*[a-záéíóúüñ][^)]*\)/gi,'');
const card=e=>`<div class="dc"><div class="dt"><span class="tag">Day ${e.d}</span>${star(e.id)}</div><div class="cw"><span class="es" lang="es">${esc(e.show)}</span>${spk(sayOf(e),e.d)}</div><p class="mean">${esc(e.ko)}</p>${e.note?`<p class="nt">${esc(e.note)}</p>`:''}${exb(e)}</div>`;

/* ---------- 학습 묶음 ---------- */
// t 저번 Day 시험, l 이번 Day 익히기, d 이번 Day 문제, r 지난 단어 복습, w 자주 틀린 단어, s 저장한 단어
const tested=id=>P[id]&&P[id][2]+P[id][3]>0;
const dueL=()=>{const t=today(),pd=prevDay();return E.filter(e=>e.d<M.day&&(e.d!==pd||M.t[pd])&&(!tested(e.id)||P[e.id][1]<=t))};
const newL=()=>of(M.day).filter(e=>!P[e.id]?.[6]&&!tested(e.id));
const weakL=()=>E.filter(e=>P[e.id]&&P[e.id][3]>0&&P[e.id][7]<3).sort((a,b)=>P[b.id][3]-P[a.id][3]),savedL=()=>E.filter(e=>P[e.id]?.[5]);
const keyOf=k=>k==='t'?'t'+prevDay():k==='l'||k==='d'?k+M.day:k;
const NAME={t:'단어 시험',l:'새 단어 익히기',d:'문제 풀기',r:'지난 단어 복습',w:'자주 틀린 단어',s:'저장한 단어'};
let cur=null; // 지금 하고 있는 묶음 이름
const S=()=>M.s[cur];
const chunk=(a,n)=>a.length?[a.slice(0,n),...chunk(a.slice(n),n)]:[];
function make(k){
  if(k==='l'){const l=newL().slice(0,M.size),cs=chunk(l,5);if(cs.length>1&&cs.at(-1).length<3)cs[cs.length-2].push(...cs.pop());
    return[...cs.flatMap(c=>[...c.map(e=>[e.id,'c']),...shuf(c).map(e=>[e.id,Math.random()<.5?'m':'s'])]),...shuf(l).map(e=>[e.id,'t'])]}
  if(k==='r'){const d=shuf(dueL()),a=d.filter(e=>tested(e.id)).sort((x,y)=>P[x.id][1]-P[y.id][1]),b=d.filter(e=>!tested(e.id));return mix(shuf([...a,...b].slice(0,M.size)))}
  const l=k==='t'?of(prevDay()):k==='d'?of(M.day):shuf(k==='w'?weakL():savedL()).slice(0,M.size);return mix(shuf(l))}
function start(k,again){const key=keyOf(k);if(again||!M.s[key]?.q?.length){const q=make(k);if(!q.length)return;M.s[key]={k,q,total:q.length,done:0,first:0,miss:[],n:new Set(q.map(x=>x[0])).size,cur:null}}
  cur=key;saveM();$('play').hidden=false;document.body.style.overflow='hidden';ask()}
function hide(){sayNo++;au.pause();cur=null;$('play').hidden=true;document.body.style.overflow='';draw()}
const prog=()=>{const s=S();$('pb').style.width=s.done/s.total*100+'%';$('pn').textContent=s.done+' / '+s.total};
const how=e=>e.c==='n'?(e.forms.length>1?'관사까지 써요. 남성형이나 여성형 중 하나만 써도 돼요.':'관사(el, la)까지 써요.'):e.c==='v'?'동사 원형으로 써요.':e.pair?'남성형이나 여성형 중 하나만 써도 돼요.':'강세 부호까지 정확하게 써요.';

function ask(){const s=S();while(s.q.length&&!byId.has(s.q[0][0])){s.q.shift();s.total--}
  if(!s.q.length)return finish();prog();const [id,ty]=s.q[0],e=byId.get(id);for(const x of s.q.slice(0,3))if(byId.has(x[0]))voice(byId.get(x[0]).d);$('body').scrollTop=0;
  if(ty==='c'){$('stage').innerHTML=card(e);$('fw').innerHTML='<div class="two"><button class="line" id="bk">이전</button><button class="big" id="go">다음</button></div>';
    $('bk').disabled=!s.back?.length;$('bk').onclick=()=>{s.q.unshift(s.back.pop());s.done--;saveM();ask()};
    $('go').onclick=()=>{(s.back=s.back||[]).push(s.q.shift());s.done++;saveM();ask()};return}
  s.back=[];let c=s.cur;if(!c||c.id!==id||c.ty!==ty){c=s.cur={id,ty,o:ty==='t'?null:options(e,ty,E,M.day),v:''};saveM()}
  const again=s.miss.includes(id+ty);
  const head=ty==='m'?`<span class="es${e.show.length>22?' lg':''}" lang="es">${esc(e.show)}</span>${spk(sayOf(e),e.d)}`:`<b>${esc(e.ko)}</b>`,ko=ty!=='m'&&hintKo(e);
  $('stage').innerHTML=`<p class="ask">${{m:'뜻을 골라 보세요',s:'스페인어를 골라 보세요',t:'스페인어로 써 보세요'}[ty]}</p><div class="qc"><span class="tag">${again?'다시 풀기':'Day '+e.d}</span><div class="hw">${head}</div>${ko?`<p class="sub">${esc(ko)}</p>`:''}</div>`+
   (ty==='t'?`<form id="fm"><input id="ans" lang="es" type="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" placeholder="여기에 쓰기" aria-label="스페인어로 쓰기"><p class="msg" id="msg" role="status">${how(e)}</p><button class="big" id="sub">확인</button></form>`
    :`<div class="opts ${ty==='s'?'e':''}" id="opts"${ty==='s'?' lang="es"':''}>${c.o.map((x,k)=>`<button data-i="${k}">${esc(x)}</button>`).join('')}</div>`);
  $('fw').innerHTML='<button class="ghost" id="idk" style="color:var(--sub)">모르겠어요</button>';
  if(ty==='t'){const a=$('ans');a.value=c.v||'';a.oninput=()=>{c.v=a.value;lset('m',M)};
    $('fm').onsubmit=x=>{x.preventDefault();if(!norm(a.value)){a.focus();return}const j=judge(e,a.value,E);
      if(j.other){$('msg').innerHTML=`<b class="es" lang="es">${esc(j.other.show)}</b>도 같은 뜻이에요. 여기서는 다른 단어를 써 보세요.`;a.focus();a.select();return}
      result(e,j.ok,{j,v:a.value.trim()})};
    $('idk').onclick=()=>result(e,false,{});a.focus({preventScroll:true})}
  else{const right=ty==='m'?e.ko:e.show,go=b=>{const ok=!!b&&c.o[b.dataset.i]===right;for(const x of $('opts').children){x.disabled=true;if(c.o[x.dataset.i]===right)x.className='ok';else if(x===b)x.className='no'}result(e,ok,{})};
    $('opts').onclick=x=>{const b=x.target.closest('button');if(b&&!b.disabled)go(b)};$('idk').onclick=()=>go(null)}}
const marked=d=>d.map(([c,s])=>s?esc(c):`<mark>${esc(c)}</mark>`).join('');
function result(e,ok,{j,v}){const s=S(),ty=s.q[0][1];document.activeElement?.blur?.();
  if(ty==='t'){const n0=j?.near||'',far=j?.diff&&j.diff[1].filter(x=>!x[1]).length>Math.max(2,n0.length*.35)&&!j.why,dd=far?null:j?.diff,one=e.forms.length<2;$('fm').outerHTML=(v&&!ok?`<div class="cmp f"><span>내가 쓴 답${j.why?': '+j.why:''}</span><b class="es" lang="es">${dd?marked(dd[0]):esc(v)}</b></div>`:'')+
    `<div class="cmp r"><span>${ok?'정답':'바른 답'}</span><b class="es" lang="es">${dd&&!ok&&one?marked(dd[1]):esc(e.show)}</b></div>`}
  $('stage').insertAdjacentHTML('beforeend',(e.note?`<p class="nt" style="padding:12px 0 0">${esc(e.note)}</p>`:'')+exb(e));
  grade(e,ty,ok);prog();
  $('fw').innerHTML=`<p class="res ${ok?'ok':'no'}" role="status">${ok?'정답이에요!':v||ty!=='t'?'아쉬워요. 이따가 한 번 더 나와요':'괜찮아요. 이따가 한 번 더 나와요'}</p><button class="big" id="go">${s.q.length?'다음':'마치기'}</button>`;
  $('go').onclick=ask;$('go').focus({preventScroll:true});$('body').scrollTo({top:9999,behavior:'smooth'})}
function grade(e,ty,ok){const s=S(),k=s.k,key=e.id+ty,again=s.miss.includes(key),t=today(),p=rec(e.id);
  if(!again){M.days[t]=(M.days[t]||0)+1;if(ok)s.first++;
    if(k!=='l'){p[ok?2:3]++;p[7]=ok?p[7]+1:0;
      // 날짜가 되기 전에 미리 맞힌 것은 간격에 넣지 않는다. 틀리면 언제든 다음 날부터 다시
      if(!ok){p[0]=0;p[1]=t+1}else if(p[1]<=t){p[0]=Math.min(p[0]+1,7);p[1]=t+GAP[p[0]]}}}
  if(k==='l'&&ty==='t'&&ok)p[6]=1;p[4]=Date.now();P[e.id]=p;saveP();
  const it=s.q.shift();s.cur=null;if(ok)s.done++;else{if(!again)s.miss.push(key);s.q.push(it)}
  if(!s.q.length){if(k==='t')M.t[+cur.slice(1)]=t;if(k==='r'){M.rd=t;M.rw=M.day}}saveM()}
function finish(){const s=S(),k=s.k,d=+cur.slice(1)||0;
  const left=k==='l'?newL().length:k==='r'?dueL().length:0,ms=[...new Set(s.miss.map(x=>x.slice(0,-1)))].map(i=>byId.get(i)).filter(Boolean);
  delete M.s[cur];saveM();$('pb').style.width='100%';$('pn').textContent='';
  $('stage').innerHTML=`<div class="fin">${tile('ok')}<h2>${{t:`Day ${d} 단어 시험을 마쳤어요`,l:left?`단어 ${s.n}개를 익혔어요`:`Day ${d} 단어를 다 익혔어요`,d:`Day ${d} 문제를 다 풀었어요`}[k]||'복습을 마쳤어요'}</h2>${ms.length?`<p class="sub" style="margin:22px 0 8px;text-align:left;font-weight:700">한 번 더 보면 좋은 단어</p>${ms.map(e=>`<div class="fl"><span class="es" lang="es">${esc(e.show)}</span><span>${esc(e.ko)}</span></div>`).join('')}`:'<p class="sub">전부 한 번에 맞혔어요.</p>'}</div>`;
  $('fw').innerHTML=(left?`<button class="big" id="go">${Math.min(left,M.size)}개 더 하기</button><button class="ghost" id="hm">처음 화면으로</button>`:'<button class="big" id="hm">처음 화면으로</button>');
  if(left)$('go').onclick=()=>start(k,1);$('hm').onclick=hide;$('body').scrollTop=0}
$('close').onclick=()=>{if(cur&&S()?.cur)lset('m',M);hide()};

/* ---------- 화면 ---------- */
let tab='home',wd=null,hideW='no',lim=60;
const press=(el,arr,c,f)=>{el.innerHTML=arr.map(([v,t])=>`<button data-v="${v}" aria-pressed="${String(v)===String(c)}">${t}</button>`).join('');el.onclick=x=>{const b=x.target.closest('button');if(b)f(b.dataset.v)}};
function streak(){let d=today(),n=0;if(!M.days[d])d--;while(M.days[d]){n++;d--}return n}
function counts(){const w=weakL().length,s=savedL().length;$('weakn').textContent=w;$('savedn').textContent=s;$('weak').disabled=!w;$('saved').disabled=!s}
function steps(){const pd=prevDay(),t=today(),out=[],run=k=>M.s[keyOf(k)]?.q?.length?M.s[keyOf(k)]:null,pr=s=>`${s.done} / ${s.total}까지 했어요`;
  if(pd){const s=run('t'),n=of(pd).length,dn=!s&&!!M.t[pd];out.push({k:'t',b:`Day ${pd} 단어 시험`,s:s?pr(s):dn?'시험을 마쳤어요':`단어 ${n}개`,dn,go:s?'이어서':'시작'})}
  const all=of(M.day),nw=newL().length;
  if(nw){const s=run('l');out.push({k:'l',b:`Day ${M.day} 새 단어 익히기`,s:s?pr(s):nw<all.length?`${all.length}개 중 ${all.length-nw}개 익혔어요`:`단어 ${nw}개`,go:s?'이어서':'시작'})}
  else{const s=run('d');out.push({k:'d',b:`Day ${M.day} 문제 풀기`,s:s?pr(s):'단어를 다 익혔어요',dn:!s,go:s?'이어서':'시작'})}
  const s=run('r'),d=dueL().length,dn=!s&&(M.rd===t&&M.rw>=M.day||!d); // 복습을 마친 표시는 Day마다 따로. 새 Day가 들어오면 그날 또 할 수 있다
  if(pd)out.push({k:'r',b:'지난 단어 복습',s:s?pr(s):!d?'오늘 복습할 단어가 없어요':dn?'오늘 복습을 마쳤어요':`오늘은 ${Math.min(d,M.size)}개`,dn,off:!s&&!d,go:s?'이어서':'시작'});
  return out}
function draw(){if(!ready)return;
  $('home').hidden=tab!=='home';$('words').hidden=tab!=='words';$('rec').hidden=tab!=='rec';
  document.querySelectorAll('nav button').forEach(b=>b.dataset.t===tab?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));
  if(tab==='home'){const n=streak(),i=DS.indexOf(M.day);$('streak').textContent=n?n+'일 연속':'';$('tile').innerHTML=tile(M.day);$('dp').disabled=i<=0;$('dn').disabled=i>=DS.length-1;
    const st=steps(),nx=st.find(x=>!x.dn);
    $('steps').innerHTML=st.map(x=>`<button class="step ${x.dn?'done':x===nx?'now':''}" data-k="${x.k}"${x.off?' disabled':''}><i>${x.dn?CHK:''}</i><span><b>${x.b}</b><span>${x.s}</span></span><em>${x.off?'':x.dn?x.k==='d'?'풀기':'한 번 더':x.go}</em></button>`).join('');counts()}
  if(tab==='words')list();if(tab==='rec')record()}
$('steps').onclick=x=>{const b=x.target.closest('[data-k]');if(b&&!b.disabled)start(b.dataset.k)};
$('dp').onclick=()=>{M.day=DS[DS.indexOf(M.day)-1];saveM();draw()};$('dn').onclick=()=>{M.day=DS[DS.indexOf(M.day)+1];saveM();draw()};
$('weak').onclick=()=>start('w',1);$('saved').onclick=()=>start('s',1);
function list(){if(wd===null||wd&&!DS.includes(wd))wd=M.day;press($('wd'),[[0,'전체'],...[...DS].reverse().map(d=>[d,'Day '+d])],wd,v=>{wd=+v;lim=60;list()});
  press($('wh'),[['no','다 보기'],['ko','뜻 가리기'],['es','스페인어 가리기']],hideW,v=>{hideW=v;list()});
  const q=norm($('q').value),b=Core.bare(q),l=E.filter(e=>(!wd||e.d===wd)&&(!q||Core.bare(norm(e.show)).includes(b)||e.ko.includes(q)));let pd=0;
  $('list').innerHTML=l.slice(0,lim).map(e=>(e.d!==pd?(pd=e.d,`<p class="dh">Day ${e.d}</p>`):'')+`<div class="row"><button data-id="${esc(e.id)}"><span class="es${hideW==='es'?' hid':''}" lang="es">${esc(e.show)}</span><span class="m${hideW==='ko'?' hid':''}">${esc(e.ko)}</span></button>${star(e.id)}</div>`).join('')||'<p class="sub">찾는 단어가 없어요.</p>';
  $('more').hidden=l.length<=lim}
$('list').onclick=x=>{const b=x.target.closest('[data-id]');if(!b)return;const h=b.querySelector('.hid');if(h){h.classList.remove('hid');return}
  const e=byId.get(b.dataset.id);voice(e.d);$('dl').innerHTML=card(e)+'<button class="line" id="dx">닫기</button>';$('dx').onclick=()=>$('dlg').close();$('dlg').showModal();$('dx').focus()};
$('dlg').onclick=x=>{if(x.target===$('dlg'))$('dlg').close()};$('dlg').onclose=()=>draw();
$('q').oninput=()=>{lim=60;list()};$('more').onclick=()=>{lim+=60;list()};

/* ---------- 새 단어 붙여 넣기 ---------- */
$('addw').onclick=()=>{
  $('dl').innerHTML=`<h2 style="font-size:20px;line-height:28px;margin:6px 0 6px">새 단어 넣기</h2><p class="sub" style="margin:0">외국어공부 채팅방에서 받은 목록을 그대로 붙여 넣으세요. 한 줄에 단어 하나예요.</p><p class="sub" style="margin-top:6px">Day | 스페인어 | 뜻 | 예문 | 예문 해석</p><textarea id="np" rows="6" aria-label="단어 목록 붙여 넣기" placeholder="여기에 붙여 넣기" autocapitalize="off" spellcheck="false"></textarea><p class="sub" id="nm" role="status"></p><div id="nx"></div><button class="big" id="ng" style="margin-top:14px" disabled>넣기</button><button class="ghost" id="dx">닫기</button>`;
  let rows=[];const has=()=>new Set([...base,...(M.x||[])].map(r=>r[0]+'|'+norm(r[1])));
  const mine=()=>{const g=new Map();for(const r of M.x||[])g.set(r[5],[...(g.get(r[5])||[]),r]);
    $('nx').innerHTML=[...g].map(([k,l])=>`<div class="fl"><span>붙여 넣은 Day ${[...new Set(l.map(r=>r[0]))].join(', ')} 단어 ${l.length}개</span><button class="txt" data-rm="${k}">지우기</button></div>`).join('')};mine();
  $('nx').onclick=x=>{const b=x.target.closest('[data-rm]');if(!b)return;if(!b.dataset.sure){b.dataset.sure=1;b.textContent='정말 지우기';b.classList.add('err');return}const k=+b.dataset.rm;M.xd=[...(M.xd||[]),k];M.x=M.x.filter(r=>r[5]!==k);M.mx=0;rebuild();saveM();mine()};
  $('np').oninput=()=>{const r=parse($('np').value),h=has();rows=[];let dup=0;for(const x of r.rows){const k=x[0]+'|'+norm(x[1]);if(h.has(k))dup++;else{h.add(k);rows.push(x)}}
    const by={};rows.forEach(x=>by[x[0]]=(by[x[0]]||0)+1);const o=Object.entries(by).map(([d,n])=>`Day ${d} 단어 ${n}개`).join(', ');
    $('nm').textContent=!$('np').value.trim()?'':[o?o+'를 넣을 수 있어요.':dup?'':'넣을 수 있는 단어가 없어요. 형식을 확인해 주세요.',dup?`이미 있는 단어 ${dup}개는 빼고 넣어요.`:'',r.bad.length?`읽지 못한 줄이 ${r.bad.length}개 있어요: ${r.bad[0].slice(0,40)}`:''].filter(Boolean).join(' ');
    $('ng').disabled=!rows.length};
  $('ng').onclick=()=>{const k=Date.now(),n=rows.length;M.x=[...(M.x||[]),...rows.map(r=>[...r,k])];rebuild();saveM();$('np').value='';rows=[];$('ng').disabled=true;$('nm').textContent=`단어 ${n}개를 넣었어요.`;mine()};
  $('dx').onclick=()=>$('dlg').close();$('dlg').showModal();$('np').focus()};

/* ---------- 기록 ---------- */
function record(){const t=today(),a=[...Array(7)].map((_,i)=>t-6+i),mx=Math.max(1,...a.map(d=>M.days[d]||0));
  $('days').innerHTML=a.map(d=>{const n=M.days[d]||0;return`<div>${n?`<b>${n}</b>`:''}<i style="height:${n?Math.max(6,n/mx*76):2}px${n?'':';background:var(--line)'}"></i>${d===t?'오늘':'일월화수목금토'[new Date(d*DAY).getUTCDay()]}</div>`}).join('');
  $('dbs').innerHTML=[...DS].reverse().map(d=>{const l=of(d),n=l.filter(e=>P[e.id]?.[6]||P[e.id]?.[2]).length;return`<div class="lvb"><span>Day ${d}</span><div class="bar"><i style="width:${n/l.length*100}%"></i></div><span style="color:var(--sub);text-align:right">${n} / ${l.length}</span></div>`}).join('');
  press($('size'),[[5,'5개'],[10,'10개'],[20,'20개']],M.size,v=>{M.size=+v;saveM();record()})}
$('cp').onclick=async()=>{const s='ES1:'+JSON.stringify({p:P,m:M});try{await navigator.clipboard.writeText(s);$('cm').textContent='복사했어요.'}catch{$('pa').value=s;$('pa').select();$('cm').textContent='아래 칸의 글자를 길게 눌러 복사해 주세요.'}};
$('im').onclick=()=>{const v=$('pa').value.trim();if(!v)return;try{if(!v.startsWith('ES1:'))throw 0;const o=JSON.parse(v.slice(4));mergeP(o.p);mergeM(o.m);rebuild();saveP();saveM();$('pa').value='';draw();$('cm').textContent='기록을 합쳤어요.'}catch{$('cm').textContent='기록을 읽지 못했어요. 복사한 글자를 처음부터 끝까지 붙여 넣어 주세요.'}};
document.querySelector('nav').onclick=x=>{const b=x.target.closest('button');if(b){tab=b.dataset.t;scrollTo(0,0);draw()}};

window.claude?.hot?.snapshot?.(()=>({tab,cur}));
let raw='';
async function boot(){try{const r=await fetch('words.txt',{cache:'no-cache'});if(!r.ok)throw 0;raw=await r.text();base=parse(raw).rows;lset('w',base)}catch{base=lget('w')||[]}
  rebuild();ready=true;if(!E.length){$('steps').innerHTML='<p class="sub">단어를 불러오지 못했어요. 인터넷을 확인하고 앱을 다시 열어 주세요.</p>';$('tile').innerHTML=tile(1)}else draw();
  const h=window.claude?.hot;const back=d=>{if(d?.tab){tab=d.tab;draw()}if(d?.cur&&M.s[d.cur]?.q?.length)start(M.s[d.cur].k)};h?.ready?h.ready(back):back(h?.data);
  connect();if(WEB)web()}

/* ---------- 웹앱: 켤 때마다 최신으로 ---------- */
// 앱을 고쳐 올릴 때는 version.json의 v와 이 V를 같은 새 값으로 바꾼다. 단어(words.txt)만 바뀔 때는 안 바꿔도 된다
const V='0101-a',WEB=/\.github\.io$/.test(location.hostname)||/[?&]web/.test(location.search);
function web(){let last=0,want='';
  const idle=()=>$('play').hidden&&!$('dlg').open,go=()=>{if(want&&idle()&&!document.hidden){let t='';try{t=sessionStorage.getItem('es-v')}catch{}if(t===want)return;try{sessionStorage.setItem('es-v',want)}catch{}location.reload()}};
  const look=async()=>{if(document.hidden||Date.now()-last<5000)return;last=Date.now();
    try{const r=await fetch('version.json?t='+last,{cache:'no-store'});if(r.ok){const v=(await r.json()).v;if(v&&v!==V){want=v;go()}}}catch{}
    try{const r=await fetch('words.txt?t='+last,{cache:'no-store'});if(r.ok){const t=await r.text();if(t!==raw&&parse(t).rows.length){raw=t;base=parse(t).rows;lset('w',base);if(idle()){rebuild();draw()}else late=1}}}catch{}};
  let late=0;new MutationObserver(()=>{if(!idle())return;if(late){late=0;rebuild();draw()}go()}).observe($('play'),{attributes:true,attributeFilter:['hidden']});
  $('dlg').addEventListener('close',go);addEventListener('visibilitychange',look);addEventListener('focus',look);look();
  navigator.serviceWorker?.register('sw.js',{updateViaCache:'none'}).catch(()=>{});
  // 인터넷이 없을 때도 소리가 나게, 음성 파일을 뒤에서 하나씩 받아 둔다
  setTimeout(async()=>{try{await navigator.serviceWorker.ready;for(const d of [...DS].reverse())if(!await caches.match('voice-'+d+'.json'))await(await fetch('voice-'+d+'.json')).blob()}catch{}},6000)}
boot();
}
