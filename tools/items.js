// words.txt에서 읽어야 할 글을 뽑는다. 앱과 똑같은 core.js를 쓴다
const C=require('../core.js'),fs=require('fs');
console.log(JSON.stringify(C.parse(fs.readFileSync(__dirname+'/../words.txt','utf8')).rows.flatMap(C.entries).map(e=>({d:e.d,w:e.forms.join(', '),x:e.ex,ko:e.ko}))));
