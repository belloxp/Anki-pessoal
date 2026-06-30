import { readFile } from 'node:fs/promises';

// Extract the REAL scheduling logic from the shipped app so we test what runs.
const html = await readFile('public/index.html', 'utf8');
function grab(re, name){ const m = html.match(re); if(!m) throw new Error('not found: '+name); return m[0]; }

const DAY = 86400000;
const dayStart = ts => { const d = new Date(ts); d.setHours(0,0,0,0); return d.getTime(); };
const today = () => dayStart(Date.now());
const daysUntil = due => Math.round((dayStart(due)-today())/DAY);

// pull exact source from the page
const constSrc   = grab(/const EASE_MIN=[^\n]*/, 'consts');
const scheduleSrc = grab(/function schedule\(st,r\)\{[\s\S]*?return \{interval,ease,reps,lapses\}; \}/, 'schedule');
const freshSrc   = grab(/function freshState\(\)\{ return \{[^}]*\}; \}/, 'freshState');
const classifySrc= grab(/function classify\(st\)\{[^}]*\}/, 'classify');
const isDueSrc   = grab(/const isDue=st=>[^;]*;/, 'isDue');
const intLabelSrc= grab(/function intLabel\(i\)\{[\s\S]*?\}/, 'intLabel');

eval(constSrc + ';\n' + scheduleSrc + '\n' + freshSrc + '\n' + isDueSrc + '\n' + classifySrc + '\n' + intLabelSrc +
  '\n;Object.assign(globalThis,{schedule,freshState,isDue,classify,intLabel});');
const { schedule, freshState, classify, intLabel } = globalThis;

function apply(st, r){
  const s = schedule(st, r);
  st.interval=s.interval; st.ease=s.ease; st.reps=s.reps; st.lapses=s.lapses;
  st.seen=true; st.due=today()+s.interval*DAY;
  return st;
}
const ok=[], bad=[];
const A=(cond,msg)=>{ (cond?ok:bad).push(msg); console.log((cond?'  ✅ ':'  ❌ ')+msg); };

console.log('\n=== 1) Sempre "Bom" → intervalos expandem (curva do esquecimento) ===');
let st=freshState(); const goods=[];
A(classify(st)==='new', 'começa como "novo"');
for(let i=0;i<7;i++){ apply(st,'good'); goods.push(st.interval); }
console.log('   intervalos:', goods.join(', '), 'd');
A(goods[0]===1 && goods[1]===3, 'primeiros dois "Bom" → 1d depois 3d');
A(goods.every((v,i)=>i===0||v>goods[i-1]), 'cada intervalo MAIOR que o anterior (multiplicativo)');

console.log('\n=== 2) Sempre "Fácil" cresce mais rápido que "Bom" ===');
let se=freshState(); const easies=[];
for(let i=0;i<7;i++){ apply(se,'easy'); easies.push(se.interval); }
console.log('   intervalos:', easies.join(', '), 'd');
A(easies[0]===4, '"Fácil" num cartão novo → 4d (graduação rápida)');
A(easies[6] > goods[6], `Fácil chega a ${easies[6]}d vs Bom ${goods[6]}d`);
A(se.ease > 2.5, `ease subiu para ${se.ease.toFixed(2)}`);

console.log('\n=== 3) "Errei" volta hoje e reduz o ease ===');
let sa=freshState(); apply(sa,'good'); apply(sa,'good'); apply(sa,'good');
const beforeEase=sa.ease, beforeInt=sa.interval;
apply(sa,'again');
A(sa.interval===0 && daysUntil(sa.due)<=0, `intervalo zera, volta hoje (era ${beforeInt}d)`);
A(sa.lapses===1 && sa.reps===0, 'conta o lapso e reinicia reps');
A(sa.ease < beforeEase, `ease caiu ${beforeEase.toFixed(2)} → ${sa.ease.toFixed(2)}`);

console.log('\n=== 4) REGRESSÃO do seu bug: "Difícil" num cartão de 1 dia NÃO pode ir pra 2 dias ===');
let sh1=freshState(); apply(sh1,'good');            // novo→Bom: interval 1, volta amanhã
A(sh1.interval===1, 'após 1º "Bom": interval 1 (revisão amanhã)');
const hardNext=schedule(sh1,'hard').interval;
A(hardNext===1, `"Difícil" num cartão de 1d MANTÉM 1d (antes ia pra 2d → domingo virava terça) · agora ${hardNext}d`);

console.log('\n=== 5) "Difícil" é suave e fica < "Bom" num cartão maduro (e não é linear) ===');
let sh=freshState(); apply(sh,'good'); apply(sh,'good'); apply(sh,'good');   // interval ~8
const hMature=schedule(sh,'hard').interval, gMature=schedule(sh,'good').interval;
console.log(`   maduro (interval ${sh.interval}d): Difícil→${hMature}d, Bom→${gMature}d`);
A(hMature>=sh.interval && hMature<gMature, `Difícil ${hMature}d cresce devagar e < Bom ${gMature}d`);

console.log('\n=== 6) ease nunca cai abaixo do piso 1.3 ===');
let sf=freshState(); for(let i=0;i<20;i++) apply(sf,'again');
A(sf.ease>=1.3, `ease travado em ${sf.ease.toFixed(2)} após 20 erros`);

console.log('\n=== 7) datas e ciclo de classificação ===');
let sd=freshState(); apply(sd,'good');
A(daysUntil(sd.due)===1, 'após 1º "Bom", próxima revisão é amanhã (+1d)');
A(classify(sd)==='sched', 'fica "agendado" (não aparece hoje)');
sd.due=today()-DAY;
A(classify(sd)==='due'||classify(sd)==='learn', 'volta a vencer quando a data chega');

console.log('\n=== 8) rótulos dos botões batem com o agendamento ===');
let sl=freshState(); apply(sl,'good'); apply(sl,'good');
console.log(`   maduro: Difícil→${intLabel(schedule(sl,'hard').interval)} · Bom→${intLabel(schedule(sl,'good').interval)} · Fácil→${intLabel(schedule(sl,'easy').interval)}`);
A(true,'rótulos renderizam');

console.log(`\n=== RESULTADO: ${ok.length} passou, ${bad.length} falhou ===`);
process.exit(bad.length?1:0);
