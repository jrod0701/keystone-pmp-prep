/* Keystone — PMP exam prep. Vanilla JS, no dependencies, no network calls.
   Progress is stored only in this browser (localStorage). */
(() => {
'use strict';
const QB = window.QB, G = window.GUIDES;
const BYID = Object.fromEntries(QB.map(q => [q.id, q]));
const DOM = {
  people:   {name:'People',               w:.33, cls:'people'},
  process:  {name:'Process',              w:.41, cls:'process'},
  business: {name:'Business Environment', w:.26, cls:'business'}
};
const APPROACH = {predictive:'Predictive', agile:'Agile', hybrid:'Hybrid'};
const LET = 'ABCDEFGH';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const main = $('#main');
const NEW_CHAT = 'https://claude.ai/new?q=';

/* ---------- storage ---------- */
const LS = 'keystone.v1';
const blank = () => ({seen:{}, history:[], resume:null, last:null});
let DB = (() => { try { return Object.assign(blank(), JSON.parse(localStorage.getItem(LS) || '{}')); } catch (e) { return blank(); } })();
const save = () => { try { localStorage.setItem(LS, JSON.stringify(DB)); } catch (e) {} };

/* ---------- helpers ---------- */
function rng(seed){ return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function shuffle(a, r = Math.random){ a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const fmt = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60;
  return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };
function toast(msg){ const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2200); }
const go = h => { if (location.hash === h) route(); else location.hash = h; };
const pct = (a, b) => b ? Math.round(a / b * 100) : 0;

function practiceSets(){
  const sets = [[], [], []];
  for (const d of Object.keys(DOM)) QB.filter(q => q.d === d).sort((a, b) => a.id.localeCompare(b.id)).forEach((q, i) => sets[i % 3].push(q.id));
  return sets.map((s, i) => shuffle(s, rng(1000 + i)));
}
function domainStats(){
  const o = {}; for (const d in DOM) o[d] = {c:0, w:0, seen:0, total:QB.filter(q => q.d === d).length};
  for (const [id, s] of Object.entries(DB.seen)) { const q = BYID[id]; if (!q) continue; o[q.d].c += s.c; o[q.d].w += s.w; o[q.d].seen++; }
  return o;
}
const missedIds = () => Object.entries(DB.seen).filter(([id, s]) => BYID[id] && !s.ok).map(([id]) => id);

/* ---------- exam draw (rotation) ---------- */
function drawExam(n){
  const doms = Object.keys(DOM), counts = {}; let tot = 0;
  doms.forEach(d => { counts[d] = Math.round(n * DOM[d].w); tot += counts[d]; });
  counts.process += n - tot;
  const now = Date.now(), ids = [];
  for (const d of doms) {
    const pool = QB.filter(q => q.d === d).map(q => {
      const s = DB.seen[q.id], r = Math.random();
      const score = !s ? r * .5 : .5 + (s.t / now) * .4 - (s.ok ? 0 : .15) + r * .05;
      return {id:q.id, score};
    }).sort((a, b) => a.score - b.score);
    ids.push(...pool.slice(0, Math.min(counts[d], pool.length)).map(p => p.id));
  }
  return shuffle(ids);
}

/* ---------- session ---------- */
let S = null, timerId = null;
function startSession({mode, title, ids, limit = 0, breaks = false}){
  const items = ids.map(id => ({id, order:shuffle(BYID[id].o.map((_, i) => i))}));
  S = {mode, title, items, answers:items.map(() => []), checked:items.map(() => false), flags:items.map(() => false), idx:0,
       limit, remaining:limit, last:Date.now(), breakAt:breaks && items.length >= 30 ? [Math.round(items.length / 3), Math.round(items.length * 2 / 3)] : [],
       breaksTaken:[], onBreak:null, breakLeft:600, done:false, started:Date.now(), spent:0};
  go('#/quiz');
}
function persistExam(){ if (S && S.mode === 'exam' && !S.done) { DB.resume = S; save(); } }
function tick(){
  if (!S || S.done) return;
  const now = Date.now(), dt = (now - S.last) / 1000; S.last = now;
  if (S.onBreak != null) {
    S.breakLeft -= dt; const b = $('#brk'); if (b) b.textContent = fmt(S.breakLeft);
    if (S.breakLeft <= 0) endBreak();
    return;
  }
  S.spent += dt;
  if (S.limit) {
    S.remaining -= dt; const t = $('#timer');
    if (t) { t.textContent = fmt(S.remaining); t.classList.toggle('low', S.remaining < 300); }
    if (S.remaining <= 0) { finish(true); return; }
  }
  if (Math.round(S.spent) % 5 === 0) persistExam();
}
function endBreak(){ S.onBreak = null; S.last = Date.now(); persistExam(); renderQuiz(true); }

/* ---------- router ---------- */
const routes = {home:viewHome, practice:viewPractice, exam:viewExam, guides:viewGuides, ask:viewAsk, resources:viewResources, about:viewAbout, quiz:viewQuiz, results:viewResults};
function route(){
  clearInterval(timerId); timerId = null;
  if (S && !S.done && S.mode === 'exam' && !location.hash.startsWith('#/quiz')) persistExam();
  const parts = location.hash.replace(/^#\/?/, '').split('/');
  const name = routes[parts[0]] ? parts[0] : 'home';
  $('#links').classList.remove('open'); $('#menuBtn').setAttribute('aria-expanded', 'false');
  $$('#links a').forEach(a => a.classList.toggle('on', a.dataset.r === name));
  document.body.classList.toggle('in-quiz', name === 'quiz');
  main.innerHTML = '<div class="page" id="view"></div>';
  window.scrollTo(0, 0);
  routes[name](parts.slice(1), $('#view'));
  observe();
  document.title = 'Keystone — PMP Exam Prep';
}
window.addEventListener('hashchange', route);
function observe(){
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); countUp(e.target); } }), {threshold:.12, rootMargin:'0px 0px -40px 0px'});
  $$('.reveal').forEach(n => io.observe(n));
  $$('.bar i[data-w]').forEach(i => requestAnimationFrame(() => setTimeout(() => i.style.width = i.dataset.w + '%', 120)));
}
function countUp(root){
  $$('[data-count]', root).concat(root.dataset && root.dataset.count ? [root] : []).forEach(n => {
    const to = +n.dataset.count, t0 = performance.now(), d = 1100;
    if (matchMedia('(prefers-reduced-motion:reduce)').matches) { n.textContent = to; return; }
    const step = t => { const p = Math.min(1, (t - t0) / d); n.textContent = Math.round(to * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  });
}

/* ---------- Home ---------- */
function viewHome(_, v){
  const st = domainStats(), seen = Object.keys(DB.seen).length, hist = DB.history;
  const avg = hist.length ? Math.round(hist.reduce((a, h) => a + h.pct, 0) / hist.length) : null;
  v.innerHTML = `
  <section class="hero">
    <div class="orb o1"></div><div class="orb o2"></div><div class="orb o3"></div>
    <div class="wrap">
    <p class="eyebrow reveal">Aligned to the 2026 PMP Examination Content Outline</p>
    <h1 class="display reveal" style="--d:.08s">Practice like<br><span class="grad">it counts.</span></h1>
    <p class="lead reveal" style="--d:.16s">Scenario-based practice sets, a timed mock exam that rotates its questions, and study guides for every one of the 26 tasks.</p>
    <div class="cta reveal" style="--d:.24s">
      <a class="btn" href="#/practice">Start practicing</a>
      <a class="btn ghost" href="#/exam">Take a timed exam</a>
    </div>
    </div>
  </section>

  <section class="section"><div class="wrap">
    <div class="stats reveal">
      <div><b data-count="${QB.length}">0</b><span>original questions</span></div>
      <div><b data-count="26">0</b><span>outline tasks covered</span></div>
      <div><b data-count="3">0</b><span>practice sets</span></div>
      <div><b data-count="${QB.filter(q => q.a.length > 1).length}">0</b><span>multiple-response</span></div>
    </div>
  </div></section>

  <section class="section alt"><div class="wrap">
    <div class="head"><p class="eyebrow reveal">Everything in one place</p><h2 class="title reveal" style="--d:.06s">Built around how the exam<br>actually thinks.</h2></div>
    <div class="grid bento">
      <a class="card link c4 reveal" href="#/practice"><div class="ico i-blue">✎</div><h3>Practice sets with instant feedback</h3><p>Three balanced sets, plus domain drills and a smart review of what you missed. Every answer comes with a rationale in the PMI mindset.</p></a>
      <a class="card link c2 reveal" style="--d:.06s" href="#/exam"><div class="ico i-violet">◷</div><h3>Timed exam</h3><p>Questions rotate so you rarely see the same draw twice. Two breaks included.</p></a>
      <a class="card link c2 reveal" href="#/guides/people"><div class="ico i-teal">▤</div><h3>Study guides</h3><p>All 26 tasks, explained plainly with exam tips.</p></a>
      <a class="card link c2 reveal" style="--d:.06s" href="#/guides/formulas"><div class="ico i-amber">∑</div><h3>Formulas</h3><p>EVM, PERT, EMV and the rest on one page.</p></a>
      <a class="card link c2 reveal" style="--d:.12s" href="#/ask"><div class="ico i-green">✦</div><h3>Ask Claude</h3><p>One tap sends any question, with context, to Claude for a deeper explanation.</p></a>
    </div>
  </div></section>

  <section class="section"><div class="wrap narrow">
    <div class="head" style="margin-bottom:32px"><p class="eyebrow reveal">The blueprint</p><h2 class="title reveal" style="--d:.06s">Weighted like the real thing.</h2>
      <p class="lead reveal" style="--d:.12s">The 2026 outline shifts weight toward business environment. So does this question bank.</p></div>
    <div class="reveal"><div class="weights" role="img" aria-label="People 33 percent, Process 41 percent, Business Environment 26 percent">
      <div class="w-people" style="flex:33">People 33%</div><div class="w-process" style="flex:41">Process 41%</div><div class="w-business" style="flex:26">Business 26%</div></div></div>
    <p class="small reveal" style="text-align:center;margin-top:16px">About 40% predictive and 60% agile or hybrid, as PMI describes the exam.</p>
  </div></section>

  ${hist.length || seen ? `
  <section class="section alt"><div class="wrap narrow">
    <div class="head" style="margin-bottom:28px"><h2 class="title reveal">Your progress</h2></div>
    <div class="card reveal">
      <div class="stats" style="margin-bottom:22px">
        <div><b>${hist.length}</b><span>sessions</span></div><div><b>${avg == null ? '–' : avg + '%'}</b><span>average score</span></div>
        <div><b>${seen}/${QB.length}</b><span>questions seen</span></div><div><b>${missedIds().length}</b><span>to review</span></div></div>
      ${Object.entries(DOM).map(([d, m]) => { const s = st[d], tot = s.c + s.w; return `<div class="dom ${m.cls}"><span>${m.name}</span><div class="bar"><i data-w="${pct(s.c, tot)}"></i></div><span>${tot ? pct(s.c, tot) + '%' : '–'}</span></div>`; }).join('')}
    </div>
  </div></section>` : ''}

  <section class="section"><div class="wrap narrow">
    <div class="callout reveal"><b>Honest limits</b>The real exam’s questions are confidential, so these are original questions written to match the outline and style. Treat scores as a study signal, not a prediction. <a href="#/about">How this was built and where it falls short →</a></div>
  </div></section>`;
}

/* ---------- Practice ---------- */
function viewPractice(_, v){
  const sets = practiceSets(), st = domainStats(), missed = missedIds();
  const setDone = i => { const ids = sets[i], done = ids.filter(id => DB.seen[id]).length; return {done, total:ids.length}; };
  v.innerHTML = `
  <section class="wrap" style="padding-top:64px;padding-bottom:24px;text-align:center">
    <p class="eyebrow reveal">Practice</p><h1 class="title reveal" style="--d:.06s">Learn as you go.</h1>
    <p class="lead reveal" style="--d:.12s;max-width:620px;margin:14px auto 0">Check each answer right away and read why. Questions and options are reshuffled every time.</p>
  </section>
  <section class="section"><div class="wrap">
    <h3 class="sub reveal" style="margin-bottom:18px">Practice sets</h3>
    <div class="grid bento">
      ${sets.map((ids, i) => { const s = setDone(i); return `
      <div class="card c2 setcard reveal" style="--d:${i * .07}s">
        <span class="tag">${ids.length} questions</span><h3 style="margin-top:10px">Set ${i + 1}</h3>
        <span class="meta">Mixed domains, weighted like the exam</span>
        <div class="bar"><i data-w="${pct(s.done, s.total)}"></i></div><span class="meta">${s.done} of ${s.total} seen</span>
        <button class="btn sm" style="margin-top:14px;align-self:flex-start" data-start-set="${i}">${s.done ? 'Practice again' : 'Start set'}</button>
      </div>`; }).join('')}
    </div>
  </div></section>
  <section class="section alt"><div class="wrap">
    <h3 class="sub reveal" style="margin-bottom:18px">Domain drills</h3>
    <div class="grid bento">
      ${Object.entries(DOM).map(([d, m], i) => { const s = st[d], tot = s.c + s.w; return `
      <div class="card c2 setcard reveal" style="--d:${i * .07}s">
        <span class="tag ${m.cls}">${m.name}</span><h3 style="margin-top:10px">${Math.round(m.w * 100)}% of the exam</h3>
        <span class="meta">${tot ? 'Your accuracy: ' + pct(s.c, tot) + '%' : s.total + ' questions in the bank'}</span>
        <div style="display:flex;gap:8px;margin-top:14px;flex-wrap:wrap"><button class="btn sm soft" data-drill="${d}" data-n="10">10 questions</button><button class="btn sm soft" data-drill="${d}" data-n="20">20</button></div>
      </div>`; }).join('')}
    </div>
  </div></section>
  <section class="section"><div class="wrap narrow">
    <div class="card reveal" style="display:flex;gap:20px;align-items:center;flex-wrap:wrap">
      <div style="flex:1;min-width:220px"><h3>Review what you missed</h3><p>${missed.length ? missed.length + ' question' + (missed.length > 1 ? 's' : '') + ' you last answered incorrectly.' : 'Nothing to review yet. Missed questions appear here.'}</p></div>
      <button class="btn" data-review ${missed.length ? '' : 'disabled'}>Review missed</button>
    </div>
    ${DB.history.length ? `<h3 class="sub reveal" style="margin:48px 0 6px">Recent sessions</h3><div class="reveal">${DB.history.slice(0, 8).map(h => `
      <div class="row"><div class="grow"><b>${esc(h.title)}</b><div class="small">${new Date(h.date).toLocaleDateString(undefined, {month:'short', day:'numeric', year:'numeric'})} · ${h.total} questions · ${fmt(h.time)}</div></div><b style="font-size:22px">${h.pct}%</b></div>`).join('')}</div>` : ''}
  </div></section>`;
  v.onclick = e => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.dataset.startSet != null) startSession({mode:'practice', title:'Practice Set ' + (+t.dataset.startSet + 1), ids:sets[+t.dataset.startSet]});
    else if (t.dataset.drill) startSession({mode:'practice', title:DOM[t.dataset.drill].name + ' drill', ids:shuffle(QB.filter(q => q.d === t.dataset.drill).map(q => q.id)).slice(0, +t.dataset.n)});
    else if (t.hasAttribute('data-review')) startSession({mode:'practice', title:'Review missed', ids:shuffle(missed)});
  };
}

/* ---------- Timed exam ---------- */
let examLen = 60;
function viewExam(_, v){
  const unseen = QB.filter(q => !DB.seen[q.id]).length, r = DB.resume;
  const opts = [{n:30, m:40, l:'Quick'}, {n:60, m:80, l:'Standard'}, {n:90, m:120, l:'Extended'}];
  v.innerHTML = `
  <section class="wrap" style="padding-top:64px;padding-bottom:24px;text-align:center">
    <p class="eyebrow reveal">Timed exam</p><h1 class="title reveal" style="--d:.06s">Simulate the pressure.</h1>
    <p class="lead reveal" style="--d:.12s;max-width:640px;margin:14px auto 0">No feedback until you finish. Questions are drawn fresh each time, preferring ones you haven’t seen yet.</p>
  </section>
  <section class="section"><div class="wrap narrow">
    ${r && !r.done ? `<div class="card reveal" style="margin-bottom:22px;display:flex;gap:18px;align-items:center;flex-wrap:wrap"><div style="flex:1;min-width:200px"><h3>Exam in progress</h3><p>${esc(r.title)} · question ${r.idx + 1} of ${r.items.length} · ${fmt(r.remaining)} left</p></div><button class="btn" id="resume">Resume</button><button class="btn soft" id="discard">Discard</button></div>` : ''}
    <div class="card reveal">
      <div style="text-align:center"><div class="seg" id="lenSeg">${opts.map(o => `<button data-n="${o.n}" class="${o.n === examLen ? 'on' : ''}">${o.l} · ${o.n}</button>`).join('')}</div></div>
      <div class="stats" style="margin:34px 0 8px;grid-template-columns:repeat(3,1fr)" id="examStats"></div>
      <div style="text-align:center;margin-top:26px"><button class="btn" id="startExam">Begin exam</button></div>
    </div>
    <div class="grid reveal" style="margin-top:22px;grid-template-columns:repeat(auto-fit,minmax(230px,1fr))">
      <div class="card"><h3>Same pace as the real exam</h3><p>The real exam gives 240 minutes for 180 questions, about 80 seconds each. The timer here uses the same pace.</p></div>
      <div class="card"><h3>Two breaks</h3><p>Like the real exam, you’ll be offered two 10-minute breaks. The clock pauses during them.</p></div>
      <div class="card"><h3>${unseen} unseen</h3><p>The draw favors questions you haven’t seen, then ones you missed longest ago.</p></div>
    </div>
    <p class="small reveal" style="margin-top:22px;text-align:center">This bank has ${QB.length} questions, so a full 180-question exam would repeat items. The Extended option (90) is the most this bank supports without heavy repetition. Leaving the page pauses the clock here, which the real exam does not.</p>
  </div></section>`;
  const paint = () => { const o = opts.find(x => x.n === examLen);
    $('#examStats').innerHTML = `<div><b>${o.n}</b><span>questions</span></div><div><b>${o.m}</b><span>minutes</span></div><div><b>2</b><span>breaks</span></div>`; };
  paint();
  $('#lenSeg').onclick = e => { const b = e.target.closest('button'); if (!b) return; examLen = +b.dataset.n; $$('#lenSeg button').forEach(x => x.classList.toggle('on', x === b)); paint(); };
  $('#startExam').onclick = () => { const o = opts.find(x => x.n === examLen);
    startSession({mode:'exam', title:o.l + ' exam · ' + o.n + ' questions', ids:drawExam(o.n), limit:o.m * 60, breaks:true}); };
  if ($('#resume')) { $('#resume').onclick = () => { S = DB.resume; S.last = Date.now(); go('#/quiz'); }; $('#discard').onclick = () => { DB.resume = null; save(); route(); }; }
}

/* ---------- Quiz ---------- */
function viewQuiz(_, v){
  if (!S || S.done) { go('#/practice'); return; }
  S.last = Date.now();
  v.innerHTML = '<div class="quiz" id="quiz"></div><div class="qfoot" id="qfoot"></div>';
  renderQuiz(true);
  timerId = setInterval(tick, 1000);
}
const isExam = () => S.mode === 'exam';
function promptFor(q, it, sel){
  const fmtOpts = it.order.map((oi, p) => LET[p] + '. ' + q.o[oi]).join('\n');
  const letters = arr => arr.length ? arr.map(oi => LET[it.order.indexOf(oi)]).sort().join(', ') : 'I did not answer';
  return `I'm studying for the 2026 PMP exam (domains: People 33%, Process 41%, Business Environment 26%). Please help me with this practice question from a study app.

Question: ${q.q}

Options:
${fmtOpts}

My answer: ${letters(sel)}
The app's answer key: ${letters(q.a)}
The app's explanation: ${q.x}

Please (1) explain the reasoning using the PMI mindset, (2) tell me honestly if you think the answer key is debatable or wrong, (3) say which part of the exam outline I should review, and (4) give me one similar practice question to try.`;
}
const PROMPTS = {};
function askButtons(key, text){
  PROMPTS[key] = text;
  return `<button class="btn sm soft" data-copy="${key}">Copy prompt</button><a class="btn sm ghost" target="_blank" rel="noopener" href="${NEW_CHAT + encodeURIComponent(text)}">Ask Claude ↗</a>`;
}
function optsHtml(q, it, sel, reveal){
  const multi = q.a.length > 1;
  return it.order.map((oi, pos) => {
    const isSel = sel.includes(oi), isCor = q.a.includes(oi);
    let cls = 'opt' + (multi ? ' multi' : ''), mark = LET[pos];
    if (reveal) { cls += ' locked'; if (isCor) { cls += ' ok' + (isSel ? '' : ' missed'); mark = '✓'; } else if (isSel) { cls += ' no'; mark = '✕'; } }
    else if (isSel) cls += ' sel';
    return `<button class="${cls}" role="${multi ? 'checkbox' : 'radio'}" aria-checked="${isSel}" data-o="${oi}"><span class="k">${mark}</span><span>${esc(q.o[oi])}</span></button>`;
  }).join('');
}
function renderQuiz(anim, dir){
  const box = $('#quiz'), foot = $('#qfoot'); if (!box) return;
  const n = S.items.length;
  if (S.onBreak != null) {
    box.innerHTML = `<div class="break"><p class="eyebrow">Break ${S.onBreak + 1} of 2</p><div class="t" id="brk">${fmt(S.breakLeft)}</div><p class="lead" style="margin:10px 0 28px">Step away. The exam clock is paused.</p><button class="btn" id="resumeBrk">Resume exam</button></div>`;
    foot.innerHTML = ''; $('#resumeBrk').onclick = endBreak; return;
  }
  const i = S.idx, it = S.items[i], q = BYID[it.id], sel = S.answers[i], exam = isExam(), checked = S.checked[i];
  const multi = q.a.length > 1, last = i === n - 1;
  const ok = checked && sel.length === q.a.length && q.a.every(a => sel.includes(a));
  box.innerHTML = `
  <div class="qbar"><div class="title">${esc(S.title)}</div>
    <div class="prog bar"><i style="width:${pct(i + 1, n)}%"></i></div>
    ${S.limit ? `<div class="timer ${S.remaining < 300 ? 'low' : ''}" id="timer" aria-label="Time remaining">${fmt(S.remaining)}</div>` : ''}
    <button class="btn sm soft" id="exit">${exam ? 'Pause' : 'Exit'}</button></div>
  <div class="qcard ${dir === 'back' ? 'back' : ''}" ${anim ? '' : 'style="animation:none"'}>
    <div class="qmeta"><span>Question ${i + 1} of ${n}</span>
      ${exam ? '' : `<span class="tag ${DOM[q.d].cls}">${DOM[q.d].name}</span><span class="tag">${APPROACH[q.ap]}</span>`}
      ${S.flags[i] ? '<span class="tag" style="color:var(--amber)">⚑ Flagged</span>' : ''}</div>
    <h2 class="qtext">${esc(q.q)}</h2>
    <p class="qhint">${multi ? `Select ${q.a.length}. Full credit requires the exact set.` : 'Select one answer.'}</p>
    <div class="opts" id="opts">${optsHtml(q, it, sel, !exam && checked)}</div>
    ${!exam && checked ? `<div class="fb ${ok ? 'good' : 'bad'}"><h4>${ok ? '✓ Correct' : '✕ Not quite'}</h4><p>${esc(q.x)}</p>
      <div class="actions">${askButtons('q' + i, promptFor(q, it, sel))}</div></div>` : ''}
  </div>`;
  foot.innerHTML = `<div class="wrap"><div class="l">
      <button class="btn sm soft" id="prev" ${i === 0 ? 'disabled' : ''}>‹ Back</button>
      ${exam ? `<button class="btn sm soft flag ${S.flags[i] ? 'on' : ''}" id="flag">⚑ Flag <span class="kbd">F</span></button><button class="btn sm soft" id="navb">Overview</button>` : ''}
    </div><div class="r">
      ${!exam && !checked ? `<button class="btn" id="check" ${sel.length ? '' : 'disabled'}>Check answer</button>` : ''}
      ${exam || checked ? (last ? '<button class="btn" id="finish">Finish</button>' : `<button class="btn" id="next">Next ›</button>`) : ''}
    </div></div>`;
  $('#exit').onclick = () => exam ? (persistExam(), go('#/exam')) : confirmDlg('Leave this session?', 'Your answers so far are saved to your progress.', 'Leave', () => finish(false, true));
  $('#opts').onclick = e => { const b = e.target.closest('.opt'); if (b) choose(+b.dataset.o); };
  $('#prev').onclick = () => nav(i - 1);
  if ($('#next')) $('#next').onclick = () => nav(i + 1);
  if ($('#finish')) $('#finish').onclick = () => requestFinish();
  if ($('#check')) $('#check').onclick = check;
  if ($('#flag')) $('#flag').onclick = () => { S.flags[i] = !S.flags[i]; persistExam(); renderQuiz(false); };
  if ($('#navb')) $('#navb').onclick = openNav;
}
function choose(oi){
  const i = S.idx, q = BYID[S.items[i].id]; if (!isExam() && S.checked[i]) return;
  let a = S.answers[i];
  if (q.a.length > 1) { a = a.includes(oi) ? a.filter(x => x !== oi) : (a.length < q.a.length ? [...a, oi] : [...a.slice(1), oi]); } else a = [oi];
  S.answers[i] = a; persistExam(); renderQuiz(false);
}
function record(id, ok){
  const s = DB.seen[id] || {c:0, w:0, t:0, ok:true}; if (ok) s.c++; else s.w++; s.ok = ok; s.t = Date.now(); DB.seen[id] = s;
}
const correct = (i) => { const q = BYID[S.items[i].id], a = S.answers[i]; return a.length === q.a.length && q.a.every(x => a.includes(x)); };
function check(){
  const i = S.idx; if (!S.answers[i].length) return;
  S.checked[i] = true; record(S.items[i].id, correct(i)); save(); renderQuiz(false);
  const fb = $('.fb'); if (fb) fb.scrollIntoView({behavior:'smooth', block:'nearest'});
}
function nav(j){
  if (j < 0 || j >= S.items.length) return;
  const dir = j < S.idx ? 'back' : 'fwd';
  if (isExam() && j > S.idx) { const k = S.breakAt.findIndex((b, x) => b === j && !S.breaksTaken.includes(x)); if (k >= 0) { S.breaksTaken.push(k); S.onBreak = k; S.breakLeft = 600; S.idx = j; persistExam(); renderQuiz(true); window.scrollTo(0, 0); return; } }
  S.idx = j; persistExam(); renderQuiz(true, dir); window.scrollTo(0, 0);
}
function openNav(){
  const un = S.answers.filter(a => !a.length).length, fl = S.flags.filter(Boolean).length;
  const d = document.createElement('div'); d.className = 'drawer';
  d.innerHTML = `<div class="sheet"><h3 class="sub">Overview</h3><p class="small">${un} unanswered · ${fl} flagged</p>
    <div class="navgrid">${S.items.map((_, i) => `<button data-i="${i}" class="${S.answers[i].length ? 'done' : ''} ${i === S.idx ? 'cur' : ''} ${S.flags[i] ? 'fl' : ''}">${i + 1}</button>`).join('')}</div>
    <div class="legend"><span>Blue: answered</span><span>● Amber: flagged</span></div>
    <div style="display:flex;gap:10px;margin-top:22px;justify-content:flex-end"><button class="btn soft" id="cl">Close</button><button class="btn" id="fin">Finish exam</button></div></div>`;
  document.body.appendChild(d);
  const close = () => d.remove(); d.onclick = e => { if (e.target === d) close(); };
  $('#cl', d).onclick = close; $('#fin', d).onclick = () => { close(); requestFinish(); };
  $('.navgrid', d).onclick = e => { const b = e.target.closest('button'); if (b) { close(); S.idx = +b.dataset.i; renderQuiz(true); } };
}
function confirmDlg(title, body, ok, fn){
  const d = document.createElement('div'); d.className = 'drawer modal';
  d.innerHTML = `<div class="sheet"><h3 class="sub">${esc(title)}</h3><p class="muted" style="margin:10px 0 24px">${esc(body)}</p>
    <div style="display:flex;gap:10px;justify-content:center"><button class="btn soft" id="no">Cancel</button><button class="btn" id="yes">${esc(ok)}</button></div></div>`;
  document.body.appendChild(d); d.onclick = e => { if (e.target === d) d.remove(); };
  $('#no', d).onclick = () => d.remove(); $('#yes', d).onclick = () => { d.remove(); fn(); };
}
function requestFinish(){
  const un = S.answers.filter(a => !a.length).length, fl = S.flags.filter(Boolean).length;
  if (!un && !fl && !isExam()) return finish(false);
  confirmDlg(isExam() ? 'Submit exam?' : 'Finish session?', `${un} unanswered${fl ? ', ' + fl + ' flagged' : ''}. You can’t change answers after submitting.`, 'Submit', () => finish(false));
}
function finish(auto, early){
  if (!S || S.done) return;
  const n = S.items.length, byD = {}, byA = {};
  for (const d in DOM) byD[d] = {c:0, t:0};
  for (const a in APPROACH) byA[a] = {c:0, t:0};
  let right = 0, answered = 0;
  S.items.forEach((it, i) => {
    const q = BYID[it.id], ok = correct(i), ans = S.answers[i].length > 0;
    if (ans) answered++;
    if (isExam() || (!S.checked[i] && ans)) record(it.id, ok);
    if (early && !ans) return;
    if (ok) right++;
    byD[q.d].t++; byA[q.ap].t++; if (ok) { byD[q.d].c++; byA[q.ap].c++; }
  });
  if (early && answered === 0) { S.done = true; DB.resume = null; save(); S = null; return go('#/practice'); }
  const denom = early ? answered : n;
  S.done = true; S.result = {right, n:denom, answered, pct:pct(right, denom), byD, byA, auto:!!auto, early:!!early};
  DB.history.unshift({title:S.title, date:Date.now(), total:denom, pct:S.result.pct, time:S.spent, mode:S.mode});
  DB.history = DB.history.slice(0, 30);
  if (isExam()) DB.resume = null;
  DB.last = S; save(); go('#/results');
}

/* ---------- Results ---------- */
function viewResults(_, v){
  if (!S || !S.done) { if (DB.last && DB.last.done) S = DB.last; else return go('#/practice'); }
  const r = S.result, C = 2 * Math.PI * 100;
  const band = r.pct >= 80 ? ['Strong performance', 'You’re answering the way the exam rewards. Keep sharpening weak spots.']
    : r.pct >= 70 ? ['Getting there', 'Solid foundation. Review the misses and the explanations, then try another set.']
    : ['Keep going', 'This is what practice is for. Work through the explanations and the matching study guide.'];
  v.innerHTML = `<section class="wrap narrow" style="padding-top:56px;text-align:center">
    <p class="eyebrow reveal">${esc(S.title)}${r.auto ? ' · time expired' : ''}</p>
    <div class="ringwrap reveal" style="margin:26px auto"><svg class="ring" width="240" height="240" viewBox="0 0 240 240"><defs><linearGradient id="rg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0a84ff"/><stop offset="1" stop-color="#bf5af2"/></linearGradient></defs>
      <circle class="bg" cx="120" cy="120" r="100"/><circle class="fg" id="fg" cx="120" cy="120" r="100" style="--c:${C}"/></svg>
      <div class="num"><b>${r.pct}%</b><span>${r.right} of ${r.n}</span></div></div>
    <h1 class="title reveal">${band[0]}</h1><p class="lead reveal" style="margin:10px auto 0;max-width:560px">${band[1]}</p>
    <p class="small reveal" style="margin-top:14px">PMI doesn’t publish a passing score. These bands are rough study guideposts, not PMI thresholds.${r.early ? ' This session ended early, so only answered questions count.' : ''}</p>
    <div class="cta reveal"><button class="btn" id="retry" ${r.right < r.n ? '' : 'disabled'}>Retry missed</button><a class="btn ghost" href="#/practice">Back to practice</a></div>
  </section>
  <section class="section"><div class="wrap narrow">
    <div class="card reveal"><h3 style="margin-bottom:10px">By domain</h3>
      ${Object.entries(DOM).map(([d, m]) => { const x = r.byD[d]; return `<div class="dom ${m.cls}"><span>${m.name}</span><div class="bar"><i data-w="${pct(x.c, x.t)}"></i></div><span>${x.t ? pct(x.c, x.t) + '%' : '–'}</span></div>`; }).join('')}
      <h3 style="margin:26px 0 10px">By approach</h3>
      ${Object.entries(APPROACH).map(([a, name]) => { const x = r.byA[a]; return `<div class="dom"><span>${name}</span><div class="bar"><i data-w="${pct(x.c, x.t)}"></i></div><span>${x.t ? pct(x.c, x.t) + '%' : '–'}</span></div>`; }).join('')}
      <p class="small" style="margin-top:14px">Time used: ${fmt(S.spent)} · ${r.answered} answered</p></div>
    <div style="display:flex;justify-content:space-between;align-items:center;margin:48px 0 8px;flex-wrap:wrap;gap:12px"><h3 class="sub">Review</h3>
      <div class="seg" id="flt"><button class="on" data-f="all">All</button><button data-f="missed">Missed</button><button data-f="flag">Flagged</button></div></div>
    <div id="rvlist"></div>
  </div></section>`;
  requestAnimationFrame(() => setTimeout(() => $('#fg').style.strokeDashoffset = C * (1 - r.pct / 100), 150));
  const paint = f => {
    $('#rvlist').innerHTML = S.items.map((it, i) => {
      const q = BYID[it.id], ok = correct(i), sel = S.answers[i];
      if (f === 'missed' && ok) return ''; if (f === 'flag' && !S.flags[i]) return '';
      return `<div class="rv"><div class="qmeta"><span>Q${i + 1}</span><span class="tag ${DOM[q.d].cls}">${DOM[q.d].name}</span><span class="tag">${esc(q.t)}</span><span class="tag" style="color:${ok ? 'var(--green)' : 'var(--red)'}">${ok ? 'Correct' : sel.length ? 'Incorrect' : 'Unanswered'}</span>${S.flags[i] ? '<span class="tag" style="color:var(--amber)">⚑</span>' : ''}</div>
        <h4 style="font-size:19px;line-height:1.3;letter-spacing:-.02em">${esc(q.q)}</h4><div class="opts">${optsHtml(q, it, sel, true)}</div>
        <p class="muted" style="font-size:16px">${esc(q.x)}</p><div class="actions" style="display:flex;gap:10px;flex-wrap:wrap;margin-top:12px">${askButtons('r' + i, promptFor(q, it, sel))}</div></div>`;
    }).join('') || '<div class="empty">Nothing here.</div>';
  };
  paint('all');
  $('#flt').onclick = e => { const b = e.target.closest('button'); if (!b) return; $$('#flt button').forEach(x => x.classList.toggle('on', x === b)); paint(b.dataset.f); };
  $('#retry').onclick = () => { const ids = S.items.filter((_, i) => !correct(i)).map(x => x.id); startSession({mode:'practice', title:'Retry missed', ids:shuffle(ids)}); };
}

/* ---------- Study guides ---------- */
function viewGuides(p, v){
  const tabs = [['people', 'People'], ['process', 'Process'], ['business', 'Business Environment'], ['formulas', 'Formulas'], ['mindset', 'Exam mindset'], ['glossary', 'Glossary']];
  const cur = tabs.some(t => t[0] === p[0]) ? p[0] : 'people';
  let body = '';
  const dom = G.domains.find(d => d.key === cur);
  if (dom) {
    body = `<div class="head" style="margin-bottom:28px"><span class="tag ${dom.key}">${dom.weight}% of the exam</span><h2 class="title" style="margin-top:14px">${dom.name}</h2><p class="lead">${esc(dom.tagline)}</p></div>` +
      dom.tasks.map(t => `<details class="acc reveal"><summary><span class="n">${t.n}</span>${esc(t.name)}</summary><div class="body"><p>${esc(t.summary)}</p><ul>${t.points.map(x => `<li>${esc(x)}</li>`).join('')}</ul><div class="exam-tip"><span>🎯</span><span><b>On the exam:</b> ${esc(t.exam)}</span></div></div></details>`).join('') +
      `<div style="margin-top:28px;text-align:center"><button class="btn" id="drillBtn">Drill ${dom.name} questions</button></div>`;
  } else if (cur === 'formulas') {
    body = `<div class="head" style="margin-bottom:28px"><h2 class="title">Formulas</h2><p class="lead">Know these cold. Most are tested through short calculations.</p></div>` +
      G.formulas.map(g => `<div class="card reveal" style="margin-bottom:16px"><h3 style="margin-bottom:6px">${esc(g.group)}</h3>${g.items.map(i => `<div class="formula"><span><b>${esc(i.n)}</b></span><code>${esc(i.f)}</code>${i.note ? `<small>${esc(i.note)}</small>` : ''}</div>`).join('')}</div>`).join('');
  } else if (cur === 'mindset') {
    body = `<div class="head" style="margin-bottom:28px"><h2 class="title">The exam mindset</h2><p class="lead">When two answers look right, these habits usually pick the better one.</p></div><div class="grid tip-grid">` +
      G.mindset.map((m, i) => `<div class="card reveal" style="--d:${i * .04}s"><h3>${esc(m.h)}</h3><p>${esc(m.b)}</p></div>`).join('') + '</div>';
  } else {
    body = `<div class="head" style="margin-bottom:28px"><h2 class="title">Glossary</h2></div><div class="card reveal">${G.glossary.map(g => `<div class="row"><div class="grow"><b>${esc(g.t)}</b><div class="muted" style="font-size:16px">${esc(g.d)}</div></div></div>`).join('')}</div>`;
  }
  v.innerHTML = `<section class="wrap narrow" style="padding-top:56px;padding-bottom:80px">
    <div style="text-align:center;margin-bottom:34px"><p class="eyebrow">Study guides</p><div class="seg" style="margin-top:14px">${tabs.map(t => `<button data-t="${t[0]}" class="${t[0] === cur ? 'on' : ''}">${t[1]}</button>`).join('')}</div></div>${body}</section>`;
  v.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.t) go('#/guides/' + b.dataset.t); if (b.id === 'drillBtn') startSession({mode:'practice', title:dom.name + ' drill', ids:shuffle(QB.filter(q => q.d === cur).map(q => q.id)).slice(0, 15)}); };
  $$('.acc', v)[0] && ($$('.acc', v)[0].open = true);
}

/* ---------- Ask Claude ---------- */
function viewAsk(_, v){
  const T = [
    ['Explain a concept', 'Explain [concept, e.g. earned value] for the 2026 PMP exam in plain language. Give one worked example, the most common exam traps, and then three scenario-based practice questions with answers.'],
    ['Quiz me, one at a time', 'Quiz me on the [People / Process / Business Environment] domain of the 2026 PMP exam. Ask one scenario question at a time, wait for my answer, then explain the reasoning in the PMI mindset before moving on.'],
    ['Why was I wrong?', 'I answered this PMP practice question incorrectly and I don’t understand why. [Paste the question, my answer and the key.] Walk me through the reasoning and tell me whether you think the key is debatable.'],
    ['Make flashcards', 'Make 15 flashcards for the PMP task “[task name]” from the 2026 outline. Put a key idea or scenario on the front and the reasoning or formula on the back.'],
    ['Agile vs predictive', 'Give me five short PMP-style scenarios that test whether I can tell when to use predictive, agile or hybrid approaches. Explain each answer.'],
    ['Plan my study weeks', 'Build me a [8]-week PMP study plan for the 2026 exam. I can study about [6] hours a week and my weakest area is [domain]. Include practice-exam checkpoints.']
  ];
  v.innerHTML = `<section class="wrap narrow" style="padding-top:64px;padding-bottom:90px">
    <div style="text-align:center;margin-bottom:34px"><p class="eyebrow reveal">Ask Claude</p><h1 class="title reveal" style="--d:.06s">Get unstuck faster.</h1>
      <p class="lead reveal" style="--d:.12s;margin-top:14px">This site has no server, so it can’t chat for you. But every question has an “Ask Claude” button that opens Claude with the question, your answer and the key already filled in. These templates cover the rest.</p></div>
    ${T.map((t, i) => `<div class="card reveal" style="margin-bottom:16px;--d:${i * .04}s"><h3>${t[0]}</h3>
      <textarea id="tp${i}" rows="4" style="width:100%;margin-top:12px;padding:14px 16px;border-radius:14px;border:1.5px solid var(--line);background:var(--bg2);color:var(--ink);font:15px/1.5 var(--font);resize:vertical">${esc(t[1])}</textarea>
      <div style="display:flex;gap:10px;margin-top:12px;flex-wrap:wrap"><button class="btn sm soft" data-cp="${i}">Copy</button><button class="btn sm ghost" data-open="${i}">Open in Claude ↗</button></div></div>`).join('')}
    <div class="callout reveal"><b>Tip: keep a study project</b>Create a Claude Project, paste in the study guides from this site, and ask your questions inside it. Claude will answer with that material in mind. Ask it to disagree with answer keys it finds doubtful. That’s the point.</div>
  </section>`;
  v.onclick = e => { const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.cp != null) copy($('#tp' + b.dataset.cp).value);
    if (b.dataset.open != null) window.open(NEW_CHAT + encodeURIComponent($('#tp' + b.dataset.open).value), '_blank', 'noopener'); };
}

/* ---------- Resources ---------- */
function viewResources(_, v){
  const L = [
    ['PMI: What’s new in the PMP exam', 'https://www.pmi.org/certifications/project-management-pmp/new-exam', 'The official page for the July 2026 update, exam format, and the Examination Content Outline.'],
    ['PMI: What the 2026 update says about leadership', 'https://www.pmi.org/blog/pmp-exam-change', 'PMI’s own explanation of why the outline changed and what it emphasizes.'],
    ['PMI: PMP certification and eligibility', 'https://www.pmi.org/certifications/project-management-pmp', 'Eligibility, application and fees. Training-hour rules were changing at the end of 2026, so confirm details here.']
  ];
  const plan = [
    ['Week 1', 'Read the outline and take Practice Set 1 cold to find your baseline.'],
    ['Weeks 2–3', 'Study People guides. Drill People questions and review every miss.'],
    ['Weeks 4–5', 'Study Process guides and master the formulas page. Take Practice Set 2.'],
    ['Week 6', 'Study Business Environment guides, especially risk, change and compliance. Practice Set 3.'],
    ['Week 7', 'Take a Standard timed exam. Review all misses and flagged questions.'],
    ['Week 8', 'Take an Extended timed exam, then rest. Skim guides and formulas the day before.']
  ];
  v.innerHTML = `<section class="wrap narrow" style="padding-top:64px;padding-bottom:90px">
    <div style="text-align:center;margin-bottom:38px"><p class="eyebrow reveal">Resources</p><h1 class="title reveal" style="--d:.06s">Go to the source.</h1>
      <p class="lead reveal" style="--d:.12s;margin-top:14px">The official outline is the authority. Use this site to practice against it, not instead of it.</p></div>
    <div class="card reveal">${L.map(l => `<div class="row"><div class="grow"><b><a href="${l[1]}" target="_blank" rel="noopener">${esc(l[0])} ↗</a></b><div class="muted" style="font-size:16px">${esc(l[2])}</div></div></div>`).join('')}</div>
    <h3 class="sub reveal" style="margin:48px 0 14px">Also worth using</h3>
    <div class="card reveal"><div class="row"><div class="grow"><b>The PMBOK® Guide and the Agile Practice Guide</b><div class="muted" style="font-size:16px">PMI notes the exam is based on the content outline, not the PMBOK Guide, but both are valuable references.</div></div></div>
      <div class="row"><div class="grow"><b>PMI’s official practice and prep tools</b><div class="muted" style="font-size:16px">Use an official or authorized simulator for a final readiness check. Their items are calibrated against the real exam.</div></div></div></div>
    <h3 class="sub reveal" style="margin:48px 0 14px">An eight-week plan</h3>
    <div class="card reveal">${plan.map(p => `<div class="row"><b style="width:96px;flex:none">${p[0]}</b><span class="grow muted" style="font-size:16px">${esc(p[1])}</span></div>`).join('')}</div>
  </section>`;
}

/* ---------- About ---------- */
function viewAbout(_, v){
  v.innerHTML = `<section class="wrap narrow" style="padding-top:64px;padding-bottom:90px">
    <div style="text-align:center;margin-bottom:38px"><p class="eyebrow reveal">About</p><h1 class="title reveal" style="--d:.06s">What this is, and isn’t.</h1></div>
    <div class="card reveal"><h3>How it was made</h3><p>The questions, rationales and study guides were written with Claude against the public structure of PMI’s 2026 Examination Content Outline: three domains (People 33%, Process 41%, Business Environment 26%), 26 tasks, and a mix of predictive, agile and hybrid approaches. Nothing here is copied from PMI, from real exam items, or from commercial prep courses.</p></div>
    <div class="card reveal" style="margin-top:16px"><h3>Limitations to know about</h3>
      <ul style="padding-left:20px;color:var(--ink2);margin-top:8px"><li style="margin:8px 0"><b style="color:var(--ink)">Not real exam questions.</b> PMI keeps its items confidential. These match the style and blueprint, not the actual content or calibrated difficulty.</li>
      <li style="margin:8px 0"><b style="color:var(--ink)">Some answers are debatable.</b> “Best answer” questions depend on PMI’s mindset, and AI-written questions can miss it. Use “Ask Claude” to challenge any key you doubt, and check the outline.</li>
      <li style="margin:8px 0"><b style="color:var(--ink)">Distractors are easier than the real thing.</b> Real exams often have two plausible answers. Expect the real exam to feel harder.</li>
      <li style="margin:8px 0"><b style="color:var(--ink)">Limited question formats.</b> Single-choice and multiple-response only. The real exam also uses matching, drag-and-drop, hotspot and graphic-based items.</li>
      <li style="margin:8px 0"><b style="color:var(--ink)">A small bank.</b> ${QB.length} questions means the timed exam will repeat items if you take it many times. It’s capped at 90 questions for that reason.</li>
      <li style="margin:8px 0"><b style="color:var(--ink)">Scores don’t predict a result.</b> PMI doesn’t publish its passing score, and this scoring is all-or-nothing on multiple-response items.</li></ul></div>
    <div class="card reveal" style="margin-top:16px"><h3>Privacy</h3><p>Everything runs in your browser. Your progress is stored only in this browser’s local storage. Nothing is sent anywhere, and there are no accounts, cookies or trackers. The “Ask Claude” buttons only open a link when you click them.</p>
      <div style="margin-top:14px"><button class="btn sm soft" id="reset">Reset my progress</button></div></div>
    <div class="card reveal" style="margin-top:16px"><h3>Adding questions</h3><p>Questions live in <code>js/data/</code> as plain JavaScript objects. Run <code>node scripts/validate.mjs</code> to check the structure after editing. See the README for the format.</p></div>
  </section>`;
  $('#reset').onclick = () => confirmDlg('Reset progress?', 'This clears your history, seen questions and any exam in progress on this device.', 'Reset', () => { DB = blank(); save(); S = null; toast('Progress cleared'); });
}

/* ---------- global events ---------- */
function copy(text){
  const done = () => toast('Copied. Paste it into Claude.');
  if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, () => fallback());
  else fallback();
  function fallback(){ const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); done(); } catch (e) { toast('Copy failed. Select the text manually.'); } t.remove(); }
}
document.addEventListener('click', e => { const b = e.target.closest('[data-copy]'); if (b) copy(PROMPTS[b.dataset.copy]); });
$('#menuBtn').onclick = () => { const o = $('#links').classList.toggle('open'); $('#menuBtn').setAttribute('aria-expanded', o); };
window.addEventListener('scroll', () => $('#nav').classList.toggle('scrolled', scrollY > 8), {passive:true});
document.addEventListener('keydown', e => {
  if (!S || S.done || !location.hash.startsWith('#/quiz') || S.onBreak != null || e.metaKey || e.ctrlKey || /INPUT|TEXTAREA/.test(e.target.tagName)) return;
  if (document.querySelector('.drawer')) return;
  if (e.key === 'Enter' && e.target.tagName === 'BUTTON') return;
  const k = e.key.toLowerCase(), it = S.items[S.idx], idx = '1234abcd'.indexOf(k);
  if (idx >= 0 && it) { const pos = idx % 4; if (pos < it.order.length) choose(it.order[pos]); }
  else if (k === 'enter' && $('#check')) { e.preventDefault(); check(); }
  else if ((k === 'arrowright' || k === 'enter') && $('#next')) nav(S.idx + 1);
  else if (k === 'arrowleft') nav(S.idx - 1);
  else if (k === 'f' && isExam()) { S.flags[S.idx] = !S.flags[S.idx]; persistExam(); renderQuiz(false); }
});
const hero = e => { const x = (e.clientX / innerWidth - .5) * 24, y = (e.clientY / innerHeight - .5) * 24; $$('.orb').forEach((o, i) => o.style.translate = `${x * (i + 1) * .6}px ${y * (i + 1) * .6}px`); };
if (!matchMedia('(prefers-reduced-motion:reduce)').matches) window.addEventListener('pointermove', hero, {passive:true});
route();
})();
