// ══════════════════════════════════════════════════════════════
// cs_dice3d.js — 3D 물리 주사위 (window.PFDice). 엔진은 dice/dice-box.es.min.js (@3d-dice/dice-box)
// 굴림마다 주사위 묶음을 따로 두고, 묶음마다 제 시간이 되면 그 주사위만 치운다.
// 굴릴 수 없으면 오류를 던지고, cs_dice.js가 평면 주사위로 대신 보여 준다.
// ══════════════════════════════════════════════════════════════
const MAX_DICE = 40;          // 화면에 함께 놓일 수 있는 주사위 수
const LIFE = 4500;            // 멈춘 뒤 화면에 남아 있는 시간
const READY_WAIT = 6000;      // 엔진을 불러오는 동안 굴림이 기다리는 시간
const ROLL_LIMIT = 10000;     // 이 안에 멈추지 않으면 엔진이 멎은 것으로 본다
const MAX_RESTART = 3;

const read = key => { try { return localStorage.getItem(key); } catch (e) { return null; } };
const wait = ms => new Promise(done => setTimeout(done, ms));
const within = (promise, ms, why) => Promise.race([promise, wait(ms).then(() => { throw new Error(why); })]);
const canvas = () => document.querySelector('#pf-dice-box canvas');

let box = null;
let starting = null;          // 엔진 준비 약속
let restarts = 0;
let groups = [];              // 화면에 있는 굴림 [{count, dice, timer}] — 오래된 것이 앞

async function start() {
  const version = new URL(import.meta.url).search;
  const { default: DiceBox } = await import('./dice/dice-box.es.min.js' + version);
  document.getElementById('pf-dice-box').replaceChildren();
  const made = new DiceBox({
    container: '#pf-dice-box',
    assetPath: new URL('dice/assets/', document.baseURI).pathname,
    theme: 'default', offscreen: false, scale: 6,
  });
  // WebGL을 쓸 수 없으면 라이브러리는 그림 없이 숫자만 돌려준다. 그때는 평면 주사위가 낫다.
  if (!canvas()) throw new Error('WebGL을 쓸 수 없습니다');
  await made.init();
  // 휴대폰이 뒤로 간 앱의 그래픽을 거둬 가면 주사위가 보이지 않으므로 새로 띄운다.
  canvas().addEventListener('webglcontextlost', () => { if (box === made) restart('그래픽 연결이 끊어졌습니다'); });
  box = made;
  fitCanvas();
}

function boot() {
  starting = start();
  starting.catch(e => { box = null; console.warn('[PFDice] 준비 실패', e); });
}

function restart(why) {
  console.warn('[PFDice] 다시 띄움:', why);
  groups.forEach(g => clearTimeout(g.timer));
  groups = [];
  box = null;
  if (restarts++ < MAX_RESTART) boot();
  else starting = Promise.reject(new Error(why)), starting.catch(() => {});
}

// 라이브러리는 window resize 때만 크기를 맞춘다. 아이폰 회전처럼 신호가 새 크기보다 먼저 오면
// 옛 비율로 그려져 주사위가 눌리므로, 실제 표시 크기가 바뀐 뒤와 굴리기 직전에 비율을 확인한다.
function fitCanvas() {
  const c = canvas();
  if (!c || !c.clientWidth || !c.clientHeight) return false;
  if (Math.abs((c.width / c.height) / (c.clientWidth / c.clientHeight) - 1) < 0.01) return false;
  window.dispatchEvent(new Event('resize'));
  return true;
}
const nextFrames = () => new Promise(done => { setTimeout(done, 200); requestAnimationFrame(() => requestAnimationFrame(done)); });

function drop(group) {
  clearTimeout(group.timer);
  groups = groups.filter(g => g !== group);
  try { box.remove(group.dice); } catch (e) { console.warn('[PFDice] 치우기 실패', e); }
}

// 새 주사위가 놓일 자리를 만든다. 멈춘 굴림을 오래된 것부터 치우고, 그래도 모자라면 false.
function makeRoom(count) {
  const total = () => groups.reduce((n, g) => n + g.count, 0);
  while (total() + count > MAX_DICE) {
    const oldest = groups.find(g => g.dice);
    if (!oldest) return false;
    drop(oldest);
  }
  return true;
}

// notation: [{qty, sides}] → 물리 굴림 후 [{sides, value}]
async function roll(notation) {
  await within(starting, READY_WAIT, '아직 준비되지 않았습니다');
  const engine = box;
  if (!engine) throw new Error('3D 주사위를 쓸 수 없습니다');
  const count = notation.reduce((n, d) => n + d.qty, 0);
  if (!makeRoom(count)) throw new Error('주사위가 너무 많습니다');
  const group = { count, dice: null, timer: 0 };
  groups.push(group);
  try {
    if (fitCanvas()) await nextFrames();
    const color = read('pf2e_dice_color');
    const dice = await within(engine.add(notation, color ? { themeColor: color } : undefined), ROLL_LIMIT, '주사위가 멈추지 않습니다');
    if (box === engine) {
      group.dice = dice;
      group.timer = setTimeout(() => drop(group), LIFE);
    }
    return dice.map(d => {
      const sides = Number(d.sides), ok = Number.isInteger(d.value) && d.value >= 1 && d.value <= sides;
      if (!ok) console.warn('[PFDice] 읽지 못한 눈:', sides, d.value);   // 윗면을 못 읽은 주사위는 새로 뽑는다
      return { sides, value: ok ? d.value : Math.floor(Math.random() * sides) + 1 };
    });
  } catch (e) {
    groups = groups.filter(g => g !== group);
    if (box === engine) restart(e.message);
    throw e;
  }
}

window.PFDice = {
  available: () => read('pf2e_dice3d') !== 'off',
  roll,
  onScreen: () => groups.reduce((n, g) => n + g.count, 0),
};
boot();
if (window.ResizeObserver) new ResizeObserver(() => { if (box) fitCanvas(); }).observe(document.getElementById('pf-dice-box'));
