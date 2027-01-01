// 단어 읽기, 채점, 문제 고르기. 화면과 상관없는 계산만 모아 둔 파일
const Core=(()=>{
const DAY=864e5,GAP=[1,1,2,4,8,16,32,64]; // 맞힌 횟수별로 며칠 뒤에 다시 나오는지
const shuf=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
const bare=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const norm=s=>s.normalize('NFC').toLowerCase().replace(/[¿?¡!.,;:"'’]/g,' ').replace(/\s*\/\s*/g,'/').replace(/\s+/g,' ').trim();

// "poder (o → ue)", "dar (yo doy)", "언어 (-a지만 남성)"처럼 괄호에 적힌 설명은 답이나 뜻이 아니라 메모로 따로 둔다
const NOTE=/\s*\(([^)]*→[^)]*|yo\s[^)]*)\)/i,KNOTE=/\s*\(([^)]*[a-záéíóúüñ][^)]*)\)/i;
// "simpático / a" → 여성형까지 다 적은 꼴로
function fem(m){return /o$/.test(m)?m.slice(0,-1)+'a':bare(m)+'a'}
function split(es0){
  const es=es0.replace(NOTE,'').trim();
  let p=es.split(/\s*\/\s*/).filter(Boolean);
  const art=es.match(/^(el|la|los|las)\s*\/\s*(el|la|los|las)\s+(.+)$/i);
  if(art)return{show:es,forms:[art[1]+' '+art[3],art[2]+' '+art[3]]};
  if(p.length===2&&/^-?a$/i.test(p[1]))p=[p[0],fem(p[0])];
  if(p.length>1)return{show:p.join(' / '),forms:p,pair:isPair(p[0],p[1])};
  const par=es.match(/^(.*?)\s*\(([^)]+)\)\s*$/); // "cerca (de)"
  if(par)return{show:es,forms:[par[1],par[1]+' '+par[2]]};
  return{show:es,forms:[es]}}
const isPair=(a,b)=>{const x=bare(a).toLowerCase(),y=bare(b).toLowerCase();return fem(x)===y};

function cat(es,ko){
  if(/^\d+$/.test(ko))return'num';if(/^(el|la|los|las)[\s/]/i.test(es)||/^[A-ZÁÉÍÓÚÑ]/.test(es))return'n';
  if(/^[a-zñáéíóúü]*[aeií]r(se)?( que)?$/i.test(es)&&/다$/.test(ko.replace(/\([^)]*\)/g,'').split(/[,/]/)[0].trim()))return'v';
  if(/\//.test(es)&&split(es).pair)return'a';
  if(/^(o|pero|porque|cómo|bien|mal)$/i.test(es))return'x';
  const c=ko.charCodeAt(ko.length-1)-0xAC00;return c>=0&&c%28===4?'a':'x'}

// 한 줄 = Day | 스페인어 | 뜻 | 예문 | 예문 해석
function parse(text){const out=[],bad=[];
  for(const raw of String(text).split(/\r?\n/)){const l=raw.trim().replace(/^\|/,'').replace(/\|$/,'').trim();
    if(!l||/^`/.test(l)||/^[\s|:-]+$/.test(l)||/^#/.test(l))continue;
    const f=l.split('|').map(x=>x.trim().normalize('NFC')),d=parseInt(f[0].replace(/^day\s*/i,''),10);
    if(/^day$/i.test(f[0]))continue;
    if(!(d>0)||!f[1]||!f[2]||!/[a-zñáéíóúü]/i.test(f[1])){if(l.includes('|'))bad.push(l);continue}
    out.push([d,f[1],f[2],f[3]||'',f[4]||''])}
  return{rows:out,bad}}
function entries(row){const [d,es,ko,ex,tr]=row,s=split(es),k=ko.split(/\s*\/\s*/);
  // "el niño / la niña | 남자아이 / 여자아이"처럼 뜻도 따로면 두 단어로 나눈다. 남성형·여성형 짝은 나누지 않는다
  if(s.forms.length===2&&k.length===2&&!s.pair&&es.includes('/')&&!/^(el|la)\s*\//i.test(es))
    return s.forms.map((f,i)=>{const has=find(f,ex,true);return make(d,f,k[i],has?ex:'',has?tr:'')});
  return[make(d,es,ko,ex,tr)]}
function make(d,es,ko0,ex,tr){const s=split(es),kn=ko0.match(KNOTE),note=[es.match(NOTE)?.[1],kn?.[1]].filter(Boolean).join(', '),ko=ko0.replace(KNOTE,'').trim();return{id:d+'|'+es,note,d,es,show:s.show,forms:s.forms,pair:!!s.pair,ko,ex,tr,c:cat(es.replace(NOTE,'').trim(),ko),segs:ko.split(/\s*[,/·]\s*/).map(x=>x.trim()).filter(Boolean)}}

// 예문에서 그 단어(활용한 모양 포함)를 찾는다. 못 찾으면 null
const IRR={ir:'voy vas va vamos vais van',ser:'soy eres es somos sois son',hacer:'hago'};
function find(es,ex,exact){if(!ex)return null;const toks=[...ex.matchAll(/[a-zñáéíóúü]+/gi)],low=t=>bare(t[0]).toLowerCase(),yo=es.match(/\(yo\s+([^)\s]+)\)/i)?.[1];
  if(yo){const t=toks.find(t=>low(t)===bare(yo).toLowerCase());if(t)return[t.index,t.index+t[0].length]}
  for(const f of split(es).forms){const w=bare(f.replace(/^(el|la|los|las)\s+/i,'')).toLowerCase(),sp=w.indexOf(' ');
    if(sp>0){const i=bare(ex).toLowerCase().indexOf(w);if(i>=0&&bare(ex).length===ex.length)return[i,i+w.length];
      const h=find(w.slice(0,sp),ex),rest=w.slice(sp);if(h&&bare(ex.slice(h[1])).toLowerCase().startsWith(rest))return[h[0],h[1]+rest.length];continue}
    const at=t=>[t.index,t.index+t[0].length],same=toks.find(t=>low(t)===w);if(same)return at(same);
    if(exact){const pl=toks.find(t=>[w+'s',w+'es'].includes(low(t)));if(pl)return at(pl);continue}
    const verb=/^[a-z]+[aei]r$/.test(w)&&w.length>3,st=verb?w.slice(0,-2):w.replace(/[oa]$/,'').replace(/z$/,'');
    // 활용할 때 바뀌는 어간까지 본다: e→ie, e→i, o→ue, u→ue
    const v=[st];if(verb){const m=st.match(/^(.*)([eou])([^aeiou]+)$/);if(m)v.push(...(m[2]==='e'?['ie','i']:['ue']).map(x=>m[1]+x+m[3]))}
    const hit=toks.find(t=>IRR[w]?.split(' ').includes(low(t)))||(st.length>1?toks.find(t=>v.some(x=>low(t).startsWith(x)&&low(t).length<=x.length+(verb?5:3))):null);
    if(hit)return at(hit)}
  return null}

/* 채점: 강세 부호까지 같아야 맞음 */
function dist(a,b){const m=[...Array(a.length+1)].map((_,i)=>[i]);for(let j=0;j<=b.length;j++)m[0][j]=j;
  for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++)m[i][j]=Math.min(m[i-1][j]+1,m[i][j-1]+1,m[i-1][j-1]+(a[i-1]===b[j-1]?0:1));return m}
function diff(a,b){const m=dist(a,b),A=[],B=[];let i=a.length,j=b.length;
  while(i||j){if(i&&j&&m[i][j]===m[i-1][j-1]+(a[i-1]===b[j-1]?0:1)){const s=a[i-1]===b[j-1];A.unshift([a[i-1],s]);B.unshift([b[j-1],s]);i--;j--}
    else if(i&&m[i][j]===m[i-1][j]+1){A.unshift([a[i-1],false]);i--}else{B.unshift([b[j-1],false]);j--}}
  return[A,B]}
const ART=/^(el|la|los|las)\s+/;
function judge(e,input,all){const v=norm(input),fs=e.forms.map(norm);
  const both=norm(e.show);if(fs.includes(v)||v===both||e.forms.length===2&&(v===fs.join('/')||v===fs.join(' ')||v===fs[1]+'/'+fs[0]))return{ok:true};
  // 뜻이 겹치는 다른 단어를 쓴 경우: 틀린 걸로 하지 않고 다시 쓰게 한다
  const o=(all||[]).find(x=>x.es!==e.es&&x.segs.some(s=>e.segs.includes(s))&&x.forms.map(norm).includes(v));
  if(o)return{ok:false,other:o};
  const near=e.forms.map(f=>[f,dist(v,norm(f))[v.length][norm(f).length]]).sort((x,y)=>x[1]-y[1])[0][0],n=norm(near);
  let why='';
  if(bare(v)===bare(n)){const enye=[...n].some((c,i)=>c==='ñ'&&v[i]==='n')||[...v].some((c,i)=>c==='ñ'&&n[i]==='n');why=enye?'ñ을 확인해 보세요':'강세 부호가 달라요'}
  else if(ART.test(n)&&!ART.test(v)&&n.replace(ART,'')===v)why='관사까지 써야 해요';
  else if(ART.test(n)&&ART.test(v)&&n.replace(ART,'')===v.replace(ART,''))why='관사가 달라요';
  return{ok:false,near,why,diff:diff(v,near)}}

/* 보기 */
const clash=(a,b)=>a.segs.some(x=>b.segs.includes(x))||a.forms.some(x=>b.forms.includes(x));
function options(e,type,all,max){const out=[],pool=all.filter(x=>x.d<=max||x.d===e.d);
  const take=l=>{for(const x of shuf(l)){if(out.length>=3)return;if(x.id!==e.id&&!clash(e,x)&&!out.some(y=>clash(x,y)))out.push(x)}};
  if(e.c==='num'){const n=+e.ko;take(pool.filter(x=>x.c==='num'&&(Math.abs(+x.ko-n)<=4||+x.ko%10===n%10&&Math.abs(+x.ko-n)<=20)))}
  take(pool.filter(x=>x.c===e.c&&Math.abs(x.d-e.d)<2));take(pool.filter(x=>x.c===e.c));take(pool.filter(x=>x.c!=='num'));take(pool);
  return shuf([e,...out]).map(x=>type==='m'?x.ko:x.show)}
const mix=list=>{const t=shuf([...Array(list.length)].map((_,i)=>'tsm'[i%3]));return list.map((e,i)=>[e.id,t[i]])};
return{DAY,GAP,shuf,bare,norm,split,parse,entries,find,judge,options,mix,cat,clash}})();
if(typeof module!=='undefined')module.exports=Core;
