// 단어를 올리기 전에 돌려 보는 검사: node tools/check.js
const C=require('../core.js'),fs=require('fs'),t=fs.readFileSync(__dirname+'/../words.txt','utf8'),r=C.parse(t),err=[],tip=[];
r.bad.forEach(l=>err.push('읽을 수 없는 줄: '+l));
const lines=t.split(/\r?\n/).slice(1).filter(l=>l.trim());if(!/^Day \| /.test(t))err.push('첫 줄(제목 줄)이 없어요');
lines.forEach(l=>{if(l.split('|').length!==5||l.split('|').some(x=>!x.trim()))err.push('다섯 칸이 아니거나 빈칸이 있는 줄: '+l)});
if(t!==t.normalize('NFC'))err.push('강세 글자가 두 글자로 나뉘어 저장됐어요 (NFC로 바꿔 주세요)');
const E=r.rows.flatMap(C.entries),seen=new Set();for(const e of E){if(seen.has(e.id))err.push('같은 Day에 같은 단어가 두 번: '+e.id);seen.add(e.id)}
for(const x of r.rows)if(C.entries(x).length>1)tip.push(`뜻이 서로 다른 짝은 두 줄로 나눠 주세요: ${x[1]} | ${x[2]}`);
for(const e of E)if(e.ex&&!C.find(e.es,e.ex))tip.push(`예문에 그 단어가 안 보여요: ${e.es} ← ${e.ex}`);
let p=0;for(const x of r.rows){if(x[0]<p)tip.push('Day 순서가 뒤섞였어요: '+x.join(' | '));p=x[0]}
const n={};E.forEach(e=>n[e.d]=(n[e.d]||0)+1);console.log('단어',E.length+'개',Object.entries(n).map(([d,c])=>`Day ${d}: ${c}`).join(', '));
tip.forEach(x=>console.log('확인: '+x));err.forEach(x=>console.log('오류: '+x));console.log(err.length?'고친 다음 다시 돌려 주세요':'올려도 돼요');process.exit(err.length?1:0);
