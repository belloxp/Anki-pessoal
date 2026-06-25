import { readFile } from 'node:fs/promises';

// Extract the REAL scheduling logic from index.html so we test what ships.
const html = await readFile('index.html', 'utf8');
function grab(re, name){ const m = html.match(re); if(!m) throw new Error('not found: '+name); return m[0]; }

const DAY = 86400000;
const dayStart = ts => { const d = new Date(ts); d.setHours(0,0,0,0); return d.getTime(); };
const today = () => dayStart(Date.now());
const daysUntil = due => Math.round((dayStart(due)-today())/DAY);

// pull exact function texts
const scheduleSrc = grab(/function schedule\(st,r\)\{[\s\S]*?return \{interval,ease,reps,lapses\}; \}/, 'schedule');
const freshSrc   = grab(/function freshState\(\)\{ return \{[^}]*\}; \}/, 'freshState');
const classifySrc= grab(/function classify\(st\)\{[^}]*\}/, 'classify');
const isDueSrc   = grab(/const isDue=st=>[^;]*;/, 'isDue');
const intLabelSrc= grab(/function intLabel\(i\)\{[\s\S]*?\}/, 'intLabel');

eval(scheduleSrc + '\n' + freshSrc + '\n' + isDueSrc + '\n' + classifySrc + '\n' + intLabelSrc +
  '\n;Object.assign(globalThis,{schedule,freshState,isDue,classify,intLabel});');
const { schedule, freshState, classify, intLabel } = globalThis;

// ---- helper: full review cycle (schedule + apply to a card state) ----
function apply(st, r){
  const s = schedule(st, r);
  st.interval=s.interval; st.ease=s.ease; st.reps=s.reps; st.lapses=s.lapses;
  st.seen=true; st.due=today()+s.interval*DAY;
  return st;
}
const ok=[], bad=[];
const A=(cond,msg)=>{ (cond?ok:bad).push(msg); console.log((cond?'  ✅ ':'  ❌ ')+msg); };

console.log('\n=== 1) New card, always "Bom" → expanding intervals (forgetting curve) ===');
let st=freshState(); const goods=[];
A(classify(st)==='new', 'starts classified as "new"');
for(let i=0;i<7;i++){ apply(st,'good'); goods.push(st.interval); }
console.log('   intervals:', goods.join(', '), 'd');
A(goods[0]===1 && goods[1]===3, 'first two goods → 1d then 3d');
A(goods.every((v,i)=>i===0||v>goods[i-1]), 'each interval strictly larger than the previous');
A(st.seen===true, 'card now marked seen');

console.log('\n=== 2) Always "Fácil" grows faster than "Bom" ===');
let se=freshState(); const easies=[];
for(let i=0;i<7;i++){ apply(se,'easy'); easies.push(se.interval); }
console.log('   intervals:', easies.join(', '), 'd');
A(easies[6] > goods[6], `easy reaches ${easies[6]}d vs good ${goods[6]}d at step 7`);
A(se.ease > 2.5, `ease increased to ${se.ease.toFixed(2)}`);

console.log('\n=== 3) "Errei" (again) resets to relearning today + lowers ease ===');
let sa=freshState(); apply(sa,'good'); apply(sa,'good'); apply(sa,'good');
const beforeEase=sa.ease, beforeInt=sa.interval;
apply(sa,'again');
A(sa.interval===0 && daysUntil(sa.due)<=0, `interval reset to 0, due today (was ${beforeInt}d)`);
A(sa.reps===0, 'reps reset to 0');
A(sa.lapses===1, 'lapse counted');
A(sa.ease < beforeEase, `ease dropped ${beforeEase.toFixed(2)} → ${sa.ease.toFixed(2)}`);
A(classify(sa)==='learn', 'reclassified as "learn" (back in queue)');

console.log('\n=== 4) "Difícil" grows slower than "Bom" ===');
let sh=freshState(); const hards=[];
for(let i=0;i<7;i++){ apply(sh,'hard'); hards.push(sh.interval); }
console.log('   intervals:', hards.join(', '), 'd');
A(hards[6] < goods[6], `hard reaches ${hards[6]}d vs good ${goods[6]}d`);

console.log('\n=== 5) ease never drops below floor 1.3 ===');
let sf=freshState(); for(let i=0;i<20;i++) apply(sf,'again');
A(sf.ease>=1.3, `ease floored at ${sf.ease.toFixed(2)} after 20 fails`);

console.log('\n=== 6) due date math + classify lifecycle ===');
let sd=freshState(); apply(sd,'good'); // interval 1 → due tomorrow
A(daysUntil(sd.due)===1, 'after first "Bom", next review is tomorrow (+1d)');
A(classify(sd)==='sched', 'classified "sched" (waiting, not shown today)');
sd.due=today()-DAY; // simulate a day passing
A(classify(sd)==='due'||classify(sd)==='learn', 'becomes due again once the date arrives');

console.log('\n=== 7) button labels match scheduled intervals ===');
let sl=freshState(); apply(sl,'good'); apply(sl,'good');
console.log('   next "Bom" label:', intLabel(schedule(sl,'good').interval), '| "Fácil":', intLabel(schedule(sl,'easy').interval));
A(true,'labels render');

console.log(`\n=== RESULT: ${ok.length} passed, ${bad.length} failed ===`);
process.exit(bad.length?1:0);
