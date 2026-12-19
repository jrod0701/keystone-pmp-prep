// Sanity-checks the question bank. Run: node scripts/validate.mjs
import fs from 'node:fs'; import vm from 'node:vm'; import path from 'node:path';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const ctx = {window:{}}; vm.createContext(ctx);
for (const f of ['q-people','q-process','q-business','guides'])
  vm.runInContext(fs.readFileSync(`${root}/js/data/${f}.js`,'utf8'), ctx);
const QB = ctx.window.QB; let bad = 0; const ids = new Set();
const err = (id,m)=>{bad++; console.log('✗',id,m)};
for (const q of QB){
  if (ids.has(q.id)) err(q.id,'duplicate id'); ids.add(q.id);
  if (!['people','process','business'].includes(q.d)) err(q.id,'bad domain');
  if (!['predictive','agile','hybrid'].includes(q.ap)) err(q.id,'bad approach');
  if (!Array.isArray(q.o) || q.o.length<3) err(q.id,'options');
  if (!q.a?.length || q.a.some(i=>!Number.isInteger(i)||i<0||i>=q.o.length)) err(q.id,'answer index');
  if (new Set(q.o).size!==q.o.length) err(q.id,'duplicate options');
  if (!q.x || q.x.length<20) err(q.id,'explanation');
  if (/all of the above|none of the above/i.test(q.o.join('|'))) err(q.id,'all/none of the above');
}
const by = k=>QB.reduce((m,q)=>(m[q[k]]=(m[q[k]]||0)+1,m),{});
const pos = QB.filter(q=>q.a.length===1).reduce((m,q)=>(m[q.a[0]]=(m[q.a[0]]||0)+1,m),{});
console.log('total',QB.length,'| by domain',by('d'),'| approach',by('ap'),'| correct-position (pre-shuffle)',pos);
console.log('multi-response:',QB.filter(q=>q.a.length>1).length);
console.log(bad? `${bad} problem(s)`:'OK');
process.exit(bad?1:0);
