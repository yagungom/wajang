// 와장창! 블록 탑 — 화면 흐름 (첫 화면 → 사람 수·어디까지 → 카메라 준비 → 쌓기 → 와장창 → 결과)
import { Game, GOALS } from './game.js';
import { Camera } from './camera.js';
import { unlockAudio, sound, sfx } from './audio.js';
import { speech } from './speech.js';
import * as fs from './fullscreen.js';
import { wantsPractice, askPractice } from './coach.js';
import { startLearn, KEY as LEARN } from './learn.js';
import { loadArt } from './sprites.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const store = {
  get(k, d) { try { const v = localStorage.getItem(`wajang.${k}`); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(`wajang.${k}`, JSON.stringify(v)); } catch { /* noop */ } },
};
const query = new URLSearchParams(location.search);
const camera = new Camera({ onStatus: (t) => setLobbyMsg(t) });
const game = new Game($('#game'), { camera, onEvent });
if (camera.fake || query.has('debug')) window.__g = game; // 시험용
game.showVideo = store.get('video', true);

let screen = 'title', back = 'title', mode = 'camera';
let people = clamp(store.get('people', 2), 1, 4);
let seats = store.get('seats', [false, false, false, false]); // true = 아이 자리
let phoneKid = store.get('phoneKid', false);
let goal = GOALS[store.get('goal', 'cloud')] ? store.get('goal', 'cloud') : 'cloud';
function clamp(v, a, b) { return Math.min(b, Math.max(a, +v || a)); }

function show(name) {
  for (const s of $$('.screen')) s.classList.toggle('on', s.id === `scr-${name}`);
  screen = name; document.body.dataset.screen = name;
}

// ───────── 첫 화면 ─────────
function toTitle() {
  camera.stop(); speech.stop(); game.attract(); show('title');
  const b = store.get('best', {}), parts = Object.entries(GOALS).filter(([k]) => b[k]).map(([k, g]) => `${g.name} 딱! ${b[k]}번`);
  $('#best-line').textContent = parts.length ? `최고 기록 · ${parts.join(' · ')}` : '';
}
addEventListener('pointerdown', () => { unlockAudio(); speech.unlock(); }, { capture: true });
$('#btn-cam').addEventListener('click', () => { mode = 'camera'; renderSetup(); show('setup'); });
$('#btn-phone').addEventListener('click', () => { mode = 'touch'; renderSetup(); show('setup'); });
$('#btn-help').addEventListener('click', () => { back = screen; show('help'); });
$('#btn-settings').addEventListener('click', () => { back = screen; renderSettings(); show('settings'); });
$('#btn-practice').addEventListener('click', () => { askPractice(); toTitle(); toast('카메라나 폰을 고르면 따라 하기부터 시작해요'); });
for (const b of $$('[data-close]')) b.addEventListener('click', () => show(back));
for (const b of $$('[data-back]')) b.addEventListener('click', () => show('title'));

// ───────── 고르기: 몇 명 · 아이 자리 · 어디까지 ─────────
function renderSetup() {
  const cam = mode === 'camera';
  $('#cam-opts').hidden = !cam; $('#phone-opts').hidden = cam; $('#cam-privacy').hidden = !cam;
  $('#btn-go').textContent = cam ? '카메라 켜기' : '시작!';
  for (const b of $$('#count-row .seg-btn')) b.setAttribute('aria-checked', String(+b.dataset.n === people));
  for (const b of $$('#goal-row .goal')) b.setAttribute('aria-checked', String(b.dataset.goal === goal));
  for (const b of $$('#kid-row .seg-btn')) b.setAttribute('aria-checked', String((b.dataset.kid === '1') === phoneKid));
  const box = $('#seats'); box.replaceChildren();
  for (let i = 0; i < people; i++) {
    const b = document.createElement('button'); b.type = 'button'; b.className = `seat seat-${i}${seats[i] ? ' kid' : ''}`;
    const t = document.createElement('span'); t.textContent = ['빨강', '파랑', '노랑', '초록'][i];
    const s = document.createElement('small'); s.textContent = seats[i] ? '아이' : '어른';
    b.append(t, s); b.setAttribute('aria-pressed', String(!!seats[i]));
    b.addEventListener('click', () => { seats[i] = !seats[i]; store.set('seats', seats); renderSetup(); });
    box.append(b);
  }
}
for (const b of $$('#count-row .seg-btn')) b.addEventListener('click', () => { people = +b.dataset.n; store.set('people', people); renderSetup(); });
for (const b of $$('#goal-row .goal')) b.addEventListener('click', () => { goal = b.dataset.goal; store.set('goal', goal); renderSetup(); });
for (const b of $$('#kid-row .seg-btn')) b.addEventListener('click', () => { phoneKid = b.dataset.kid === '1'; store.set('phoneKid', phoneKid); renderSetup(); });

$('#btn-go').addEventListener('click', async () => {
  if (mode !== 'camera') { game.setup({ input: 'touch', zones: [{ kid: phoneKid }], goal }); startPlay(); return; }
  game.setup({ input: 'camera', zones: seats.slice(0, people).map((kid) => ({ kid: !!kid })), goal });
  game.lobby(); show('lobby'); setLobbyMsg('카메라 켜는 중…');
  try {
    await camera.start();
    if (screen !== 'lobby') { camera.stop(); return; } // 켜지는 사이에 뒤로 갔으면
    enterLobby();
  } catch (e) {
    console.warn(e);
    if (screen !== 'lobby') return;
    const denied = e?.name === 'NotAllowedError' || e?.name === 'SecurityError';
    toast(denied ? '카메라 사용을 허락해 주세요. 주소창 옆 자물쇠에서 바꿀 수 있어요.' : '카메라를 켤 수 없어요. 폰으로 해 볼까요?', 5000);
    camera.stop(); game.attract(); show('setup');
  }
});
function enterLobby() { game.lobby(); show('lobby'); setLobbyMsg(''); speech.say('lobby', { force: true }); }
function setLobbyMsg(t) { if (screen === 'lobby') $('#lobby-msg').textContent = t || (people === 1 ? '매트 위에 서요' : '자기 색 자리에 한 명씩 서요'); }
$('#btn-lobby-back').addEventListener('click', () => { camera.stop(); game.attract(); renderSetup(); show('setup'); });
$('#btn-lobby-go').addEventListener('click', () => { if (camera.ready) startPlay(); });
$('#btn-flip').addEventListener('click', () => camera.flip().catch(() => toast('카메라를 바꿀 수 없어요')));

// ───────── 놀기 ─────────
// 처음이면 따라 하기부터 (카메라와 폰은 따로 기억)
function startPlay(learned = false) {
  requestWake();
  if (!learned && wantsPractice(LEARN, game.input)) {
    show('learn'); startLearn(game, { host: $('#ui'), mute: () => !speech.on, onDone: () => startPlay(true) }); return;
  }
  show('play'); game.countdown();
}
$('#btn-pause').addEventListener('click', () => { game.pause(true); speech.stop(); show('pause'); });
$('#btn-resume').addEventListener('click', () => { game.pause(false); show('play'); });
$('#btn-quit').addEventListener('click', () => { game.pause(false); releaseWake(); toTitle(); });

function onEvent(type, data) {
  if (type === 'raise' && screen === 'lobby') { sfx.cheer(); startPlay(); }
  else if (type === 'over') finish(data);
}
function finish(st) {
  const best = store.get('best', {}), prev = best[st.goal] || 0, isBest = !st.allKid && st.perfects > prev;
  if (isBest) { best[st.goal] = st.perfects; store.set('best', best); }
  $('#r-place').textContent = `${GOALS[st.goal].name}까지 ${st.blocks}층!`;
  $('#r-perfect').textContent = `${st.perfects}번`; $('#r-streak').textContent = `${st.streak}번`; $('#r-crash').textContent = `${st.crashes}번`;
  const m = Math.floor(st.seconds / 60), s = st.seconds % 60; $('#r-time').textContent = m ? `${m}분 ${s}초` : `${s}초`;
  const next = { cloud: 'plane', plane: 'moon' }[st.goal];
  $('#btn-higher').hidden = !next; if (next) $('#btn-higher').textContent = `${GOALS[next].name}까지 도전!`;
  $('#r-msg').textContent = isBest && prev ? '새 기록이에요!' : st.perfects >= st.blocks * 0.6 ? '블록 쌓기 달인 가족!' : '손발이 척척 맞았어요!';
  show('result'); speech.say(isBest && prev ? 'end1' : 'end0', { force: true }); releaseWake();
}
function again(g) {
  goal = g; store.set('goal', goal);
  const o = { input: game.input, zones: game.zones, goal };
  game.setup(o); if (o.input === 'camera') enterLobby(); else startPlay();
}
$('#btn-again').addEventListener('click', () => again(game.goal));
$('#btn-higher').addEventListener('click', () => again({ cloud: 'plane', plane: 'moon' }[game.goal]));
$('#btn-home').addEventListener('click', toTitle);

// ───────── 설정 ─────────
function renderSettings() { $('#set-video').checked = game.showVideo; $('#set-sound').checked = sound.on; $('#set-voice').checked = speech.on; }
$('#set-video').addEventListener('change', (e) => { game.showVideo = e.target.checked; store.set('video', game.showVideo); });
$('#set-sound').addEventListener('change', (e) => { sound.on = e.target.checked; localStorage.setItem('wajang.sound', sound.on ? '1' : '0'); });
$('#set-voice').addEventListener('change', (e) => { speech.on = e.target.checked; localStorage.setItem('wajang.voice', speech.on ? '1' : '0'); if (!speech.on) speech.stop(); });

// ───────── 전체화면·화면 꺼짐 막기 ─────────
const fsBtn = $('[data-fs]');
if (fs.isStandalone()) fsBtn.hidden = true;
fsBtn.addEventListener('click', async () => {
  if (fs.supported()) { await fs.toggle(); return; }
  const g = fs.guide(); toast(g.steps.length ? `${g.title} ${g.steps.join(' → ')}` : g.note, 6000);
});
let wake = null;
async function requestWake() { try { wake = await navigator.wakeLock?.request('screen'); } catch { wake = null; } }
function releaseWake() { try { wake?.release(); } catch { /* noop */ } wake = null; }
document.addEventListener('visibilitychange', () => { if (document.hidden && screen === 'play') { game.pause(true); speech.stop(); show('pause'); } });

let toastTimer = 0;
function toast(t, ms = 3500) { const el = $('#toast'); el.textContent = t; el.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.hidden = true; }, ms); }

// 캔버스 글자는 글꼴 조각이 늦게 오면 다른 글꼴로 그려져서, 쓰는 글자를 미리 불러 둠
document.fonts?.load('900 40px Pretendard', '0123456789/×!?.,딱척어이쿠아슬잡았다탑똑바로섰요우당탕괜찮다시쌓구름비행기달도착친가기리고있층까지왔절반와장창계속휘둘러두드려참잘했팔을크게마만큼나제같옆사람과떨져준한걸음빨강파랑노초록내차례여서자받끌위번오른왼쪽으울꾹눌좋').catch(() => {});
toTitle(); loadArt();
