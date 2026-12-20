/* ─────────────────────────────────────────────
   간식 서바이버즈 — 게임 본체
   무기 대신 간식을 던져 배고픈 냥멍이를 배불리는 뱀서라이크
   ───────────────────────────────────────────── */
(function () {
  'use strict';

  /* ═══════════ 도우미 ═══════════ */
  var TAU = Math.PI * 2;
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function rand(a, b) { if (b === undefined) { b = a; a = 0; } return a + Math.random() * (b - a); }
  function randi(a, b) { return Math.floor(rand(a, b + 1)); }
  function pick(list) { return list[Math.floor(Math.random() * list.length)]; }
  function dist2(ax, ay, bx, by) { var dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; }
  function clampCam(v, view) {
    if (view >= ARENA * 2) return 0;
    return clamp(v, -ARENA + view / 2, ARENA - view / 2);
  }
  function nowMs() {
    if (typeof performance !== 'undefined' && performance.now) return performance.now();
    return Date.now();
  }
  function fmtTime(sec) {
    sec = Math.max(0, Math.floor(sec));
    var m = Math.floor(sec / 60);
    var s = sec % 60;
    return m + ':' + (s < 10 ? '0' + s : '' + s);
  }
  function $(id) { return document.getElementById(id); }

  /* ═══════════ 캔버스 / 화면 크기 ═══════════ */
  var stage = $('stage');
  var canvas = $('game');
  var ctx = canvas.getContext('2d');
  var DPR = 1, K = 3, VW = 168, VH = 280, CSSW = 360, CSSH = 640;
  var TARGET_VW = 168;
  var PHONE_MAX_W = 520;   /* 이 폭보다 좁으면 휴대폰 세로 화면으로 본다 */
  var UNIT_MAX_W = 640;    /* 데스크톱 와이드 시야(뱀서 수준) 월드 가로 폭 상한 */
  var ARENA = 840;         /* 놀이터 반경 (기본 크기 2배 확장: 1680×1680) */
  var ARENA_PAD = 9;
  var WORLD_SPEED = 0.65;  /* 기본 게임 템포 35% 감속 (타이머는 실제 시간 유지) */

  /* 화면 크기 → 도트 배율(K).
     휴대폰은 지금까지의 비율(월드 폭 ~168)을 그대로 쓰고,
     데스크톱·태블릿은 가로가 넓은 뱀서급 시야를 확보한다. */
  function computeScale() {
    canvas.width = Math.round(CSSW * DPR);
    canvas.height = Math.round(CSSH * DPR);
    if (CSSW < PHONE_MAX_W) {
      K = Math.max(2, Math.round(canvas.width / TARGET_VW));
    } else {
      var kcss = clamp(Math.round(CSSH / 340), 2, 5);
      if (CSSW / kcss > UNIT_MAX_W) kcss = clamp(Math.ceil(CSSW / UNIT_MAX_W), 2, 8);
      K = clamp(Math.round(kcss * DPR), 2, 16);
    }
    VW = canvas.width / K;
    VH = canvas.height / K;
  }

  function resize() {
    var r = stage.getBoundingClientRect();
    CSSW = Math.max(160, Math.round(stage.clientWidth || r.width || 360));
    CSSH = Math.max(200, Math.round(stage.clientHeight || r.height || 640));
    DPR = Math.min((typeof window !== 'undefined' && window.devicePixelRatio) || 1, 3);
    computeScale();
    mapResize();
    if (ctx) {
      ctx.imageSmoothingEnabled = false;
      if ('msImageSmoothingEnabled' in ctx) ctx.mozImageSmoothingEnabled = false;
    }
  }

  /* ═══════════ 테마 ═══════════ */
  var dark = false;
  try {
    dark = !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
  } catch (e) { dark = false; }

  var THEME = dark ? {
    g1: '#2c2233', g2: '#332840', g3: '#3b2f49', dot: '#463a55',
    flower: '#7a5f8f', grass: '#4f6a5e', paw: '#54476a', pebble: '#463a55',
    shadow: 'rgba(0,0,0,0.45)', dim: 'rgba(12,8,16,0.62)'
  } : {
    g1: '#e2f4e6', g2: '#d5eedd', g3: '#dff2e4', dot: '#cfe9d7',
    flower: '#ffc4d6', grass: '#a9dfbb', paw: '#c8e6d3', pebble: '#cbe6d6',
    shadow: 'rgba(74,47,34,0.16)', dim: 'rgba(74,47,34,0.42)'
  };

  /* ═══════════ 사운드 (8비트) ═══════════ */
  var audioCtx = null;
  var muted = false;
  var sfxOn = true;      /* 효과음 전용 온/오프 (일시정지 화면에서 조절) */
  var sfxVol = 1;        /* 효과음 음량 0~1 (모든 tone() 볼륨에 곱해진다) */
  var soundOK = false;
  try {
    soundOK = (typeof window.AudioContext !== 'undefined') || (typeof window.webkitAudioContext !== 'undefined');
  } catch (e2) { soundOK = false; }

  function ensureAudio() {
    if (!soundOK) return null;
    if (!audioCtx) {
      try {
        var AC = window.AudioContext || window.webkitAudioContext;
        audioCtx = new AC();
      } catch (e) { audioCtx = null; soundOK = false; }
    }
    if (audioCtx && audioCtx.state === 'suspended' && audioCtx.resume) {
      try { audioCtx.resume(); } catch (e3) { /* 무시 */ }
    }
    return audioCtx;
  }

  var activeVoices = 0;
  var MAX_VOICES = 7;   /* 동시에 울리는 소리의 상한 — 겹침으로 깨지지 않게 */

  function tone(freq, dur, type, vol, slideTo) {
    if (muted || !sfxOn || sfxVol <= 0 || !soundOK) return;
    if (activeVoices >= MAX_VOICES) return;
    var ac = ensureAudio();
    if (!ac) return;
    try {
      var outVol = (vol || 0.05) * sfxVol;
      if (outVol <= 0.0001) return;
      var t0 = ac.currentTime;
      var osc = ac.createOscillator();
      var gain = ac.createGain();
      osc.type = type || 'square';
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(Math.min(1, outVol), t0 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain);
      gain.connect(ac.destination);
      activeVoices++;
      osc.onended = function () { activeVoices = Math.max(0, activeVoices - 1); };
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch (e4) { /* 조용히 무시 */ }
  }

  /* v2.3.1: 고양이 하악질 '캬아악' — Web Audio 화이트 노이즈 버퍼에
     하이패스·밴드패스 필터와 피치 하강 스윕(필터 중심주파수 + 낮은 톱니파)을
     겹쳐 8비트 하악질을 만든다. sfxOn·sfxVol·muted 설정을 그대로 따른다. */
  function hissSound() {
    if (muted || !sfxOn || sfxVol <= 0 || !soundOK) return;
    if (activeVoices >= MAX_VOICES) return;
    var ac = ensureAudio();
    if (!ac) return;
    try {
      var dur = 0.62;
      var sr = ac.sampleRate || 44100;
      var len = Math.max(1, Math.floor(sr * dur));
      var buf = ac.createBuffer(1, len, sr);
      var d = buf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;   /* 화이트 노이즈 */
      var t0 = ac.currentTime;
      var src = ac.createBufferSource();
      src.buffer = buf;
      /* 하이패스 — 날카로운 숨소리가 쏴아 올라간다 */
      var hp = ac.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(1400, t0);
      hp.frequency.exponentialRampToValueAtTime(2800, t0 + dur * 0.55);
      /* 밴드패스 — 중심주파수를 높은 곳에서 낮게 하강 스윕 */
      var bp = ac.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.setValueAtTime(1.8, t0);
      bp.frequency.setValueAtTime(3600, t0);
      bp.frequency.exponentialRampToValueAtTime(760, t0 + dur);
      var nGain = ac.createGain();
      var peak = Math.min(1, 0.17 * sfxVol);
      nGain.gain.setValueAtTime(0.0001, t0);
      nGain.gain.exponentialRampToValueAtTime(peak, t0 + 0.025);
      nGain.gain.exponentialRampToValueAtTime(Math.max(0.0001, peak * 0.55), t0 + 0.18);
      nGain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(hp);
      hp.connect(bp);
      bp.connect(nGain);
      nGain.connect(ac.destination);
      /* 낮은 톱니파의 피치 하강 — '캬아악'의 울림 */
      var osc = ac.createOscillator();
      var oGain = ac.createGain();
      var oPeak = Math.min(1, 0.055 * sfxVol);
      oGain.gain.setValueAtTime(0.0001, t0);
      oGain.gain.exponentialRampToValueAtTime(oPeak, t0 + 0.02);
      oGain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur * 0.85);
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(620, t0);
      osc.frequency.exponentialRampToValueAtTime(180, t0 + dur * 0.85);
      osc.connect(oGain);
      oGain.connect(ac.destination);
      activeVoices++;
      src.onended = function () { activeVoices = Math.max(0, activeVoices - 1); };
      src.start(t0);
      src.stop(t0 + dur + 0.02);
      osc.start(t0);
      osc.stop(t0 + dur * 0.85 + 0.02);
    } catch (e) { /* 조용히 무시 */ }
  }

  var lastSfx = {};
  var sfxCount = {};
  /* 이름마다 최소 간격 — 반복 재생으로 소리가 뭉개지지 않게 */
  var SFX_GAP = {
    shoot: 60, nom: 110, poof: 90, pop: 80, pick: 70,
    hurt: 200, level: 380, warn: 1200, boss: 600, balloon: 600,
    gameover: 600, start: 300, select: 90,
    bossdown: 700, reward: 500, rewardHeart: 350,
    feed: 160, unlock: 600, deny: 200,
    uiPop: 45, coin: 260, buy: 260, hiss: 420,
    stamp: 500, leave: 600, alarm: 500, work: 600
  };

  function sfx(name) {
    if (muted || !sfxOn || sfxVol <= 0) return;
    var t = nowMs();
    var gap = SFX_GAP[name] || 34;
    if (lastSfx[name] && t - lastSfx[name] < gap) return;
    lastSfx[name] = t;
    sfxCount[name] = (sfxCount[name] || 0) + 1;
    if (!soundOK) return;
    switch (name) {
      case 'shoot': tone(rand(680, 760), 0.05, 'square', 0.022, 900); break;
      case 'nom': tone(rand(420, 470), 0.07, 'triangle', 0.05, 620); break;
      case 'poof': tone(760, 0.13, 'square', 0.045, 380); break;
      case 'pop': tone(980, 0.09, 'square', 0.04, 1300); break;
      case 'pick': tone(1180, 0.045, 'square', 0.02, 1500); break;
      case 'hurt': tone(180, 0.2, 'sawtooth', 0.07, 90); break;
      case 'level': tone(520, 0.09, 'square', 0.05, 660); setTimeout(function () { tone(780, 0.12, 'square', 0.05, 1040); }, 90); break;
      case 'warn': tone(300, 0.16, 'square', 0.06, 300); setTimeout(function () { tone(300, 0.16, 'square', 0.06, 300); }, 200); break;
      case 'boss': tone(120, 0.5, 'sawtooth', 0.08, 70); break;
      case 'balloon': tone(420, 0.5, 'sine', 0.06, 1500); break;
      case 'gameover': tone(400, 0.3, 'triangle', 0.06, 260); setTimeout(function () { tone(260, 0.45, 'triangle', 0.06, 140); }, 260); break;
      case 'start': tone(520, 0.08, 'square', 0.05, 800); break;
      case 'select': tone(880, 0.05, 'square', 0.035, 1100); break;
      /* 보스 처치 — 풍선이 되어 날아가며 짧은 팡파레 */
      case 'bossdown':
        tone(300, 0.22, 'triangle', 0.06, 460);
        setTimeout(function () { tone(660, 0.10, 'square', 0.05, 700); }, 90);
        setTimeout(function () { tone(880, 0.10, 'square', 0.05, 940); }, 175);
        setTimeout(function () { tone(1320, 0.16, 'triangle', 0.045, 1170); }, 260);
        break;
      /* 특별 보상 획득 — 반짝이는 종소리 */
      case 'reward':
        tone(1046, 0.08, 'square', 0.045, 1175);
        setTimeout(function () { tone(1568, 0.14, 'triangle', 0.04, 1760); }, 80);
        break;
      case 'rewardHeart':
        tone(1318, 0.06, 'triangle', 0.045, 1568);
        setTimeout(function () { tone(2093, 0.10, 'sine', 0.035, 2349); }, 60);
        break;
      /* 사료 먹이기 — 냠냠 두 음 */
      case 'feed':
        tone(520, 0.07, 'triangle', 0.05, 660);
        setTimeout(function () { tone(700, 0.09, 'triangle', 0.05, 880); }, 70);
        break;
      /* 시바견 언락 — 올라가는 팡파레 */
      case 'unlock':
        tone(523, 0.09, 'square', 0.05, 659);
        setTimeout(function () { tone(659, 0.09, 'square', 0.05, 784); }, 90);
        setTimeout(function () { tone(784, 0.09, 'square', 0.05, 1046); }, 180);
        setTimeout(function () { tone(1046, 0.18, 'triangle', 0.05, 1318); }, 270);
        break;
      /* 상점 — 코인 부족 (낮게 뚝 떨어지는 소리) */
      case 'deny':
        tone(220, 0.12, 'square', 0.045, 150);
        break;
      /* v2.3.1 타이틀 UI — 귀여운 '뽀용!' (부드럽게 부풀어 오르는 두 음) */
      case 'uiPop':
        tone(520, 0.07, 'sine', 0.06, 900);
        setTimeout(function () { tone(960, 0.075, 'triangle', 0.045, 1300); }, 45);
        break;
      /* v2.3.1 상점 구매 성공 — 경쾌한 '짤랑!' 금속성 고음 3연타 */
      case 'coin':
      case 'buy':
        tone(1318, 0.055, 'square', 0.05, 1318);
        setTimeout(function () { tone(1760, 0.055, 'square', 0.045, 1760); }, 55);
        setTimeout(function () { tone(2349, 0.14, 'triangle', 0.06, 2637); }, 110);
        break;
      /* v2.3.1 상인 이스터에그 — 고양이 '캬아악' 하악질 */
      case 'hiss':
        hissSound();
        break;
      /* v2.4 1단계 — 묵직한 도장 '쾅!' */
      case 'stamp':
        tone(170, 0.12, 'square', 0.11, 70);
        setTimeout(function () { tone(74, 0.36, 'sawtooth', 0.1, 42); }, 42);
        setTimeout(function () { tone(1046, 0.09, 'triangle', 0.04, 1396); }, 230);
        break;
      /* v2.4 2단계 — 빈 바구니 들고 룰루랄라 퇴근길 */
      case 'leave':
        tone(523, 0.11, 'triangle', 0.055, 523);
        setTimeout(function () { tone(659, 0.11, 'triangle', 0.055, 659); }, 115);
        setTimeout(function () { tone(784, 0.11, 'triangle', 0.055, 784); }, 230);
        setTimeout(function () { tone(659, 0.11, 'triangle', 0.05, 659); }, 345);
        setTimeout(function () { tone(784, 0.11, 'square', 0.045, 784); }, 460);
        setTimeout(function () { tone(1046, 0.2, 'triangle', 0.055, 1046); }, 575);
        break;
      /* v2.4 3단계 — 따르릉 따르릉 자명종 */
      case 'alarm':
        tone(1046, 0.07, 'square', 0.055, 1046);
        setTimeout(function () { tone(1318, 0.07, 'square', 0.05, 1318); }, 78);
        setTimeout(function () { tone(1046, 0.07, 'square', 0.055, 1046); }, 156);
        setTimeout(function () { tone(1318, 0.07, 'square', 0.05, 1318); }, 234);
        setTimeout(function () { tone(1046, 0.07, 'square', 0.055, 1046); }, 312);
        setTimeout(function () { tone(1568, 0.13, 'triangle', 0.045, 1568); }, 390);
        break;
      /* v2.4 3단계 — 경쾌한 출근 팡파레 */
      case 'work':
        tone(523, 0.09, 'square', 0.05, 523);
        setTimeout(function () { tone(659, 0.09, 'square', 0.05, 659); }, 95);
        setTimeout(function () { tone(784, 0.09, 'square', 0.05, 784); }, 190);
        setTimeout(function () { tone(1046, 0.22, 'triangle', 0.06, 1046); }, 285);
        setTimeout(function () { tone(784, 0.1, 'triangle', 0.05, 784); }, 385);
        setTimeout(function () { tone(1046, 0.26, 'triangle', 0.06, 1318); }, 480);
        break;
    }
  }

  /* ═══════════ 배경음악 (bgm.mp3 루프) ═══════════ */
  var bgmEl = null, bgmOn = true, bgmVol = 0.45;

  function bgmInit() {
    bgmEl = $('bgm');
    bgmOn = loadStr(KEY.bgmOn, '1') !== '0';
    bgmVol = clamp(loadNum(KEY.bgmVol, 45) / 100, 0, 1);
    if (bgmEl) {
      try { bgmEl.loop = true; } catch (e) { /* 무시 */ }
    }
    bgmApply();
    updateBgmUi();
  }

  /* 음소거·켜기·음량을 한 번에 오디오 엘리먼트에 반영 */
  function bgmApply() {
    if (!bgmEl) return;
    try {
      bgmEl.muted = muted || !bgmOn;
      bgmEl.volume = bgmVol;
    } catch (e) { /* 무시 */ }
    if ((muted || !bgmOn) && typeof bgmEl.pause === 'function') {
      try { bgmEl.pause(); } catch (e2) { /* 무시 */ }
    }
  }

  function bgmPlay() {
    if (!bgmEl || typeof bgmEl.play !== 'function') return;
    if (muted || !bgmOn) return;
    try {
      var p = bgmEl.play();
      if (p && typeof p.catch === 'function') p.catch(function () { /* 자동재생 차단—다음 탭에 재시도 */ });
    } catch (e) { /* 무시 */ }
  }

  function bgmStop() {
    if (!bgmEl || typeof bgmEl.pause !== 'function') return;
    try { bgmEl.pause(); } catch (e) { /* 무시 */ }
    try { bgmEl.currentTime = 0; } catch (e2) { /* 무시 */ }
  }

  function bgmRestart() {
    if (!bgmEl) return;
    try { bgmEl.currentTime = 0; } catch (e) { /* 무시 */ }
    bgmPlay();
  }

  function toggleBgm() {
    bgmOn = !bgmOn;
    saveStr(KEY.bgmOn, bgmOn ? '1' : '0');
    bgmApply();
    updateBgmUi();
    if (bgmOn && (G.mode === 'playing' || G.mode === 'levelup' || G.mode === 'paused')) bgmPlay();
    sfx('select');
  }

  function setBgmVolume(v) {
    bgmVol = clamp(v, 0, 1);
    saveNum(KEY.bgmVol, Math.round(bgmVol * 100));
    bgmApply();
    updateBgmUi();   /* v2.3: 끄지 않아도 퍼센트 숫자가 슬라이더 움직임에 즉시 갱신 */
  }

  function updateBgmUi() {
    var b = $('bgmToggleBtn');
    if (b) {
      var t = $('bgmToggleText');
      if (t) t.textContent = bgmOn ? '음악 켜짐' : '음악 꺼짐';
      b.classList.toggle('is-off', !bgmOn);
      b.setAttribute('aria-pressed', bgmOn ? 'true' : 'false');
    }
    var s = $('bgmVol');
    if (s) s.value = String(Math.round(bgmVol * 100));
    var n = $('bgmVolNum');
    if (n) n.textContent = Math.round(bgmVol * 100) + '%';
  }

  /* ═══════════ 효과음(SFX) 음량 · 음소거 ═══════════ */
  function sfxInit() {
    sfxOn = loadStr(KEY.sfxOn, '1') !== '0';
    sfxVol = clamp(loadNum(KEY.sfxVol, 100) / 100, 0, 1);
    updateSfxUi();
  }

  function toggleSfx() {
    sfxOn = !sfxOn;
    saveStr(KEY.sfxOn, sfxOn ? '1' : '0');
    updateSfxUi();
    if (sfxOn && sfxVol > 0) sfx('select');
  }

  function setSfxVolume(v) {
    sfxVol = clamp(v, 0, 1);
    saveNum(KEY.sfxVol, Math.round(sfxVol * 100));
    updateSfxUi();
  }

  function updateSfxUi() {
    var b = $('sfxToggleBtn');
    if (b) {
      var t = $('sfxToggleText');
      if (t) t.textContent = sfxOn ? '효과음 켜짐' : '효과음 꺼짐';
      b.classList.toggle('is-off', !sfxOn);
      b.setAttribute('aria-pressed', sfxOn ? 'true' : 'false');
    }
    var s = $('sfxVol');
    if (s) s.value = String(Math.round(sfxVol * 100));
    var n = $('sfxVolNum');
    if (n) n.textContent = Math.round(sfxVol * 100) + '%';
  }

  /* ═══════════ 게임 배속 (최대 3배속) ═══════════ */
  var SPEEDS = [1, 1.5, 2, 3];
  var speedIdx = 0, gameSpeed = 1;   /* 기본 1배속, 페이지를 새로 열면 다시 1배속 */

  function speedLabel(mul) { return String(mul) + '×'; }

  function updateSpeedUi() {
    var locked = speedLocked();
    if (locked) { gameSpeed = 1; speedIdx = 0; }   /* 미구매 상태: 1× 고정 */
    var b = $('speedBtn');
    if (b) {
      var bt = $('speedBtnText');
      if (bt) bt.textContent = locked ? '1×' : speedLabel(gameSpeed);
      var bl = $('speedBtnLock');
      if (bl) bl.hidden = !locked;
      b.classList.toggle('is-fast', !locked && gameSpeed > 1);
      b.classList.toggle('is-locked', locked);
      b.setAttribute('aria-label', locked ? '게임 배속 잠금 — 상점에서 해금 가능' : ('게임 배속 바꾸기 (지금 ' + speedLabel(gameSpeed) + ')'));
      b.setAttribute('title', locked ? '게임 배속 잠금 — 상점에서 해금 가능' : ('게임 배속 ' + speedLabel(gameSpeed) + ' (누르면 다음 배속 · T)'));
    }
    var segs = document.querySelectorAll('.speed-seg');
    for (var i = 0; i < segs.length; i++) {
      var v = Number(segs[i].getAttribute('data-speed'));
      var isOne = Math.abs(v - 1) < 0.001;
      var segLocked = locked && !isOne;
      var on = locked ? isOne : (Math.abs(v - gameSpeed) < 0.001);
      segs[i].classList.toggle('is-on', on);
      segs[i].classList.toggle('is-locked', segLocked);
      var st = segs[i].querySelector('span');
      if (st) st.textContent = speedLabel(v);
      var sl = segs[i].querySelector('canvas.seg-lock');
      if (sl) sl.hidden = !segLocked;
      segs[i].setAttribute('aria-pressed', on ? 'true' : 'false');
      segs[i].setAttribute('aria-label', segLocked ? (speedLabel(v) + ' 잠금 — 상점에서 해금 가능') : ('게임 배속 ' + speedLabel(v)));
    }
  }

  function setSpeedIndex(i) {
    if (speedLocked()) { toast('상점에서 해금 가능!'); return; }
    speedIdx = ((i % SPEEDS.length) + SPEEDS.length) % SPEEDS.length;
    gameSpeed = SPEEDS[speedIdx];
    updateSpeedUi();
    sfx('select');
  }

  function setSpeed(mul) {
    if (speedLocked()) { toast('상점에서 해금 가능!'); return; }
    var idx = SPEEDS.indexOf(Number(mul));
    if (idx < 0) return;   /* 목록에 없는 배속은 무시 (최대 3배속) */
    setSpeedIndex(idx);
  }

  function cycleSpeed() { setSpeedIndex(speedIdx + 1); }

  /* ═══════════ 저장 ═══════════ */
  var KEY = {
    bestTime: 'ss_best_time',
    bestFed: 'ss_best_fed',
    bestScore: 'ss_best_score',
    totalFed: 'ss_total_fed',
    runs: 'ss_runs',
    muted: 'ss_muted',
    char: 'ss_char',
    bgmOn: 'ss_bgm_on',
    bgmVol: 'ss_bgm_vol',
    map: 'ss_mmap',
    coins: 'ss_paw_coins',
    dogUnlock: 'ss_dog_unlock',
    fullCat: 'ss_full_cat',
    fullDog: 'ss_full_dog',
    sfxOn: 'ss_sfx_on',
    sfxVol: 'ss_sfx_vol',
    shopSpeed: 'ss_shop_speed',
    shopMap: 'ss_shop_map'
  };
  function loadNum(k, d) {
    try {
      var v = window.localStorage.getItem(k);
      if (v === null || v === undefined || v === '') return d;
      var n = Number(v);
      return isNaN(n) ? d : n;
    } catch (e) { return d; }
  }
  function saveNum(k, v) {
    try { window.localStorage.setItem(k, String(v)); } catch (e) { /* 저장 실패 무시 */ }
  }
  function loadStr(k, d) {
    try { var v = window.localStorage.getItem(k); return v === null || v === undefined ? d : v; } catch (e) { return d; }
  }
  function saveStr(k, v) {
    try { window.localStorage.setItem(k, v); } catch (e) { /* 저장 실패 무시 */ }
  }

  /* ═══════════ 메타 재화 · 돌보기 (발바닥 코인 / 포만감) ═══════════ */
  var MAX_FULL = 5;           /* 포만감 최대 칸수 */
  var FEED_COST = 15;         /* 사료 1개 = 15 발바닥 코인 */
  var DOG_UNLOCK_COST = 100;  /* 시바견 언락 = 100 발바닥 코인 */
  var COIN_PER_FED = 100;     /* 배부른 친구 100마리당 1코인 */
  var COIN_PER_BOSS = 15;     /* 보스 처치 1마리당 15코인 */
  var EARLY_END_SEC = 15;     /* 이 시간 안에 여기까지만 하면 포만감 미소모 */
  /* v2.4: 한 판 30분 제한 + 30분 완주 클리어 엔딩 */
  var RUN_LIMIT_SEC = 1800;      /* 30:00 도달 시 게임오버 대신 클리어 엔딩 */
  var CLEAR_BONUS_COINS = 50;    /* 30분 완주 보너스 발바닥 코인 */
  var ENDING_STAGE1_SEC = 2.2;   /* 1단계 도장 연출 시간(클릭 시 즉시 2단계) */
  var ENDING_STAGE3_SEC = 2.4;   /* 3단계 다음 날 출근 컷신 길이(클릭 시 스킵) */

  /* 상점 아이템 (v2.2) — 산 것은 localStorage에 영구 저장 */
  var SHOP_ITEMS = {
    speed: {
      id: 'speed', name: '마법의 게임 배속', price: 300,
      desc: '시간을 비틀어 간식을 최대 3배 빠르게 던지는 비밀의 회중시계. 바쁜 집사나 성격 급한 냥멍이에게 안성맞춤이라옹.'
    },
    map: {
      id: 'map', name: '다 보여 지도', price: 200,
      desc: '골목길 배고픈 친구들 위치까지 손바닥 보듯 훤히 비추는 낡은 양피지. 길치라도 황금 간식 상자를 놓칠 일이 없다옹.'
    }
  };
  var SHOP_IDS = ['speed', 'map'];

  var meta = {
    coins: 0,
    dogUnlocked: false,
    fullness: { cat: MAX_FULL, dog: MAX_FULL },
    shop: { speed: false, map: false }
  };

  function hasShopItem(id) {
    return !!(meta.shop && meta.shop[id]);
  }
  function speedLocked() { return !hasShopItem('speed'); }
  function mapLocked() { return !hasShopItem('map'); }

  function clampFull(n) {
    n = Math.round(Number(n));
    if (isNaN(n)) return 0;
    return clamp(n, 0, MAX_FULL);
  }

  function loadMeta() {
    meta.coins = Math.max(0, Math.floor(loadNum(KEY.coins, 0)));
    meta.dogUnlocked = loadStr(KEY.dogUnlock, '0') === '1';
    /* 처음 실행할 때는 두 캐릭터 모두 포만감 5칸(최대)에서 시작한다 */
    meta.fullness.cat = clampFull(loadNum(KEY.fullCat, MAX_FULL));
    meta.fullness.dog = clampFull(loadNum(KEY.fullDog, MAX_FULL));
    meta.shop.speed = loadStr(KEY.shopSpeed, '0') === '1';
    meta.shop.map = loadStr(KEY.shopMap, '0') === '1';
  }

  function saveMeta() {
    saveNum(KEY.coins, meta.coins);
    saveStr(KEY.dogUnlock, meta.dogUnlocked ? '1' : '0');
    saveNum(KEY.fullCat, meta.fullness.cat);
    saveNum(KEY.fullDog, meta.fullness.dog);
    saveStr(KEY.shopSpeed, meta.shop.speed ? '1' : '0');
    saveStr(KEY.shopMap, meta.shop.map ? '1' : '0');
  }

  function fullnessOf(ch) {
    return clampFull(meta.fullness[ch === 'dog' ? 'dog' : 'cat']);
  }

  /* 포만감 → 간식 파워 배율: 1~5칸은 칸당 +5%, 0칸이면 -10% */
  function fullnessAtkMul(ch) {
    var f = fullnessOf(ch);
    return f <= 0 ? 0.90 : 1 + f * 0.05;
  }

  function atkModInfo(ch) {
    var f = fullnessOf(ch);
    if (f <= 0) return { text: '간식 파워 -10%', cls: 'is-down', full: 0 };
    return { text: '간식 파워 +' + (f * 5) + '%', cls: f >= MAX_FULL ? 'is-max' : 'is-up', full: f };
  }

  /* ═══════════ 스프라이트 그리기 ═══════════ */
  var SPR = window.SPR;

  function drawSpr(name, cx, cy, scale, flip, alpha) {
    var s = SPR[name];
    if (!s) return;
    var sc = scale || 1;
    var w = s.w * sc, h = s.h * sc;
    var dx = Math.round(cx - w / 2), dy = Math.round(cy - h / 2);
    var prevAlpha = ctx.globalAlpha;
    if (alpha !== undefined && alpha !== null) ctx.globalAlpha = alpha;
    if (flip) {
      ctx.save();
      ctx.translate(dx + w, dy);
      ctx.scale(-1, 1);
      ctx.drawImage(s.canvas, 0, 0, s.w, s.h, 0, 0, w, h);
      ctx.restore();
    } else {
      ctx.drawImage(s.canvas, 0, 0, s.w, s.h, dx, dy, w, h);
    }
    ctx.globalAlpha = prevAlpha;
  }

  /* 피격 시 하얗게 번쩍이는 도트 실루엣 캐시 */
  var whiteCache = {};
  function getWhiteSpr(name) {
    if (whiteCache[name]) return whiteCache[name];
    var s = SPR[name];
    if (!s) return null;
    var c = document.createElement('canvas');
    c.width = s.w; c.height = s.h;
    var g = c.getContext('2d');
    if (g) {
      g.imageSmoothingEnabled = false;
      g.drawImage(s.canvas, 0, 0);
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, s.w, s.h);
    }
    whiteCache[name] = { canvas: c, w: s.w, h: s.h };
    return whiteCache[name];
  }

  function drawSprWhite(name, cx, cy, scale, flip, alpha) {
    var s = getWhiteSpr(name);
    if (!s) return;
    var sc = scale || 1;
    var w = s.w * sc, h = s.h * sc;
    var dx = Math.round(cx - w / 2), dy = Math.round(cy - h / 2);
    var prevAlpha = ctx.globalAlpha;
    if (alpha !== undefined && alpha !== null) ctx.globalAlpha = alpha;
    if (flip) {
      ctx.save();
      ctx.translate(dx + w, dy);
      ctx.scale(-1, 1);
      ctx.drawImage(s.canvas, 0, 0, s.w, s.h, 0, 0, w, h);
      ctx.restore();
    } else {
      ctx.drawImage(s.canvas, 0, 0, s.w, s.h, dx, dy, w, h);
    }
    ctx.globalAlpha = prevAlpha;
  }

  function drawSprRot(name, cx, cy, scale, rot, alpha) {
    var s = SPR[name];
    if (!s) return;
    var sc = scale || 1;
    var w = s.w * sc, h = s.h * sc;
    var prevAlpha = ctx.globalAlpha;
    if (alpha !== undefined && alpha !== null) ctx.globalAlpha = alpha;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot || 0);
    ctx.drawImage(s.canvas, 0, 0, s.w, s.h, -w / 2, -h / 2, w, h);
    ctx.restore();
    ctx.globalAlpha = prevAlpha;
  }

  function px(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), w, h);
  }

  /* ═══════════ 게임 상태 ═══════════ */
  var G = {
    mode: 'title',      /* title | playing | levelup | paused | over | result | ending */
    t: 0,
    fed: 0,
    xpTotal: 0,
    score: 0,
    camX: 0,
    camY: 0,
    shake: 0,
    frame: 0,
    bossWarnT: 0,
    bossIndex: 0,
    nextBossAt: 35,
    spawnT: 0,
    hintT: 0,
    moved: false,
    bossKills: 0,       /* 이번 판에서 물리친 보스 수 (발바닥 코인 정산) */
    earlyEnd: false,    /* 15초 안에 '여기까지만 하기'로 마쳤는지 */
    settled: false,     /* 결과 화면 정산을 이미 했는지 */
    settleInfo: null
  };

  var player = null;
  var enemies = [];
  var bullets = [];
  var parts = [];
  var texts = [];
  var drops = [];
  var friends = [];
  var rewards = [];
  var boss = null;
  var uid = 1;

  var over = { t: 0, phase: 0, spawned: false, inflate: 0, done: false, name: '' };

  /* v2.4: 30분 완주 클리어 엔딩 상태
     stage 1 = 도장·포만감 피날레 / 2 = 노을 칼퇴근 컷신·정산 / 3 = 다음 날 출근 컷신 */
  var END = { stage: 0, t: 0, total: 0, hearts: [] };

  /* v2.5: 풀강 이후 보너스 — 30초 랜덤 버프 · 레벨업 랜덤 자동선택(한 판 단위) */
  var RUN_BUFF_SEC = 30;
  var RUN_BUFFS = {
    atk:    { id: 'atk',    name: '간식 파워 +40%', spr: 'crown',       desc: '모든 간식 파워가 40% 올라요!' },
    cd:     { id: 'cd',     name: '공격 속도 +40%', spr: 'churu',       desc: '간식을 던지는 속도가 40% 빨라져요!' },
    spd:    { id: 'spd',    name: '이동 속도 +35%', spr: 'potato',      desc: '발이 35% 빨라져요!' },
    magnet: { id: 'magnet', name: '자석 범위 +100%', spr: 'icon_collar', desc: '하트를 끌어오는 범위가 두 배로 넓어져요!' }
  };
  var RUN_BUFF_IDS = ['atk', 'cd', 'spd', 'magnet'];
  var runBuff = null;          /* { id, remain } — dt 기반이라 일시정지·레벨업 중에는 멈춘다 */
  var autoPickRun = false;     /* '내내' 랜덤 자동선택 — 새 판 시작·게임오버·엔딩에서 초기화 */
  var currentCards = [];       /* 지금 떠 있는 레벨업 선택지 */
  var hudBuffKey = '';

  /* ═══════════ 플레이어 ═══════════ */
  function makePlayer(ch) {
    var isDog = ch === 'dog';
    return {
      char: isDog ? 'dog' : 'cat',
      spr: isDog ? 'player_dog' : 'player_cat',
      balloon: isDog ? 'chubby_dog' : 'chubby_cat',
      chubbyName: isDog ? '돼멍이' : '돼냥이',
      x: 0, y: 0,
      vx: 0, vy: 0,
      hp: isDog ? 140 : 120, maxHp: isDog ? 140 : 120,
      baseHp: isDog ? 140 : 120,
      baseSpeed: isDog ? 44 : 49,
      baseMagnet: isDog ? 79 : 67,
      baseCdMul: isDog ? 1.0 : 0.85,
      invulnDur: isDog ? 1.25 : 1.35,
      magnet: isDog ? 79 : 67,
      dmgMul: 1,
      fullMul: fullnessAtkMul(isDog ? 'dog' : 'cat'),  /* 포만감에 따른 간식 파워 배율 */
      cdMul: isDog ? 1.0 : 0.85,
      projBonus: 0,
      invuln: 0,
      walk: 0,
      flip: false,
      level: 1,
      xp: 0,
      xpNeed: 13,
      weapons: isDog ? { gum: 1 } : { churu: 1 },
      passives: {},
      growth: { atk: 0, cd: 0, proj: 0, spd: 0 },
      fireT: {},
      squash: 0,
      hrBonus: 0
    };
  }

  function recomputePassives() {
    if (!player) return;
    var pouch = player.passives.pouch || 0;
    var collar = player.passives.collar || 0;
    var jelly = player.passives.jelly || 0;
    var bowl = player.passives.bowl || 0;
    var grow = player.growth || { atk: 0, cd: 0, proj: 0, spd: 0 };
    var newMax = (player.baseHp || 120) + pouch * 10 + bowl * 25;
    var ratio = player.maxHp > 0 ? player.hp / player.maxHp : 1;
    var gained = newMax - player.maxHp;
    player.maxHp = newMax;
    if (gained > 0) player.hp = Math.min(newMax, player.hp + gained);
    else player.hp = clamp(player.maxHp * ratio, 1, newMax);
    /* v2.5: 30초 랜덤 버프 배율 (종료·다른 버프로 교체 시 recomputePassives로 되돌린다) */
    var buffAtk = (runBuff && runBuff.id === 'atk') ? 1.40 : 1;
    var buffCd = (runBuff && runBuff.id === 'cd') ? (1 / 1.40) : 1;
    var buffSpd = (runBuff && runBuff.id === 'spd') ? 1.35 : 1;
    var buffMag = (runBuff && runBuff.id === 'magnet') ? 2.00 : 1;
    player.dmgMul = (1 + pouch * 0.14) * (1 + grow.atk * 0.10) * (player.fullMul || 1) * buffAtk;
    player.magnet = ((player.baseMagnet || 54) + collar * 10) * buffMag;
    player.speed = player.baseSpeed * (1 + jelly * 0.10 + grow.spd * 0.10) * buffSpd;
    player.cdMul = Math.max(0.32, (player.baseCdMul || 1) * Math.pow(0.9, grow.cd)) * buffCd;
    player.projBonus = grow.proj;
  }

  /* ═══════════ 무기 정의 ═══════════ */
  var WEAPONS = {
    churu: {
      name: '츄르 샷', spr: 'churu', max: 5,
      desc: function (lv) {
        if (lv === 0) return '멀리 있는 냥멍이에게 강한 한 방 츄르 저격! 잠깐 느려져요.';
        return '저격 간식 파워 ' + (Math.round((4 + lv * 1) * 10) / 10) + ' · 슬로우' + (lv >= 5 ? ' · 두 갈래' : (lv >= 4 ? ' · 관통' : ''));
      },
      cd: function (lv) { return Math.max(0.45, 0.88 - 0.08 * (lv - 1)) / WORLD_SPEED; },
      fire: function (lv) {
        var target = nearestTarget(player.x, player.y, 260);
        if (!target) return;
        var dx = target.x - player.x, dy = target.y - player.y;
        var base = Math.atan2(dy, dx);
        var n = (lv >= 5 ? 2 : 1) + player.projBonus;
        for (var i = 0; i < n; i++) {
          var ang = base + (n === 1 ? 0 : (i - (n - 1) / 2) * 0.12);
          bullets.push({
            kind: 'churu', spr: 'churu',
            x: player.x, y: player.y + 2,
            vx: Math.cos(ang) * 290 * WORLD_SPEED, vy: Math.sin(ang) * 290 * WORLD_SPEED,
            dmg: (4 + lv * 1) * player.dmgMul,
            r: 4, life: 1.5 / WORLD_SPEED, maxLife: 1.5 / WORLD_SPEED,
            pierce: lv >= 4 ? 1 : 0, hits: {}, rot: ang, spin: 0,
            slowDur: 1.25, kb: 18
          });
        }
        sfx('shoot');
      }
    },
    gum: {
      name: '개껌 부메랑', spr: 'gum', max: 5,
      desc: function (lv) {
        if (lv === 0) return '개껌을 던졌다가 되받아와요. 여러 번 맞힐 수 있어요.';
        return '개껌 간식 파워 ' + Math.round((1.875 + lv * 0.925) * 10) / 10 + ' · 왕복 관통';
      },
      cd: function (lv) { return (Math.max(0.6, 1.15 - 0.11 * (lv - 1)) / 0.75) / WORLD_SPEED; },
      fire: function (lv) {
        var target = nearestTarget(player.x, player.y, 240);
        var base = target ? Math.atan2(target.y - player.y, target.x - player.x) : (player.flip ? Math.PI : 0);
        var n = 1 + player.projBonus;
        for (var i = 0; i < n; i++) {
          var ang = base + (n === 1 ? 0 : (i - (n - 1) / 2) * 0.3);
          bullets.push({
            kind: 'gum', spr: 'gum',
            x: player.x, y: player.y,
            vx: Math.cos(ang) * 200 * WORLD_SPEED, vy: Math.sin(ang) * 200 * WORLD_SPEED,
            dmg: (1.875 + lv * 0.925) * player.dmgMul,
            r: 6, life: 3 / WORLD_SPEED, maxLife: 3 / WORLD_SPEED,
            pierce: 99, hits: {},
            rot: 0, spin: 9 * WORLD_SPEED,
            boomer: true, phase: 'out', travelled: 0, range: 66 + lv * 12, ox: player.x, oy: player.y,
            kb: 18
          });
        }
        sfx('shoot');
      }
    },
    cookie: {
      name: '연어 쿠키 산탄', spr: 'cookie', max: 5,
      desc: function (lv) {
        if (lv === 0) return '연어 쿠키를 부채꼴로 흩뿌려요. 가까운 적에게 강해요.';
        return (2 + lv) + '발 산탄 · 간식 파워 ' + Math.round((1.15 + lv * 0.45) * 10) / 10;
      },
      cd: function (lv) { return (Math.max(0.5, 0.95 - 0.08 * (lv - 1)) / 0.7) / WORLD_SPEED; },
      fire: function (lv) {
        var target = nearestTarget(player.x, player.y, 180);
        var base = target ? Math.atan2(target.y - player.y, target.x - player.x) : (player.flip ? Math.PI : 0);
        var n = 2 + lv + player.projBonus;
        var spread = 0.85 + player.projBonus * 0.14;
        for (var i = 0; i < n; i++) {
          var ang = base + (i - (n - 1) / 2) * (spread / Math.max(1, n - 1));
          bullets.push({
            kind: 'cookie', spr: 'cookie',
            x: player.x, y: player.y,
            vx: Math.cos(ang) * 175 * WORLD_SPEED, vy: Math.sin(ang) * 175 * WORLD_SPEED,
            dmg: (1.15 + lv * 0.45) * player.dmgMul,
            r: 5, life: 0.5 / WORLD_SPEED, maxLife: 0.5 / WORLD_SPEED,
            pierce: 1, hits: {}, rot: rand(TAU), spin: 6 * WORLD_SPEED,
            kb: 24
          });
        }
        sfx('shoot');
      }
    },
    potato: {
      name: '고구마 말랭이 오라', spr: 'potato', max: 5,
      desc: function (lv) {
        if (lv === 0) return '고구마 향으로 주변을 밀어내고 3초간 잔향 피해를 줘요.';
        return '범위 ' + Math.round(30 + lv * 6) + ' · 간식 파워 ' + Math.round((1 + lv * 0.6) * 10) / 10 + ' · 잔향 도트(3초)';
      },
      cd: function (lv) { return Math.max(0.55, 1.25 - 0.11 * lv) / WORLD_SPEED; },
      fire: function (lv) {
        var R = 30 + lv * 6 + player.projBonus * 5;
        var dmg = (1 + lv * 0.6) * player.dmgMul;
        var kbForce = 46 + lv * 6;
        parts.push({ k: 'ring', x: player.x, y: player.y, r: 6, rMax: R, life: 0.45, maxLife: 0.45, color: '#ffcf5c' });
        parts.push({ k: 'ring', x: player.x, y: player.y, r: 3, rMax: R * 0.78, life: 0.52, maxLife: 0.52, color: '#ffb3c7' });
        for (var w = 0; w < 7; w++) {
          var wa = rand(TAU);
          parts.push({
            k: 'warm',
            x: player.x + Math.cos(wa) * R * rand(0.55, 0.98),
            y: player.y + Math.sin(wa) * R * rand(0.55, 0.98),
            vx: Math.cos(wa) * 10,
            vy: Math.sin(wa) * 10 - 12,
            life: 0.6, maxLife: 0.6
          });
        }
        for (var i = 0; i < enemies.length; i++) {
          var e = enemies[i];
          if (e.state !== 'walk') continue;
          if (dist2(e.x, e.y, player.x, player.y) < R * R) {
            var kdx = e.x - player.x, kdy = e.y - player.y;
            var kd = Math.sqrt(kdx * kdx + kdy * kdy) || 1;
            damageEnemy(e, dmg, (kdx / kd) * kbForce, (kdy / kd) * kbForce, 0);
            /* 잔향 도트딜 (중첩 불가): 3초간 간식 파워의 30% × 2회 */
            if (e.state === 'walk' && !(e.dotTicks > 0)) {
              e.dotDmg = dmg * 0.30;
              e.dotTicks = 2;
              e.dotTimer = 1.5;
            }
          }
        }
        if (boss && boss.state === 'walk' && dist2(boss.x, boss.y, player.x, player.y) < (R + boss.r) * (R + boss.r)) {
          damageBoss(dmg, 0);
          if (boss && boss.state === 'walk' && !(boss.dotTicks > 0)) {
            boss.dotDmg = dmg * 0.30;
            boss.dotTicks = 2;
            boss.dotTimer = 1.5;
          }
        }
        sfx('nom');
      }
    },
    tuna: {
      name: '참치캔 폭탄', spr: 'tuna', max: 5,
      desc: function (lv) {
        if (lv === 0) return '참치캔을 통통 던져 터뜨려요. 한 번에 여러 마리를 배불려요.';
        return '폭발 범위 ' + Math.round(28 + lv * 4) + ' · 간식 파워 ' + Math.round((3.5 + lv * 2.5) * 10) / 10;
      },
      cd: function (lv) { return Math.max(1.5, 2.6 - 0.22 * lv) / WORLD_SPEED; },
      fire: function (lv) {
        var n = 1 + player.projBonus;
        for (var i = 0; i < n; i++) {
          var target = nearestTarget(player.x, player.y, 150);
          var tx, ty;
          if (target) { tx = target.x + rand(-6 - i * 8, 6 + i * 8); ty = target.y + rand(-6 - i * 6, 6 + i * 6); }
          else { tx = player.x + rand(-40, 40); ty = player.y + rand(-40, 40); }
          var tunaDur = 0.48 / WORLD_SPEED;
          bullets.push({
            kind: 'tuna', spr: 'tuna',
            x: player.x, y: player.y, sx: player.x, sy: player.y,
            tx: tx, ty: ty, t: 0, dur: tunaDur,
            dmg: (3.5 + lv * 2.5) * player.dmgMul,
            radius: 28 + lv * 4,
            r: 5, life: tunaDur, maxLife: tunaDur,
            pierce: 0, hits: {}, rot: 0, spin: 8 * WORLD_SPEED, arc: true, z: 0
          });
        }
        sfx('shoot');
      }
    }
  };

  var PASSIVES = {
    pouch: {
      name: '간식 주머니', spr: 'icon_pouch', max: 4,
      desc: function (lv) { return '모든 간식 파워 +14%, 최대 체력 +10'; }
    },
    collar: {
      name: '자석 목줄', spr: 'icon_collar', max: 3,
      desc: function (lv) { return '하트를 끌어오는 범위가 넓어져요 (+10)'; }
    },
    jelly: {
      name: '발바닥 젤리', spr: 'icon_jelly', max: 3,
      desc: function (lv) { return '이동 속도 +10%'; }
    },
    bowl: {
      name: '커다란 밥그릇', spr: 'icon_bowl', max: 3,
      desc: function (lv) { return '최대 체력 +25 (지금 바로 회복)'; }
    }
  };

  function nearestTarget(x, y, maxD) {
    var best = null, bd = maxD * maxD;
    var i, d;
    for (i = 0; i < enemies.length; i++) {
      var e = enemies[i];
      if (e.state !== 'walk') continue;
      d = dist2(x, y, e.x, e.y);
      if (d < bd) { bd = d; best = e; }
    }
    if (boss && boss.state === 'walk') {
      var db = dist2(x, y, boss.x, boss.y);
      if (db < bd) { bd = db; best = boss; }
    }
    return best;
  }

  /* ═══════════ 적 정의 ═══════════ */
  var MOB_KINDS = [
    { id: 'cheese', spr: 'cat_cheese', spd: 38, need: 2, dmg: 7, r: 5, xp: 1, w: 1.0, minT: 0 },
    { id: 'black', spr: 'cat_black', spd: 46, need: 2, dmg: 8, r: 5, xp: 1, w: 0.85, minT: 8 },
    { id: 'shiba', spr: 'dog_shiba', spd: 42, need: 3, dmg: 9, r: 5.5, xp: 1, w: 0.9, minT: 20 },
    { id: 'maltese', spr: 'dog_maltese', spd: 54, need: 2, dmg: 6, r: 4.5, xp: 1, w: 0.85, minT: 32 },
    { id: 'grey', spr: 'cat_grey', spd: 30, need: 5, dmg: 13, r: 7, xp: 2, w: 0.45, minT: 55 }
  ];

  var BOSS_KINDS = [
    { spr: 'boss_cat', pal: 'cat', label: '치즈냥', balloon: 'balloon_cat' },
    { spr: 'boss_dog', pal: 'dog', label: '시바', balloon: 'balloon_dog' },
    { spr: 'boss_cat', pal: 'cat', label: '검은냥', balloon: 'balloon_cat' },
    { spr: 'boss_dog', pal: 'dog', label: '말티즈', balloon: 'balloon_dog' }
  ];

  /* 25분(1500초)에 걸쳐 초반 템포는 완만하게, 후반은 점점 뜨겁게 */
  var MAX_TEMPO_T = 1500;
  function tempoProgress() { return clamp(G.t / MAX_TEMPO_T, 0, 1); }

  function spawnEnemy() {
    var kinds = [], total = 0, i;
    for (i = 0; i < MOB_KINDS.length; i++) {
      if (G.t >= MOB_KINDS[i].minT) {
        kinds.push(MOB_KINDS[i]);
        total += MOB_KINDS[i].w;
      }
    }
    var r = rand(total), acc = 0, kind = kinds[0];
    for (i = 0; i < kinds.length; i++) {
      acc += kinds[i].w;
      if (r <= acc) { kind = kinds[i]; break; }
    }
    var side = randi(0, 3);
    var sx0, sy0;
    if (side === 0) { sx0 = player.x + rand(-VW / 2 - 12, VW / 2 + 12); sy0 = player.y - VH / 2 - rand(10, 30); }
    else if (side === 1) { sx0 = player.x + rand(-VW / 2 - 12, VW / 2 + 12); sy0 = player.y + VH / 2 + rand(10, 30); }
    else if (side === 2) { sx0 = player.x - VW / 2 - rand(10, 30); sy0 = player.y + rand(-VH / 2 - 10, VH / 2 + 10); }
    else { sx0 = player.x + VW / 2 + rand(10, 30); sy0 = player.y + rand(-VH / 2 - 10, VH / 2 + 10); }
    sx0 = clamp(sx0, -ARENA + 8, ARENA - 8);
    sy0 = clamp(sy0, -ARENA + 8, ARENA - 8);
    var p = tempoProgress();
    /* 기본 잡몹 시작 체력 5~7 랜덤, 이후 25분에 걸쳐 서서히 증가 */
    var baseRoll = 5 + Math.random() * 2;
    var kindScale = kind.id === 'grey' ? 1.85 : (kind.id === 'shiba' ? 1.25 : 1);
    var hpGrow = 1 + 2.8 * p + 1.4 * p * p;
    var spdGrow = 0.78 + 0.77 * p;
    enemies.push({
      id: uid++,
      kind: kind.id,
      spr: kind.spr,
      x: sx0,
      y: sy0,
      spd: kind.spd * spdGrow * WORLD_SPEED * (0.9 + Math.random() * 0.2),
      need: Math.round(baseRoll * kindScale * hpGrow * 10) / 10,
      fed: 0,
      dmg: kind.dmg,
      r: kind.r,
      xp: kind.xp,
      state: 'walk',
      st: 0,
      bob: rand(TAU),
      flip: false,
      squash: 0,
      flashT: 0,
      slowT: 0,
      kx: 0,
      ky: 0,
      pose: 'loaf',
      wob: rand(TAU)
    });
  }

  function spawnBoss() {
    G.bossIndex++;
    var def = BOSS_KINDS[(G.bossIndex - 1) % BOSS_KINDS.length];
    var radius = 12 + G.bossIndex * 2;
    var bp = tempoProgress();
    var bSpdGrow = 0.78 + 0.77 * bp;
    boss = {
      id: uid++,
      spr: def.spr,
      balloon: def.balloon,
      name: '거대 ' + def.label + ' 대장',
      x: clamp(player.x + rand(-24, 24), -ARENA + 30, ARENA - 30),
      y: clamp(player.y - VH * 0.42 - 24, -ARENA + 30, ARENA - 30),
      feed: 0,
      need: 26 + 20 * G.bossIndex,
      spd: 42 * bSpdGrow * WORLD_SPEED,
      dmg: 16,
      r: radius,
      state: 'walk',
      st: 0,
      bob: 0,
      flip: false,
      squash: 0,
      flashT: 0,
      slowT: 0,
      seen: 0
    };
    G.shake = 7;
    sfx('boss');
    texts.push({ x: boss.x, y: boss.y - 30, txt: '등장!', life: 1.2, maxLife: 1.2, color: '#ff5f8d', size: 10, vy: -14 });
    $('bossName').textContent = boss.name;
  }

  /* ═══════════ 간식 파워 / 배부름 ═══════════ */
  function fmtDmg(v) {
    if (v >= 10) return String(Math.round(v));
    var r = Math.round(v * 10) / 10;
    return String(r);
  }

  function pushDmgText(x, y, dmg, big) {
    texts.push({
      k: 'dmg',
      x: x + rand(-4, 4),
      y: y,
      txt: fmtDmg(dmg),
      life: 0.55,
      maxLife: 0.55,
      color: '#ff6fa5',
      stroke: '#fff7fa',
      size: big ? 8 : 7,
      vy: -20
    });
  }

  function damageEnemy(e, dmg, kx, ky, slowDur) {
    if (e.state !== 'walk') return;
    e.fed += dmg;
    e.squash = 0.16;
    e.flashT = 0.11;
    if (kx || ky) {
      e.kx = clamp((e.kx || 0) + (kx || 0), -90, 90);
      e.ky = clamp((e.ky || 0) + (ky || 0), -90, 90);
    }
    if (slowDur > 0) e.slowT = Math.max(e.slowT || 0, slowDur);
    pushDmgText(e.x, e.y - 10, dmg, false);
    if (Math.random() < 0.25) {
      texts.push({ x: e.x + rand(-5, 5), y: e.y - 18, txt: pick(['냠!', '냠냠']), life: 0.42, maxLife: 0.42, color: '#c96a8a', size: 6, vy: -14 });
    }
    if (e.fed >= e.need) satisfyEnemy(e);
  }

  function dropEnemyHearts(e) {
    if (e.dropped) return;
    e.dropped = true;
    var n = e.xp;
    /* 5분 이전에는 큰 하트 보너스 0%, 이후 25분까지 완만하게 최대 25% */
    var xpP = clamp((G.t - 300) / 1200, 0, 1);
    for (var i = 0; i < n; i++) {
      drops.push({
        x: e.x + rand(-4, 4), y: e.y + rand(-3, 3),
        vx: rand(-26, 26), vy: rand(-34, -8),
        t: 0, big: xpP > 0 && Math.random() < xpP * 0.25, mag: false
      });
    }
  }

  function satisfyEnemy(e) {
    e.state = 'happy';
    e.st = 0;
    e.pose = Math.random() < 0.5 ? 'loaf' : 'sleep';
    dropEnemyHearts(e);
    sfx('nom');
  }

  function poofEnemy(e) {
    G.fed++;
    parts.push({ k: 'poof', x: e.x, y: e.y, r: 3, rMax: 14, life: 0.4, maxLife: 0.4 });
    parts.push({ k: 'ring', x: e.x, y: e.y, r: 2, rMax: 16, life: 0.35, maxLife: 0.35, color: '#ffffff' });
    texts.push({ x: e.x, y: e.y - 14, txt: '뿅!', life: 0.6, maxLife: 0.6, color: '#ff5f8d', size: 9, vy: -16 });
    if (!e.dropped) dropEnemyHearts(e);
    sfx('pop');
  }

  function satisfyBoss() {
    if (!boss || boss.state !== 'walk') return;
    boss.dotTicks = 0;
    boss.state = 'balloon';
    boss.st = 0;
    if (!boss.rewardDropped) {
      boss.rewardDropped = true;
      G.bossKills = (G.bossKills || 0) + 1;   /* 보스 처치 1마리 → 15 발바닥 코인 */
      dropBossReward(boss.x, boss.y);
      sfx('bossdown');
    }
    sfx('balloon');
    texts.push({ x: boss.x, y: boss.y - 30, txt: '둥실~', life: 1.6, maxLife: 1.6, color: '#ff5f8d', size: 11, vy: -12 });
  }

  function damageBoss(dmg, slowDur) {
    if (!boss || boss.state !== 'walk') return;
    boss.feed += dmg;
    boss.squash = 0.16;
    boss.flashT = 0.10;
    if (slowDur > 0) boss.slowT = Math.max(boss.slowT || 0, slowDur * 0.45);
    pushDmgText(boss.x + rand(-6, 6), boss.y - 18, dmg, true);
    if (Math.random() < 0.2) {
      texts.push({ x: boss.x + rand(-10, 10), y: boss.y - 26, txt: pick(['냠!', '냠냠']), life: 0.48, maxLife: 0.48, color: '#c96a8a', size: 7, vy: -16 });
    }
    if (boss.feed >= boss.need) satisfyBoss();
  }

  /* ═══════════ 보스 처치 보상 ═══════════ */
  /* 왕 경험치 하트 + 황금 간식 상자(하트 싹쓸이 자석 · 체력 회복) */
  function dropBossReward(x, y) {
    /* 보스는 화면 위로 날아가므로, 보상은 화면 안(플레이어 근처)으로 떨어뜨린다 */
    var rx = clamp(x, player.x - VW * 0.34, player.x + VW * 0.34);
    var ry = clamp(y, player.y - VH * 0.4, player.y - VH * 0.14);
    rewards.push({
      k: 'chest', x: rx, y: ry, z: 46, vx: rand(-8, 8), vy: 76, vz: -18,
      t: 0, landed: false, bob: rand(TAU), glow: 0
    });
    rewards.push({
      k: 'king', x: rx + rand(-10, 10), y: ry + rand(-6, 6), z: 30, vx: rand(-26, 26), vy: 30, vz: -18,
      t: 0, landed: false, bob: rand(TAU), glow: 0
    });
    texts.push({ x: rx, y: ry - 18, txt: '보스 보상!', life: 1.9, maxLife: 1.9, color: '#e0a02c', size: 11, vy: -12 });
    sfx('level');
  }

  function updateRewards(dt) {
    for (var i = rewards.length - 1; i >= 0; i--) {
      var r = rewards[i];
      r.t += dt;
      r.bob += dt * 5;
      if (!r.landed) {
        r.x += r.vx * dt;
        r.y += r.vy * dt;
        r.vx *= 0.965;
        r.vy *= 0.965;
        r.z += r.vz * dt;
        r.vz -= 240 * dt;
        if (r.z <= 0) {
          r.z = 0;
          if (r.vz < -40) r.vz = -r.vz * 0.42;
          else { r.vz = 0; r.landed = true; }
        }
        if (r.t > 4) { r.z = 0; r.vz = 0; r.landed = true; }
        continue;
      }
      if (r.k === 'king') {
        var kdx = player.x - r.x, kdy = player.y - r.y;
        var kd = Math.sqrt(kdx * kdx + kdy * kdy) || 1;
        if (r.t > 0.6) {
          var kp = 70 + r.t * 54;
          r.x += (kdx / kd) * kp * dt;
          r.y += (kdy / kd) * kp * dt;
        }
        if (kd < 12) {
          addXp(6);
          G.fed += 1;
          parts.push({ k: 'star', x: r.x, y: r.y, life: 0.45, maxLife: 0.45 });
          texts.push({ x: r.x, y: r.y - 14, txt: '왕 하트! +6', life: 1.1, maxLife: 1.1, color: '#e0a02c', size: 9, vy: -20 });
          sfx('rewardHeart');
          rewards.splice(i, 1);
          continue;
        }
      } else {
        var cdx = player.x - r.x, cdy = player.y - r.y;
        /* 자동 수령 없이 플레이어가 직접 접촉해야 열린다 */
        if (cdx * cdx + cdy * cdy < 20 * 20) {
          openChest(r);
          rewards.splice(i, 1);
          continue;
        }
      }
    }
  }

  /* 보스 황금 간식 상자 전용 룰렛 */
  var chestState = { active: false, t: 0, tickT: 0, done: false, rewards: [], spinPool: [], xpBonus: 0, opened: 0 };

  function rollChestPool() {
    var pool = [], id;
    for (id in WEAPONS) {
      if (!WEAPONS.hasOwnProperty(id)) continue;
      if ((player.weapons[id] || 0) < WEAPONS[id].max) pool.push({ type: 'w', id: id });
    }
    for (id in PASSIVES) {
      if (!PASSIVES.hasOwnProperty(id)) continue;
      if ((player.passives[id] || 0) < PASSIVES[id].max) pool.push({ type: 'p', id: id });
    }
    var availG = availableGrowthIds();
    for (var gi = 0; gi < availG.length; gi++) pool.push({ type: 'g', id: availG[gi] });
    if (pool.length === 0) pool.push({ type: 'heal', id: 'heal' });
    return pool;
  }

  function itemInfo(item) {
    if (item.type === 'w') {
      var w = WEAPONS[item.id];
      var wlv = player.weapons[item.id] || 0;
      return { name: w.name + ' Lv.' + (wlv + 1), desc: w.desc(wlv + 1), spr: w.spr };
    } else if (item.type === 'p') {
      var p = PASSIVES[item.id];
      var plv = player.passives[item.id] || 0;
      return { name: p.name + ' Lv.' + (plv + 1), desc: p.desc(plv + 1), spr: p.spr };
    } else if (item.type === 'heal') {
      return { name: '포만감 회복', desc: '체력을 40 회복해요.', spr: 'heart' };
    }
    var g = GROWTH[item.id];
    var glv = ((player.growth && player.growth[item.id]) || 0) + 1;
    var gSuffix = g.max ? (' (' + glv + '/' + g.max + ')') : (' ×' + glv);
    return { name: g.name + gSuffix, desc: g.desc(), spr: g.spr };
  }

  function pickChestRewards(count) {
    var pool = [], id;
    for (id in WEAPONS) {
      if (!WEAPONS.hasOwnProperty(id)) continue;
      if ((player.weapons[id] || 0) < WEAPONS[id].max) pool.push({ type: 'w', id: id });
    }
    for (id in PASSIVES) {
      if (!PASSIVES.hasOwnProperty(id)) continue;
      if ((player.passives[id] || 0) < PASSIVES[id].max) pool.push({ type: 'p', id: id });
    }
    for (var i = pool.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = pool[i]; pool[i] = pool[j]; pool[j] = tmp;
    }
    var out = pool.slice(0, count);
    var availG = availableGrowthIds();
    while (out.length < count) {
      if (availG.length === 0) { out.push({ type: 'heal', id: 'heal' }); continue; }
      out.push({ type: 'g', id: pick(availG) });
    }
    return out;
  }

  function drawChestModalIcon() {
    var c = $('chestModalIcon');
    if (!c || !SPR.chest) return;
    var g = c.getContext('2d');
    if (!g) return;
    g.clearRect(0, 0, c.width, c.height);
    g.imageSmoothingEnabled = false;
    var s = SPR.chest;
    var sc = Math.max(2, Math.floor(Math.min((c.width - 4) / s.w, (c.height - 4) / s.h)));
    var w = s.w * sc, h = s.h * sc;
    g.drawImage(s.canvas, 0, 0, s.w, s.h, Math.round((c.width - w) / 2), Math.round((c.height - h) / 2), w, h);
  }

  function renderChestItems(list, isWin) {
    var el = $('chestList');
    if (!el) return;
    el.innerHTML = '';
    for (var i = 0; i < list.length; i++) {
      var info = itemInfo(list[i]);
      var row = document.createElement('div');
      row.className = 'chest-item ' + (isWin ? 'is-win' : 'is-spin');
      var cv = document.createElement('canvas');
      cv.width = 28; cv.height = 28;
      var g = cv.getContext('2d');
      var s = SPR[info.spr];
      if (g && s) {
        g.imageSmoothingEnabled = false;
        var sc = Math.max(2, Math.floor(24 / Math.max(s.w, s.h)));
        var w = s.w * sc, h = s.h * sc;
        g.drawImage(s.canvas, 0, 0, s.w, s.h, Math.round((28 - w) / 2), Math.round((28 - h) / 2), w, h);
      }
      var body = document.createElement('div');
      body.className = 'chest-item-body';
      var nm = document.createElement('div');
      nm.className = 'chest-item-name';
      nm.textContent = info.name;
      var ds = document.createElement('div');
      ds.className = 'chest-item-desc';
      ds.textContent = info.desc;
      body.appendChild(nm);
      body.appendChild(ds);
      row.appendChild(cv);
      row.appendChild(body);
      el.appendChild(row);
    }
  }

  /* 시간대별 황금 상자 보너스 개수 확률
     - 0~5분: 1개 80% / 2개 15% / 3개 5%
     - 5~10분: 1개 55% / 2개 35% / 3개 10%
     - 10분 이후: 1개 50% / 2개 35% / 3개 15% */
  function rollChestBonusCount(t) {
    var r = Math.random();
    if (t < 300) {
      if (r < 0.80) return 1;
      if (r < 0.95) return 2;
      return 3;
    } else if (t < 600) {
      if (r < 0.55) return 1;
      if (r < 0.90) return 2;
      return 3;
    }
    if (r < 0.50) return 1;
    if (r < 0.85) return 2;
    return 3;
  }

  function openChest(r) {
    player.hp = Math.min(player.maxHp, player.hp + 20);
    G.fed += 3;
    parts.push({ k: 'ring', x: r.x, y: r.y, r: 4, rMax: 36, life: 0.45, maxLife: 0.45, color: '#ffcf5c' });
    parts.push({ k: 'poof', x: r.x, y: r.y, r: 4, rMax: 24, life: 0.4, maxLife: 0.4 });
    for (var j = 0; j < 14; j++) {
      parts.push({
        k: 'snack', spr: pick(['heart', 'churu', 'cookie', 'gum']),
        x: r.x, y: r.y,
        vx: rand(-90, 90), vy: rand(-70, -20),
        z: rand(4, 12), vz: rand(40, 90),
        rot: rand(-0.5, 0.5), spin: rand(-6, 6), life: 2.2, maxLife: 2.2
      });
    }
    for (var k = 0; k < 10; k++) {
      parts.push({ k: 'heart', x: r.x + rand(-10, 10), y: r.y + rand(-8, 6), vx: rand(-20, 20), vy: rand(-46, -14), life: 1.3, maxLife: 1.3 });
    }
    texts.push({ x: r.x, y: r.y - 18, txt: '황금 간식 상자!', life: 1.7, maxLife: 1.7, color: '#e0a02c', size: 9, vy: -14 });
    texts.push({ x: player.x, y: player.y - 24, txt: '체력 +20', life: 1.2, maxLife: 1.2, color: '#4fbe93', size: 8, vy: -16 });
    G.shake = 4;
    sfx('reward');

    /* 상자 전용 다중 강화 룰렛! */
    chestState.opened++;
    var count = rollChestBonusCount(G.t);
    chestState.active = true;
    chestState.t = 0;
    chestState.tickT = 0;
    chestState.done = false;
    chestState.rewards = pickChestRewards(count);
    chestState.spinPool = rollChestPool();
    chestState.xpBonus = 0;
    G.mode = 'chest';
    clearInput();
    drawChestModalIcon();
    if ($('chestSub')) $('chestSub').textContent = '보너스 간식 ' + count + '개 추첨 중...';
    if ($('chestBtnText')) $('chestBtnText').textContent = '바로 열기';
    renderChestItems(chestState.rewards, false);
    if ($('chestScreen')) $('chestScreen').hidden = false;
    syncHud(true);
  }

  function finishChestRoulette() {
    if (!chestState.active || chestState.done) return;
    chestState.done = true;
    renderChestItems(chestState.rewards, true);
    /* 확정 보상 즉시 반영 */
    for (var i = 0; i < chestState.rewards.length; i++) {
      var it = chestState.rewards[i];
      if (it.type === 'w') {
        player.weapons[it.id] = (player.weapons[it.id] || 0) + 1;
        player.fireT[it.id] = 0.15;
      } else if (it.type === 'p') {
        player.passives[it.id] = (player.passives[it.id] || 0) + 1;
        recomputePassives();
      } else if (it.type === 'g') {
        applyGrowth(it.id);
      } else if (it.type === 'heal') {
        player.hp = Math.min(player.maxHp, player.hp + 40);
      }
    }
    if ($('chestSub')) $('chestSub').textContent = '체력 +20 · 보너스 ' + chestState.rewards.length + '종 획득!';
    if ($('chestBtnText')) $('chestBtnText').textContent = '받기';
    sfx('bossdown');
    syncHud(true);
  }

  function closeChestModal() {
    if (!chestState.active) return;
    if (!chestState.done) { finishChestRoulette(); return; }
    chestState.active = false;
    if ($('chestScreen')) $('chestScreen').hidden = true;
    G.mode = 'playing';
    clearInput();
    var xp = chestState.xpBonus || 0;
    chestState.xpBonus = 0;
    if (xp > 0) addXp(xp);
    syncHud(true);
  }

  function updateChest(dt) {
    if (!chestState.active || chestState.done) return;
    chestState.t += dt;
    chestState.tickT -= dt;
    if (chestState.t >= 1.1) {
      finishChestRoulette();
      return;
    }
    if (chestState.tickT <= 0) {
      chestState.tickT = 0.08 + chestState.t * 0.09;
      var fake = [];
      for (var i = 0; i < chestState.rewards.length; i++) fake.push(pick(chestState.spinPool));
      renderChestItems(fake, false);
      sfx('select');
    }
  }

  function drawRewards() {
    for (var i = 0; i < rewards.length; i++) {
      var r = rewards[i];
      var bob = r.landed ? Math.sin(r.bob) * 1.6 : 0;
      var yy = Math.round(r.y - r.z - 4 + bob);
      drawShadow(r.x, r.y + 5, r.k === 'chest' ? 14 : 8, 0.18);
      if (r.k === 'chest') {
        ctx.fillStyle = '#ffcf5c';
        ctx.globalAlpha = 0.32 + Math.sin(r.bob * 1.6) * 0.16;
        dotCircle(r.x, yy, 13 + Math.sin(r.bob * 2) * 2, 20);
        ctx.globalAlpha = 1;
        drawSpr('chest', Math.round(r.x), yy, 1, false, 1);
        if (r.landed) {
          ctx.fillStyle = '#e0a02c';
          ctx.font = '6px Galmuri11Web, Galmuri11, monospace';
          ctx.textAlign = 'center';
          ctx.fillText('보상!', Math.round(r.x), yy - 12);
          ctx.textAlign = 'left';
        }
      } else {
        ctx.fillStyle = '#ffe9a8';
        ctx.globalAlpha = 0.3 + Math.sin(r.bob * 2) * 0.14;
        dotCircle(r.x, yy, 11, 16);
        ctx.globalAlpha = 1;
        var sc = 1 + Math.sin(r.bob * 2) * 0.09;
        drawSpr('heart_gold', Math.round(r.x), yy, sc, false, 1);
      }
    }
  }

  /* ═══════════ 하트(경험치) ═══════════ */
  function collectDrop(d) {
    player.xp += d.big ? 3 : 1;
    G.xpTotal += d.big ? 3 : 1;
    sfx('pick');
    if (player.xp >= player.xpNeed) levelUp();
  }

  function addXp(n) {
    G.xpTotal += n;
    player.xp += n;
    if (player.xp >= player.xpNeed) levelUp();
  }

  /* ═══════════ 레벨업 ═══════════ */
  /* 레벨이 오를수록 다음 레벨업까지 필요한 경험이 가파르게 늘어난다 */
  function xpNeedFor(level) {
    var n = Math.max(0, level - 1);
    var base = Math.round(10 + 4.5 * n + 0.55 * n * n);
    return level <= 15 ? Math.round(base * 1.3) : base;
  }

  /* 성장 카드 (간식 파워 5회 · 쿨감 3회 · 투사체 2회 · 이속 5회 상한, 이후 포만감 회복) */
  var GROWTH = {
    atk: { name: '간식 파워', spr: 'crown', max: 5, desc: function () { return '모든 간식 파워 +10% (최대 5회)'; } },
    cd: { name: '빠른 손놀림', spr: 'churu', max: 3, desc: function () { return '간식을 던지는 간격 -10% (최대 3회)'; } },
    proj: { name: '하나 더!', spr: 'cookie', max: 2, desc: function () { return '던지는 간식이 1개 더! (최대 2회)'; } },
    spd: { name: '가벼운 발', spr: 'potato', max: 5, desc: function () { return '이동 속도 +10% (최대 5회)'; } }
  };
  var GROWTH_IDS = ['atk', 'cd', 'proj', 'spd'];

  function availableGrowthIds() {
    var out = [];
    for (var i = 0; i < GROWTH_IDS.length; i++) {
      var id = GROWTH_IDS[i];
      var def = GROWTH[id];
      var cur = (player && player.growth && player.growth[id]) || 0;
      if (!def.max || cur < def.max) out.push(id);
    }
    return out;
  }

  function levelUp() {
    player.xp -= player.xpNeed;
    player.level++;
    player.xpNeed = xpNeedFor(player.level);
    player.hp = Math.min(player.maxHp, player.hp + 8);
    sfx('level');
    /* v2.5: '내내' 랜덤 자동선택이 켜져 있으면 모달을 띄우지 않고 바로 한 장 골라 적용 */
    if (autoPickRun) {
      G.mode = 'playing';
      currentCards = buildCards();
      if (!currentCards.length) return;
      var autoCard = currentCards[Math.floor(Math.random() * currentCards.length)];
      finishCardChoice(autoCard, true);
      return;
    }
    G.mode = 'levelup';
    clearInput();
    showCards();
  }

  var lvLockUntil = 0;

  function showCards() {
    currentCards = buildCards();
    var cards = currentCards;
    var row = $('cardRow');
    row.innerHTML = '';
    $('lvUpNum').textContent = String(player.level);
    for (var i = 0; i < cards.length; i++) {
      row.appendChild(makeCardEl(cards[i], i));
    }
    updateAutoPickUi();
    lvLockUntil = nowMs() + 340;
    row.classList.add('is-locked');
    setTimeout(function () {
      var r2 = $('cardRow');
      if (r2) r2.classList.remove('is-locked');
    }, 340);
    $('levelupScreen').hidden = false;
    $('hud').hidden = false;
  }

  function buildCards() {
    var pool = [], id;
    for (id in WEAPONS) {
      if (!WEAPONS.hasOwnProperty(id)) continue;
      var wlv = player.weapons[id] || 0;
      if (wlv < WEAPONS[id].max) pool.push({ type: 'w', id: id, lv: wlv });
    }
    for (id in PASSIVES) {
      if (!PASSIVES.hasOwnProperty(id)) continue;
      var plv = player.passives[id] || 0;
      if (plv < PASSIVES[id].max) pool.push({ type: 'p', id: id, lv: plv });
    }
    /* 섞기 */
    for (var i = pool.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = pool[i]; pool[i] = pool[j]; pool[j] = tmp;
    }
    var out = pool.slice(0, 3);
    /* 중반부터는 성장 카드가 가끔 섞여 나와요 */
    var availG = availableGrowthIds();
    if (out.length === 3 && player.level >= 6 && availG.length > 0 && Math.random() < 0.3) {
      out[2] = { type: 'g', id: pick(availG) };
    }
    /* 무기·패시브가 거의 다 만렙이면 남은 성장 카드로 채운다 */
    if (out.length < 3) {
      var bag = availG.slice();
      for (var m = bag.length - 1; m > 0; m--) {
        var q = Math.floor(Math.random() * (m + 1));
        var t2 = bag[m]; bag[m] = bag[q]; bag[q] = t2;
      }
      var gi = 0;
      /* v2.5: 성장 카드까지 모두 만렙(풀강)이면 보너스 3종(회복 · 코인 +10 · 30초 랜덤 버프)이 나온다 */
      var bonus = [
        { type: 'heal', id: 'heal' },
        { type: 'coin', id: 'ccoin' },
        { type: 'buff', id: 'cbuff' }
      ];
      var bi = 0;
      while (out.length < 3) {
        if (bag.length === 0) {
          out.push(bonus[bi % bonus.length]);
          bi++;
          continue;
        }
        out.push({ type: 'g', id: bag[gi % bag.length] });
        gi++;
      }
    }
    return out;
  }

  function makeCardEl(card, idx) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'card';
    var name = '', desc = '', spr = 'churu', lvNow = 0, lvMax = 0, isNew = false, growNow = 0, growMax = 0;

    if (card.type === 'w') {
      var w = WEAPONS[card.id];
      name = w.name; desc = w.desc(card.lv + 1); spr = w.spr;
      lvNow = card.lv + 1; lvMax = w.max; isNew = card.lv === 0;
    } else if (card.type === 'p') {
      var p = PASSIVES[card.id];
      name = p.name; desc = p.desc(card.lv + 1); spr = p.spr;
      lvNow = card.lv + 1; lvMax = p.max; isNew = card.lv === 0;
    } else if (card.type === 'g') {
      var gd = GROWTH[card.id];
      name = gd.name; desc = gd.desc(); spr = gd.spr;
      growNow = ((player.growth && player.growth[card.id]) || 0) + 1;
      growMax = gd.max || 0;
    } else if (card.type === 'heal') {
      name = '포만감 회복'; desc = '체력을 40 회복해요.'; spr = 'heart'; lvNow = 0; lvMax = 0;
    } else if (card.type === 'coin') {
      name = '발바닥 코인 +10'; desc = '발바닥 코인 10개를 바로 받아요! (상점·돌보기에 써요)'; spr = 'paw_coin'; lvNow = 0; lvMax = 0;
    } else if (card.type === 'buff') {
      name = '30초 랜덤 버프'; desc = '30초 동안 간식 파워 +40% · 공격 속도 +40% · 이동 속도 +35% · 자석 범위 +100% 중 하나가 발동!'; spr = 'crown'; lvNow = 0; lvMax = 0;
    } else {
      name = '하트 한 줌'; desc = '하트 25개를 바로 받아요.'; spr = 'cookie'; lvNow = 0; lvMax = 0;
    }
    if (card.type === 'heal' || card.type === 'coin' || card.type === 'buff') {
      btn.classList.add('card-bonus', 'card-' + card.type);
    }

    var icon = document.createElement('canvas');
    icon.className = 'card-icon';
    icon.width = 34; icon.height = 34;
    var g = icon.getContext('2d');
    if (g) {
      g.imageSmoothingEnabled = false;
      var s = SPR[spr];
      if (s) {
        var sc = Math.max(2, Math.floor(28 / Math.max(s.w, s.h)));
        var w2 = s.w * sc, h2 = s.h * sc;
        g.drawImage(s.canvas, 0, 0, s.w, s.h, Math.round((34 - w2) / 2), Math.round((34 - h2) / 2), w2, h2);
      }
    }

    var body = document.createElement('div');
    body.className = 'card-body';
    var head = document.createElement('div');
    head.className = 'card-name';
    var nm = document.createElement('span');
    nm.textContent = name;
    head.appendChild(nm);
    if (lvMax > 0) {
      var lv = document.createElement('span');
      lv.className = 'card-lv';
      var pips = '';
      for (var i = 0; i < lvMax; i++) {
        pips += '<i class="pip' + (i < lvNow ? ' on' : '') + '"></i>';
      }
      lv.innerHTML = 'Lv.' + lvNow + ' <span class="card-pips">' + pips + '</span>';
      head.appendChild(lv);
    }
    if (growNow > 0) {
      var gtag = document.createElement('span');
      gtag.className = 'card-lv';
      gtag.textContent = growMax > 0 ? ('×' + growNow + '/' + growMax) : ('×' + growNow);
      head.appendChild(gtag);
    }
    var d = document.createElement('div');
    d.className = 'card-desc';
    d.textContent = desc;
    body.appendChild(head);
    body.appendChild(d);

    btn.appendChild(icon);
    btn.appendChild(body);
    var keyTag = document.createElement('span');
    keyTag.className = 'card-key';
    keyTag.textContent = '[' + ((idx || 0) + 1) + ']';
    btn.appendChild(keyTag);
    if (isNew) {
      var badge = document.createElement('span');
      badge.className = 'card-badge';
      badge.textContent = 'NEW!';
      btn.appendChild(badge);
    }

    btn.addEventListener('click', function () {
      chooseCard(card);
    });
    return btn;
  }

  function chooseCard(card) {
    if (G.mode !== 'levelup') return;
    if (nowMs() < lvLockUntil) return;
    sfx('select');
    finishCardChoice(card, false);
  }

  /* v2.5: 카드 한 장을 실제로 적용하고 레벨업 창을 닫는다. isAuto=true면 '내내' 자동선택 토스트를 띄운다 */
  function finishCardChoice(card, isAuto) {
    var known = (card.type === 'w' || card.type === 'p' || card.type === 'g' || card.type === 'heal' || card.type === 'coin' || card.type === 'buff');
    var summary = applyCardEffect(card);
    /* '하트 한 줌'은 addXp가 새 카드 창을 다시 띄우므로 그 창을 유지한다 */
    if (!known && G.mode === 'levelup') return;
    $('levelupScreen').hidden = true;
    /* 남은 경험이 다음 레벨을 또 넘기면 카드가 아닌 실제 레벨업을 한 번 더 */
    if (player.xp >= player.xpNeed) { levelUp(); return; }
    if (G.mode === 'levelup') G.mode = 'playing';
    if (isAuto) {
      toast('자동 선택: ' + summary);
    } else if (card.type === 'coin') {
      toast('발바닥 코인 +10! (보유 ' + meta.coins + ')');
    } else if (card.type === 'buff') {
      toast(summary.replace('30초 버프: ', '') + ' 발동! (30초)');
    }
    syncHud(true);
  }

  function applyCardEffect(card) {
    if (card.type === 'w') {
      player.weapons[card.id] = (player.weapons[card.id] || 0) + 1;
      player.fireT[card.id] = 0.15;
      return WEAPONS[card.id].name + ' Lv.' + player.weapons[card.id];
    }
    if (card.type === 'p') {
      player.passives[card.id] = (player.passives[card.id] || 0) + 1;
      recomputePassives();
      return PASSIVES[card.id].name + ' Lv.' + player.passives[card.id];
    }
    if (card.type === 'g') {
      applyGrowth(card.id);
      return GROWTH[card.id].name + ' ×' + ((player.growth && player.growth[card.id]) || 0);
    }
    if (card.type === 'heal') {
      player.hp = Math.min(player.maxHp, player.hp + 40);
      return '포만감 40 회복';
    }
    if (card.type === 'coin') {
      grantCoinCard(10);
      return '발바닥 코인 +10';
    }
    if (card.type === 'buff') {
      var bid = pick(RUN_BUFF_IDS);
      var def = RUN_BUFFS[bid];
      applyRunBuff(bid);
      return '30초 버프: ' + def.name;
    }
    /* '하트 한 줌' — addXp 가 레벨업과 카드 표시까지 처리한다 */
    addXp(25);
    return '하트 한 줌';
  }

  /* ── v2.5: 풀강 이후 보너스 — 발바닥 코인 +10 ── */
  function grantCoinCard(n) {
    meta.coins = Math.max(0, meta.coins) + n;
    saveMeta();
    updateMetaUi();
    sfx('coin');
    if (player) {
      texts.push({ x: player.x, y: player.y - 18, txt: '+' + n + ' 코인', life: 1.2, maxLife: 1.2, color: '#e0a02c', size: 10, vy: -18 });
    }
  }

  /* ── v2.5: 풀강 이후 보너스 — 30초 랜덤 버프 (dt 기반 · 일시정지/레벨업 중에는 멈춤) ── */
  function applyRunBuff(id) {
    var def = RUN_BUFFS[id] || RUN_BUFFS.atk;
    runBuff = { id: def.id, remain: RUN_BUFF_SEC };
    recomputePassives();
    hudBuffKey = '__x__';
    updateBuffHud(true);
    if (player) {
      texts.push({ x: player.x, y: player.y - 20, txt: def.name + '!', life: 1.4, maxLife: 1.4, color: '#e0a02c', size: 10, vy: -16 });
    }
  }

  function expireRunBuff() {
    if (!runBuff) return;
    var def = RUN_BUFFS[runBuff.id];
    runBuff = null;
    recomputePassives();
    hudBuffKey = '__x__';
    updateBuffHud(true);
    if (def) {
      toast(def.name + ' 버프가 끝났어요!');
      if (player) {
        texts.push({ x: player.x, y: player.y - 16, txt: '버프 종료', life: 0.9, maxLife: 0.9, color: '#96745e', size: 8, vy: -12 });
      }
    }
  }

  function paintBuffIcon(id) {
    var c = $('buffIco');
    if (!c) return;
    var def = RUN_BUFFS[id];
    var s = def && SPR[def.spr];
    if (!s) return;
    var sc = 2;
    c.width = 18 * sc; c.height = 18 * sc;
    var g = c.getContext('2d');
    if (!g) return;
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, c.width, c.height);
    var w = s.w * sc, h = s.h * sc;
    g.drawImage(s.canvas, 0, 0, s.w, s.h, Math.round((c.width - w) / 2), Math.round((c.height - h) / 2), w, h);
  }

  function updateBuffHud(force) {
    var chip = $('buffChip');
    if (!chip) return;
    if (!runBuff) {
      if (force || hudBuffKey !== '') {
        hudBuffKey = '';
        chip.hidden = true;
      }
      return;
    }
    var def = RUN_BUFFS[runBuff.id];
    if (!def) { runBuff = null; chip.hidden = true; hudBuffKey = ''; return; }
    var remain = Math.max(0, runBuff.remain);
    var secs = Math.max(1, Math.ceil(remain));
    var key = runBuff.id + ':' + secs;
    var idChanged = hudBuffKey.split(':')[0] !== runBuff.id;
    if (!force && key === hudBuffKey) return;
    hudBuffKey = key;
    chip.hidden = false;
    if ($('buffName')) $('buffName').textContent = def.name;
    if ($('buffTime')) $('buffTime').textContent = String(secs);
    if ($('buffBar')) $('buffBar').style.width = Math.round(clamp(remain / RUN_BUFF_SEC, 0, 1) * 100) + '%';
    if (force || idChanged) paintBuffIcon(runBuff.id);
  }

  /* ── v2.5: 레벨업 랜덤 고르기 (1회만 / 내내) ── */
  function updateAutoPickUi() {
    var chip = $('autoPickChip');
    if (chip) {
      chip.hidden = !autoPickRun;
      chip.classList.toggle('is-on', !!autoPickRun);
      chip.setAttribute('aria-pressed', autoPickRun ? 'true' : 'false');
    }
    var ab = $('randAlwaysBtn');
    if (ab) {
      ab.classList.toggle('is-on', !!autoPickRun);
      ab.setAttribute('aria-pressed', autoPickRun ? 'true' : 'false');
    }
    var st = $('randAlwaysState');
    if (st) st.textContent = autoPickRun ? 'ON' : 'OFF';
  }

  function setAutoPick(on) {
    autoPickRun = !!on;
    updateAutoPickUi();
  }

  /* 새 판·게임오버·엔딩에서 한 판 단위 상태를 초기화 */
  function clearRunExtras() {
    runBuff = null;
    autoPickRun = false;
    currentCards = [];
    hudBuffKey = '__x__';
    updateBuffHud(true);
    updateAutoPickUi();
    if (player) recomputePassives();
  }

  function pickRandomCardFrom(cards, isAuto) {
    if (!cards || !cards.length) return null;
    var card = cards[Math.floor(Math.random() * cards.length)];
    finishCardChoice(card, !!isAuto);
    return card;
  }

  /* '1회만' — 지금 떠 있는 선택지 중 하나를 즉시 무작위로 골라 적용하고 창을 닫는다 */
  function onRandOnceClick() {
    if (G.mode !== 'levelup') return;
    if (!currentCards.length) return;
    sfx('select');
    pickRandomCardFrom(currentCards.slice(), false);
  }

  /* '내내' — 토글. 켜면 지금 선택지도 바로 고르고, 이번 판 끝까지 레벨업을 자동으로 골라 적용 */
  function onRandAlwaysClick() {
    if (G.mode !== 'levelup') return;
    if (autoPickRun) {
      setAutoPick(false);
      toast('랜덤 자동 선택 OFF');
      return;
    }
    setAutoPick(true);
    sfx('select');
    pickRandomCardFrom(currentCards.slice(), true);
  }

  function applyGrowth(id) {
    if (!player.growth) player.growth = { atk: 0, cd: 0, proj: 0, spd: 0 };
    var def = GROWTH[id];
    var next = (player.growth[id] || 0) + 1;
    player.growth[id] = (def && def.max) ? Math.min(def.max, next) : next;
    recomputePassives();
  }

  function chooseCardIndex(i) {
    if (G.mode !== 'levelup') return false;
    if (nowMs() < lvLockUntil) return false;
    var cards = document.querySelectorAll('#cardRow .card');
    if (!cards || !cards[i]) return false;
    cards[i].click();
    return true;
  }

  /* ═══════════ 간식 파워 적용 ═══════════ */
  function hurtPlayer(dmg) {
    if (G.mode !== 'playing' || !player) return;
    if (player.invuln > 0) return;
    var taken = Math.round(dmg * (2.0 + 0.5 * tempoProgress()));
    player.hp -= taken;
    player.invuln = player.invulnDur || 1.25;
    player.squash = 0.25;
    G.shake = 6;
    dropSnacks(player.x, player.y + 4, 16);
    texts.push({ x: player.x, y: player.y - 16, txt: '아얏! -' + taken, life: 0.7, maxLife: 0.7, color: '#ff5f8d', size: 9, vy: -16 });
    sfx('hurt');
    if (player.hp <= 0) {
      player.hp = 0;
      G.earlyEnd = false;   /* 게임오버는 항상 포만감 1칸 소모 */
      startGameOver();
    }
  }

  function dropSnacks(x, y, n) {
    var kinds = ['churu', 'gum', 'cookie', 'potato', 'tuna', 'heart'];
    for (var i = 0; i < n; i++) {
      var ang = rand(TAU), spd = rand(45, 150);
      parts.push({
        k: 'snack', spr: pick(kinds),
        x: x, y: y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd * 0.7,
        z: rand(4, 14), vz: rand(35, 85),
        rot: rand(-0.5, 0.5), spin: rand(-6, 6),
        life: 2.4, maxLife: 2.4
      });
    }
  }

  /* ═══════════ 게임 시작 / 종료 ═══════════ */
  var chosenChar = 'cat';

  function resetRun() {
    player = makePlayer(chosenChar);
    enemies.length = 0;
    bullets.length = 0;
    parts.length = 0;
    texts.length = 0;
    drops.length = 0;
    friends.length = 0;
    rewards.length = 0;
    boss = null;
    G.t = 0;
    G.fed = 0;
    G.xpTotal = 0;
    G.score = 0;
    G.shake = 0;
    G.frame = 0;
    G.bossWarnT = 0;
    G.bossIndex = 0;
    G.nextBossAt = 60;
    G.spawnT = 0.32;
    G.camX = player.x;
    G.camY = player.y;
    G.moved = false;
    G.bossKills = 0;
    G.earlyEnd = false;
    G.settled = false;
    G.settleInfo = null;
    over = { t: 0, phase: 0, spawned: false, inflate: 0, done: false, name: '' };
    END.stage = 0;
    END.t = 0;
    END.total = 0;
    END.hearts = [];
    var e1r = $('ending1'), e2r = $('ending2'), e3r = $('ending3');
    if (e1r) { e1r.hidden = true; e1r.classList.remove('is-slam'); }
    if (e2r) { e2r.hidden = true; e2r.classList.remove('is-in'); }
    if (e3r) { e3r.hidden = true; e3r.classList.remove('is-in'); }
    chestState = { active: false, t: 0, tickT: 0, done: false, rewards: [], spinPool: [], xpBonus: 0, opened: 0 };
    lvLockUntil = 0;
    hudCache = { hp: -1, maxHp: -1, lv: -1, fed: -1, xp: -1, t: -1, inv: '' };
    clearRunExtras();
    recomputePassives();
    player.hp = player.maxHp;
    player.fireT = {};
    player.fireT[Object.keys(player.weapons)[0]] = 0.2;
    $('bossBarWrap').hidden = true;
    $('bossWarn').hidden = true;
    $('skipBtn').hidden = true;
    if ($('chestScreen')) $('chestScreen').hidden = true;
  }

  function startRun() {
    resetRun();
    clearInput();
    G.mode = 'playing';
    $('titleScreen').hidden = true;
    $('resultScreen').hidden = true;
    $('levelupScreen').hidden = true;
    $('pauseScreen').hidden = true;
    if ($('chestScreen')) $('chestScreen').hidden = true;
    $('hud').hidden = false;
    $('hint').hidden = false;
    G.hintT = 4;
    syncHud(true);
    ensureAudio();
    bgmRestart();
    sfx('start');
  }

  function startGameOver() {
    G.mode = 'over';
    clearInput();
    over = { t: 0, phase: 0, spawned: false, inflate: 0, done: false, name: player.chubbyName };
    enemies.length = 0;
    bullets.length = 0;
    rewards.length = 0;
    boss = null;
    joyActive = false;
    $('joy').hidden = true;
    $('bossBarWrap').hidden = true;
    $('bossWarn').hidden = true;
    $('hint').hidden = true;
    if ($('chestScreen')) $('chestScreen').hidden = true;
    chestState.active = false;
    clearRunExtras();
    syncHud(true);
    dropSnacks(player.x, player.y + 4, 26);
    G.shake = 5;
    $('skipBtn').hidden = false;
    bgmStop();
    sfx('gameover');
  }

  function finishOver() {
    if (G.mode !== 'over') return;
    showResult();
  }

  function showResult() {
    G.mode = 'result';
    $('skipBtn').hidden = true;
    var bestTime = loadNum(KEY.bestTime, 0);
    var bestFed = loadNum(KEY.bestFed, 0);
    var bestScore = loadNum(KEY.bestScore, 0);
    var totalFed = loadNum(KEY.totalFed, 0);

    G.score = Math.floor(G.t * 10 + G.fed * 30 + G.xpTotal * 2);

    var isNewTime = G.t > bestTime;
    var isNewFed = G.fed > bestFed;
    var isNewScore = G.score > bestScore;

    saveNum(KEY.bestTime, Math.max(bestTime, Math.floor(G.t)));
    saveNum(KEY.bestFed, Math.max(bestFed, G.fed));
    saveNum(KEY.bestScore, Math.max(bestScore, G.score));
    saveNum(KEY.totalFed, totalFed + G.fed);
    saveNum(KEY.runs, loadNum(KEY.runs, 0) + 1);

    /* ── 발바닥 코인 · 포만감 정산 (이번 판에서 한 번만) ──
       획득 = 배부른 친구 100마리당 1코인 + 보스 처치 1마리당 15코인.
       '기록 없이 나가기'는 showResult를 타지 않으므로 지급·소모가 없다. */
    if (!G.settled) {
      G.settled = true;
      var settleCh = (player && player.char === 'dog') ? 'dog' : 'cat';
      var fedCoins = Math.floor(G.fed / COIN_PER_FED);
      var bossKills = G.bossKills || 0;
      var bossCoins = bossKills * COIN_PER_BOSS;
      var earned = fedCoins + bossCoins;
      var fullBefore = fullnessOf(settleCh);
      var fullAfter = fullBefore;
      var fullKept = false;
      var fullMsg;
      if (G.earlyEnd) {
        /* 15초 안에 '여기까지만 하기' → 포만감 소모 없음 */
        fullKept = true;
        fullMsg = '15초 안에 마쳐서 포만감 유지 (' + fullAfter + '/' + MAX_FULL + ')';
      } else if (fullBefore > 0) {
        fullAfter = fullBefore - 1;
        meta.fullness[settleCh] = fullAfter;
        fullMsg = '포만감 1칸 소모 (' + fullAfter + '/' + MAX_FULL + ' 남음)';
      } else {
        meta.fullness[settleCh] = 0;
        fullMsg = '포만감이 이미 0칸이에요 (간식 파워 -10%)';
      }
      meta.coins = Math.max(0, meta.coins) + earned;
      saveMeta();
      G.settleInfo = {
        ch: settleCh, fedCoins: fedCoins, bossKills: bossKills, bossCoins: bossCoins,
        earned: earned, fullBefore: fullBefore, fullAfter: fullAfter,
        fullKept: fullKept, fullMsg: fullMsg
      };
    }
    var si = G.settleInfo || { fedCoins: 0, bossKills: 0, bossCoins: 0, earned: 0, fullMsg: '', fullKept: false };
    if ($('resCoinEarn')) $('resCoinEarn').textContent = '+' + si.earned;
    if ($('resCoinNow')) $('resCoinNow').textContent = String(meta.coins);
    if ($('resCoinDetail')) $('resCoinDetail').textContent = '배부른 친구 ' + G.fed + '마리 → +' + si.fedCoins + ' · 보스 ' + si.bossKills + '마리 → +' + si.bossCoins;
    if ($('resFullLine')) {
      $('resFullLine').textContent = si.fullMsg;
      $('resFullLine').classList.toggle('is-kept', !!si.fullKept);
    }
    paintCoinCanvases();
    updateMetaUi();

    $('resTime').textContent = fmtTime(G.t);
    $('resFed').textContent = String(G.fed);
    $('resScore').textContent = String(G.score);
    $('resBest').textContent = fmtTime(Math.max(bestTime, Math.floor(G.t)));
    $('resBestScore').textContent = String(Math.max(bestScore, G.score));
    $('newRecord').hidden = !(isNewTime || isNewFed || isNewScore);
    var fedWord = G.fed >= 30 ? '배부른 세상!' : (G.fed >= 16 ? '오늘도 배불렸다!' : '냥멍이들이 고마워해요!');
    $('resTitle').textContent = fedWord;
    if ($('resChubby')) $('resChubby').textContent = player.chubbyName + ' 완성!';
    drawResultChar();
    $('resultScreen').hidden = false;
    $('hud').hidden = true;
    refreshBestTexts();
  }

  function drawResultChar() {
    var c = $('resCanvas');
    if (!c) return;
    var g = c.getContext('2d');
    if (!g) return;
    var W = c.width, H = c.height;
    g.clearRect(0, 0, W, H);
    g.imageSmoothingEnabled = false;
    /* 모서리 간식 (도트 캐릭터를 가리지 않게 작게) */
    var snacks = ['churu', 'heart'];
    for (var i = 0; i < snacks.length; i++) {
      var s2 = SPR[snacks[i]];
      if (!s2) continue;
      var sc2 = 2;
      var px2 = i === 0 ? 3 : (W - s2.w * sc2 - 3);
      var py2 = i === 0 ? 4 : (H - s2.h * sc2 - 4);
      g.drawImage(s2.canvas, 0, 0, s2.w, s2.h, px2, py2, s2.w * sc2, s2.h * sc2);
    }
    /* 돼냥이 · 돼멍이 */
    var key = (player && player.balloon) ? player.balloon : 'chubby_cat';
    var spr = SPR[key] || SPR.chubby_cat;
    if (spr) {
      var sc = Math.max(2, Math.floor(Math.min((W - 18) / spr.w, (H - 22) / spr.h)));
      var w = spr.w * sc, h = spr.h * sc;
      g.drawImage(spr.canvas, 0, 0, spr.w, spr.h, Math.round((W - w) / 2), Math.round((H - h) / 2) + 4, w, h);
    }
  }

  function refreshBestTexts() {
    if ($('bestTimeText')) $('bestTimeText').textContent = fmtTime(loadNum(KEY.bestTime, 0));
    if ($('bestFedText')) $('bestFedText').textContent = String(loadNum(KEY.bestFed, 0));
  }

  /* ═══════════ v2.4: 30분 완주 클리어 엔딩 ═══════════ */
  function endCharSpr() {
    return (player && player.spr && SPR[player.spr]) ? player.spr : 'player_cat';
  }

  /* 엔딩 전용 캔버스에 도트 스프라이트를 선명하게 그린다 */
  function endSpr(g, name, cx, cy, sc, flip, alpha) {
    var s = SPR[name];
    if (!s) return;
    var scale2 = sc || 1;
    var w = s.w * scale2, h = s.h * scale2;
    var dx = Math.round(cx - w / 2), dy = Math.round(cy - h / 2);
    var pa = g.globalAlpha;
    if (alpha !== undefined && alpha !== null) g.globalAlpha = alpha;
    if (flip) {
      g.save();
      g.translate(dx + w, dy);
      g.scale(-1, 1);
      g.drawImage(s.canvas, 0, 0, s.w, s.h, 0, 0, w, h);
      g.restore();
    } else {
      g.drawImage(s.canvas, 0, 0, s.w, s.h, dx, dy, w, h);
    }
    g.globalAlpha = pa;
  }

  function epx(g, x, y, w, h, color) {
    g.fillStyle = color;
    g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  /* 30분 완주 정산 — 최고 기록 갱신 + 발바닥 코인(친구 100마리당 1 + 대장 15 + 완주 보너스 50)
     포만감은 정상 완주이므로 1칸 소모(최소 0칸). 이번 판에서 한 번만 한다. */
  function settleClear() {
    if (G.settled) return G.settleInfo;
    G.settled = true;
    var bestTime = loadNum(KEY.bestTime, 0);
    var bestFed = loadNum(KEY.bestFed, 0);
    var bestScore = loadNum(KEY.bestScore, 0);
    var totalFed = loadNum(KEY.totalFed, 0);
    G.score = Math.floor(G.t * 10 + G.fed * 30 + G.xpTotal * 2);
    var isNewTime = G.t > bestTime;
    var isNewFed = G.fed > bestFed;
    var isNewScore = G.score > bestScore;
    saveNum(KEY.bestTime, Math.max(bestTime, Math.floor(G.t)));
    saveNum(KEY.bestFed, Math.max(bestFed, G.fed));
    saveNum(KEY.bestScore, Math.max(bestScore, G.score));
    saveNum(KEY.totalFed, totalFed + G.fed);
    saveNum(KEY.runs, loadNum(KEY.runs, 0) + 1);

    var settleCh = (player && player.char === 'dog') ? 'dog' : 'cat';
    var fedCoins = Math.floor(G.fed / COIN_PER_FED);
    var bossKills = G.bossKills || 0;
    var bossCoins = bossKills * COIN_PER_BOSS;
    var clearBonus = CLEAR_BONUS_COINS;
    var earned = fedCoins + bossCoins + clearBonus;
    var fullBefore = fullnessOf(settleCh);
    var fullAfter = fullBefore;
    var fullMsg;
    if (fullBefore > 0) {
      fullAfter = fullBefore - 1;
      meta.fullness[settleCh] = fullAfter;
      fullMsg = '포만감 1칸 소모 (' + fullAfter + '/' + MAX_FULL + ' 남음)';
    } else {
      meta.fullness[settleCh] = 0;
      fullMsg = '포만감이 이미 0칸이에요 (간식 파워 -10%)';
    }
    meta.coins = Math.max(0, meta.coins) + earned;
    saveMeta();
    G.settleInfo = {
      ch: settleCh, fedCoins: fedCoins, bossKills: bossKills, bossCoins: bossCoins,
      clearBonus: clearBonus, clear: true, earned: earned,
      fullBefore: fullBefore, fullAfter: fullAfter, fullKept: false, fullMsg: fullMsg,
      isNewTime: isNewTime, isNewFed: isNewFed, isNewScore: isNewScore
    };
    return G.settleInfo;
  }

  /* 1단계 진입: 30:00 도달 — 친구들 꿀잠 + 도장 '오늘의 간식 배급 완료!' */
  function startEnding() {
    if (G.mode === 'ending' || !player) return false;
    G.t = RUN_LIMIT_SEC;
    clearInput();
    G.mode = 'ending';
    stopBgTimer();
    bgmStop();
    $('pauseScreen').hidden = true;
    $('levelupScreen').hidden = true;
    if ($('chestScreen')) $('chestScreen').hidden = true;
    chestState.active = false;
    clearRunExtras();
    $('skipBtn').hidden = true;
    $('bossWarn').hidden = true;
    $('hint').hidden = true;
    var joy = $('joy');
    if (joy) joy.hidden = true;

    END.stage = 1;
    END.t = 0;
    END.total = 0;
    END.hearts = [];
    /* 첫 프레임부터 도트 하트가 반짝이도록 씨앗 하트 몇 개를 미리 띄운다 */
    for (var hi = 0; hi < 6; hi++) {
      END.hearts.push({
        x: player.x + rand(-56, 56),
        y: player.y + rand(-30, 20),
        ph: rand(TAU),
        sp: rand(0.5, 0.9),
        age: rand(0, 0.35)
      });
    }
    /* 인게임 친구(몹)들이 멈추고 기분 좋게 낮잠(zZ) · 도트 하트 피날레 */
    for (var i = 0; i < enemies.length; i++) {
      var e = enemies[i];
      e.state = 'happy';
      e.pose = 'sleep';
      e.st = 0;
      e.seed = (i * 37) % 100;
    }
    if (boss) boss.seed = 50;

    settleClear();
    hudCache.t = -1;
    syncHud(true);
    if ($('timer')) $('timer').textContent = fmtTime(RUN_LIMIT_SEC);   /* 30:00 고정 표시 */
    $('hud').hidden = false;

    var e1 = $('ending1');
    if (e1) {
      e1.hidden = false;
      e1.classList.remove('is-slam');
      void e1.offsetWidth;
      e1.classList.add('is-slam');
    }
    sfx('stamp');
    return true;
  }

  /* 2단계: 노을 지는 저녁 칼퇴근 컷신 + 오늘의 정산창 */
  function goEndingStage2() {
    if (G.mode !== 'ending' || END.stage !== 1) return;
    END.stage = 2;
    END.t = 0;
    var e1 = $('ending1');
    if (e1) { e1.hidden = true; e1.classList.remove('is-slam'); }
    $('hud').hidden = true;
    var si = G.settleInfo || {};
    if ($('end2Time')) $('end2Time').textContent = fmtTime(RUN_LIMIT_SEC);
    if ($('end2Fed')) $('end2Fed').textContent = String(G.fed);
    if ($('end2Boss')) $('end2Boss').textContent = String(G.bossKills || 0);
    if ($('end2Earn')) $('end2Earn').textContent = '+' + (si.earned || 0);
    if ($('end2Have')) $('end2Have').textContent = String(meta.coins);
    if ($('end2Detail')) $('end2Detail').textContent =
      '배부른 친구 +' + (si.fedCoins || 0) + ' · 대장 +' + (si.bossCoins || 0) + ' · 30분 완주 보너스 +' + (si.clearBonus || 0);
    if ($('end2Full')) $('end2Full').textContent = si.fullMsg || '';
    paintCoinCanvases();
    var e2 = $('ending2');
    if (e2) {
      e2.hidden = false;
      e2.classList.remove('is-in');
      void e2.offsetWidth;
      e2.classList.add('is-in');
    }
    drawEndingCut2(0);
    sfx('leave');
  }

  /* 3단계: '다음 날로' — 자명종 + 산더미 간식 포대 + 앞치마 출근 컷신 */
  function goEndingStage3() {
    if (G.mode !== 'ending' || END.stage !== 2) return false;
    END.stage = 3;
    END.t = 0;
    var e2 = $('ending2'); if (e2) e2.hidden = true;
    var e3 = $('ending3');
    if (e3) {
      e3.hidden = false;
      e3.classList.remove('is-in');
      void e3.offsetWidth;
      e3.classList.add('is-in');
    }
    drawEndingCut3(0);
    sfx('alarm');
    setTimeout(function () { if (G.mode === 'ending' && END.stage === 3) sfx('work'); }, 900);
    return true;
  }

  /* 컷신 종료 → 타이틀 복귀 */
  function finishEnding() {
    if (G.mode !== 'ending') return;
    END.stage = 0;
    END.t = 0;
    END.hearts = [];
    var e1 = $('ending1'), e2 = $('ending2'), e3 = $('ending3');
    if (e1) { e1.hidden = true; e1.classList.remove('is-slam'); }
    if (e2) { e2.hidden = true; e2.classList.remove('is-in'); }
    if (e3) { e3.hidden = true; e3.classList.remove('is-in'); }
    $('hud').hidden = true;
    $('titleScreen').hidden = false;
    $('levelupScreen').hidden = true;
    $('resultScreen').hidden = true;
    $('pauseScreen').hidden = true;
    $('bossBarWrap').hidden = true;
    $('bossWarn').hidden = true;
    $('skipBtn').hidden = true;
    $('hint').hidden = true;
    G.mode = 'title';
    clearRunExtras();
    bgmStop();
    clearInput();
    refreshBestTexts();
    drawCharPreviews();
    renderCharStats();
    setTitleTab('play');
    paintCoinCanvases();
    updateMetaUi();
  }

  /* 클릭·키(스페이스/엔터)로 현재 단계를 넘긴다 */
  function advanceEnding() {
    if (G.mode !== 'ending') return;
    if (END.stage === 1) goEndingStage2();
    else if (END.stage === 3) finishEnding();
  }

  function updateEnding(dt) {
    if (G.mode !== 'ending') return;
    END.t += dt;
    END.total += dt;
    if (END.stage === 1) {
      /* 화면 안에 도트 하트(SPR.ico_heart)가 계속 피어오른다 */
      var want = Math.min(16, Math.floor(END.t * 8) + 2);
      while (END.hearts.length < want) {
        END.hearts.push({
          x: player.x + rand(-64, 64),
          y: player.y + rand(-34, 26),
          ph: rand(TAU),
          sp: rand(0.5, 0.95),
          age: 0
        });
      }
      for (var i = END.hearts.length - 1; i >= 0; i--) {
        END.hearts[i].age += dt * END.hearts[i].sp;
        if (END.hearts[i].age > 1.4) END.hearts.splice(i, 1);
      }
      if (END.t >= ENDING_STAGE1_SEC) goEndingStage2();
    } else if (END.stage === 3) {
      if (END.t >= ENDING_STAGE3_SEC) finishEnding();
    }
  }

  /* 1단계: 멈춘 인게임 필드 위로 피어오르는 도트 하트 */
  function drawEndingHeartsWorld() {
    for (var i = 0; i < END.hearts.length; i++) {
      var h = END.hearts[i];
      var a = clamp(1.4 - h.age, 0, 1);
      var hx = Math.round(h.x + Math.sin(h.age * 5 + h.ph) * 4);
      var hy = Math.round(h.y - h.age * 16);
      drawSpr('ico_heart', hx, hy, 2, false, a);
    }
  }

  /* 2단계 컷신 — 노을 지는 저녁 풍경 속 빈 간식 바구니를 들고 룰루랄라 퇴근 (논리 160x65, 2배 = 320x130) */
  function drawEndingCut2(t) {
    var c = $('endingCut2');
    if (!c) return;
    var g = c.getContext('2d');
    if (!g) return;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, c.width, c.height);
    g.setTransform(2, 0, 0, 2, 0, 0);
    var W = 160;
    /* 노을 하늘: 보라 → 분홍 → 주황 → 금빛 계단 */
    var bands = [
      [0, '#2c2050'], [9, '#43296b'], [16, '#6d3480'], [22, '#9a3f85'],
      [28, '#d1527a'], [33, '#f0695f'], [38, '#ff8a4f'], [42, '#ffb056'], [46, '#ffd27a']
    ];
    for (var i = 0; i < bands.length; i++) {
      var y0 = bands[i][0];
      var y1 = (i + 1 < bands.length) ? bands[i + 1][0] : 48;
      epx(g, 0, y0, W, y1 - y0, bands[i][1]);
    }
    /* 별 */
    var tw = Math.sin(t * 3) * 0.5 + 0.5;
    epx(g, 18, 4, 1, 1, tw > 0.4 ? '#fff3c4' : '#c9b8ea');
    epx(g, 56, 7, 1, 1, tw < 0.5 ? '#fff3c4' : '#c9b8ea');
    epx(g, 134, 5, 1, 1, '#fff3c4');
    epx(g, 98, 3, 1, 1, tw > 0.6 ? '#fff3c4' : '#9a86c8');
    epx(g, 74, 10, 1, 1, '#fff3c4');
    /* 구름 (천천히 왼쪽으로 흐름) */
    function cloud(cx, cy, colA, colB) {
      epx(g, cx, cy, 18, 2, colA);
      epx(g, cx + 4, cy - 2, 10, 2, colB);
      epx(g, cx + 10, cy + 2, 8, 1, colA);
    }
    var co = (t * 2.0) % 200;
    cloud(160 - co, 14, '#f2917f', '#ffb199');
    cloud(360 - co, 21, '#7b3f8f', '#9a3f85');
    cloud(250 - co, 9, '#8a4a9a', '#b1679f');
    /* 반쯤 진 해 */
    var sunX = 112, sunY = 44;
    for (var sy = -13; sy <= 0; sy++) {
      var half = Math.round(Math.sqrt(Math.max(0, 13 * 13 - sy * sy)));
      epx(g, sunX - half, sunY + sy, half * 2 + 1, 1, sy < -5 ? '#ffe27a' : '#ffcf5c');
    }
    epx(g, sunX - 9, sunY - 9, 7, 2, '#fff1b0');
    epx(g, sunX - 4, sunY - 11, 4, 2, '#fff1b0');
    /* 먼 동네 실루엣 + 불 켜진 창문 (7px/s로 흐름) */
    var off = Math.round((t * 7) % 48);
    for (var k = -1; k < 5; k++) {
      var hx = k * 48 - off;
      epx(g, hx + 2, 35, 22, 11, '#3a2550');
      epx(g, hx + 0, 35, 26, 2, '#2b1a3e');
      epx(g, hx + 6, 31, 14, 2, '#2b1a3e');
      epx(g, hx + 12, 29, 2, 2, '#2b1a3e');
      epx(g, hx + 26, 38, 14, 8, '#452c5e');
      epx(g, hx + 24, 38, 18, 2, '#2f1d44');
      /* 창문 불 (깜빡임) */
      var lit = Math.floor(t * 1.4 + k) % 4 !== 0;
      epx(g, hx + 6, 38, 3, 3, lit ? '#ffd06a' : '#c98a4a');
      epx(g, hx + 15, 38, 3, 3, '#ffb84a');
      epx(g, hx + 32, 40, 2, 2, lit ? '#ffd06a' : '#c98a4a');
      epx(g, hx + 37, 40, 2, 2, '#ff9d5c');
      /* 굴뚝 연기 */
      epx(g, hx + 16, 25 - Math.round((t * 5 + k * 3) % 4), 2, 2, 'rgba(255,210,190,0.55)');
    }
    /* 전봇대 + 축 늘어진 전선 (56px 간격) */
    var poff = Math.round((t * 7) % 56);
    for (var p = -1; p < 4; p++) {
      var pxp = p * 56 - poff + 18;
      epx(g, pxp, 12, 2, 34, '#241536');
      epx(g, pxp - 5, 15, 12, 2, '#241536');
      epx(g, pxp - 3, 20, 8, 1, '#241536');
      for (var wx = 0; wx < 56; wx++) {
        var sag = Math.round(Math.sin((wx / 56) * Math.PI) * 4);
        epx(g, pxp + 1 + wx, 16 + sag, 1, 1, 'rgba(36,21,54,0.85)');
      }
    }
    /* 땅 · 길 */
    epx(g, 0, 46, W, 19, '#4b2b52');
    epx(g, 0, 46, W, 1, '#8a4a7a');
    epx(g, 0, 47, W, 3, '#5d3560');
    epx(g, 0, 50, W, 15, '#6a4164');
    epx(g, 0, 62, W, 3, '#5a3558');
    /* 인도 점선 (걸음 속도로 흐름) */
    for (var d = -1; d < 9; d++) {
      var dxp = d * 24 - Math.round((t * 38) % 24);
      epx(g, dxp, 56, 10, 2, '#8e5b7c');
    }
    /* 가로등 */
    var loff = Math.round((t * 7) % 84);
    for (var l = -1; l < 3; l++) {
      var lx = l * 84 - loff + 46;
      epx(g, lx, 26, 2, 22, '#2a183c');
      epx(g, lx - 4, 25, 8, 2, '#2a183c');
      epx(g, lx - 3, 27, 4, 2, '#ffe27a');
      g.fillStyle = 'rgba(255,226,122,0.14)';
      g.beginPath(); g.arc(lx - 1, 33, 8, 0, Math.PI * 2); g.fill();
      epx(g, lx - 1, 29, 2, 6, 'rgba(255,226,122,0.35)');
    }
    /* 캐릭터 — 빈 간식 바구니를 들고 룰루랄라 걷기 */
    var step = Math.sin(t * 9);
    var hop = Math.abs(Math.sin(t * 9)) * 2;
    var cx = 60 + Math.round(Math.sin(t * 1.4) * 2);
    var cy = 50 - Math.round(hop);
    epx(g, cx - 9, 60, 18, 2, 'rgba(20,10,30,0.45)');
    endSpr(g, endCharSpr(), cx, cy, 2, false, 1);
    /* 빈 간식 바구니 (걸음에 맞춰 살짝 흔들) */
    var bax = cx + 13, bay = cy + 4 + Math.round(step * 1.2);
    endSpr(g, 'basket', bax, bay, 2, false, 1);
    /* 빈 바구니 위 반짝임 */
    var sp = (t * 1.6) % 1;
    if (sp < 0.32) {
      epx(g, bax - 6, bay - 14, 2, 2, '#fff3c4');
      epx(g, bax + 4, bay - 17, 1, 1, '#fff3c4');
    }
    /* 룰루랄라 음표 · 하트 (도트 아이콘) */
    var nAge = (t * 0.85) % 1;
    endSpr(g, 'ico_note', cx - 12 - Math.round(nAge * 5), cy - 16 - nAge * 9, 1, false, clamp(1 - nAge, 0, 1));
    var hAge = ((t * 0.85) + 0.5) % 1;
    endSpr(g, 'ico_heart', cx - 16 - Math.round(hAge * 5), cy - 10 - hAge * 9, 1, false, clamp(0.95 - hAge, 0, 1));
    g.setTransform(1, 0, 0, 1, 0, 0);
  }

  /* 3단계 컷신 — 아침 햇살 · 따르릉 자명종 · 산더미 간식 포대 앞 비장한 앞치마 (논리 160x65, 2배 = 320x130) */
  function drawEndingCut3(t) {
    var c = $('endingCut3');
    if (!c) return;
    var g = c.getContext('2d');
    if (!g) return;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, c.width, c.height);
    g.setTransform(2, 0, 0, 2, 0, 0);
    var W = 160;
    /* 아침 하늘 */
    var bands = [
      [0, '#8fd0f5'], [10, '#b8e4fb'], [21, '#e3f5ec'], [30, '#fff3c4'], [37, '#ffe6a0'], [41, '#f7d991']
    ];
    for (var i = 0; i < bands.length; i++) {
      var y0 = bands[i][0];
      var y1 = (i + 1 < bands.length) ? bands[i + 1][0] : 42;
      epx(g, 0, y0, W, y1 - y0, bands[i][1]);
    }
    /* 아침 해 + 햇살 */
    var sunX = 24, sunY = 12;
    g.fillStyle = 'rgba(255,244,168,0.28)';
    g.beginPath(); g.moveTo(sunX, sunY); g.lineTo(96, 42); g.lineTo(56, 42); g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,244,168,0.22)';
    g.beginPath(); g.moveTo(sunX, sunY); g.lineTo(150, 42); g.lineTo(118, 42); g.closePath(); g.fill();
    for (var sy = -9; sy <= 9; sy++) {
      var half = Math.round(Math.sqrt(Math.max(0, 9 * 9 - sy * sy)));
      epx(g, sunX - half, sunY + sy, half * 2 + 1, 1, '#ffe27a');
    }
    epx(g, sunX - 5, sunY - 4, 8, 5, '#fff6c0');
    /* 흘러가는 흰 구름 */
    var co = (t * 3.0) % 200;
    for (var ci = 0; ci < 3; ci++) {
      var clx = 170 - co + ci * 70;
      epx(g, clx, 12 + (ci % 2) * 8, 20, 3, 'rgba(255,255,255,0.85)');
      epx(g, clx + 5, 9 + (ci % 2) * 8, 10, 3, 'rgba(255,255,255,0.92)');
    }
    /* 마루 바닥 */
    epx(g, 0, 41, W, 24, '#f2d7a0');
    epx(g, 0, 41, W, 1, '#cfa268');
    epx(g, 0, 48, W, 1, '#e0bd82');
    epx(g, 0, 56, W, 1, '#e0bd82');
    epx(g, 0, 63, W, 2, '#d9b372');
    /* 창문 (햇살 들어오는 창) */
    epx(g, 6, 4, 26, 24, '#fff6dc');
    epx(g, 6, 4, 26, 2, '#b98f6e'); epx(g, 6, 26, 26, 2, '#b98f6e');
    epx(g, 6, 4, 2, 24, '#b98f6e'); epx(g, 30, 4, 2, 24, '#b98f6e');
    epx(g, 18, 4, 2, 24, '#b98f6e'); epx(g, 6, 15, 26, 2, '#b98f6e');
    epx(g, 32, 27, 92, 2, 'rgba(255,239,160,0.32)');

    /* 산더미처럼 쌓인 새 간식 포대 (오른쪽) */
    var bagW = 10, bagH = 9;
    var pileRows = 6;
    for (var r = 0; r < pileRows; r++) {
      var n = pileRows - r;
      var x0 = 94 + r * 5;
      var yTop = 51 - r * 7;
      for (var bi = 0; bi < n; bi++) {
        var bagX = x0 + bi * bagW;
        var jig = (t < 1.1 && ((Math.floor(t * 18) + bi + r) % 5 === 0)) ? 1 : 0;
        var bagName = ((bi + r) % 2 === 0) ? 'icon_pouch' : 'icon_pouch_alt';
        endSpr(g, bagName, bagX + 5, yTop + 4 - jig, 1, false, 1);
      }
    }
    /* 포대 산 위 반짝임 */
    var spark = (t * 2.2) % 1;
    if (spark < 0.4) {
      epx(g, 132, 12, 2, 2, '#ffffff');
      epx(g, 104, 26, 1, 1, '#fff6c0');
      epx(g, 148, 38, 1, 1, '#fff6c0');
    }

    /* 따르릉 울리는 도트 자명종 */
    var ring = Math.floor(t * 26) % 2;
    var ax = 40 + (ring ? 1 : -1) * (t < 1.5 ? 1 : 0);
    var ay = 48 + (ring ? 0 : 1) * (t < 1.5 ? 1 : 0);
    epx(g, ax - 11, 59, 22, 2, 'rgba(74,47,34,0.25)');
    endSpr(g, 'alarm_clock', ax, ay, 2, false, 1);
    /* 자명종 울림 표시 (좌우로 퍼지는 도트 · 진동선) */
    for (var sside = -1; sside <= 1; sside += 2) {
      for (var ri = 0; ri < 3; ri++) {
        if ((Math.floor(t * 14) + ri + (sside > 0 ? 1 : 0)) % 2 === 0) {
          epx(g, ax + sside * (16 + ri * 4), ay - 6 + ri * 4, 2, 2, '#e0455f');
          epx(g, ax + sside * (14 + ri * 4), ay - 2 + ri * 3, 1, 1, '#ff8b9c');
        }
      }
    }
    var nAge = (t * 1.3) % 1;
    endSpr(g, 'ico_note', ax + 15, ay - 12 - nAge * 8, 1, false, clamp(1 - nAge, 0, 1));
    var nAge2 = ((t * 1.3) + 0.5) % 1;
    endSpr(g, 'ico_note', ax - 15, ay - 10 - nAge2 * 8, 1, true, clamp(1 - nAge2, 0, 1));

    /* 캐릭터 — 비장하게 앞치마를 매는 중 */
    var tieStart = 0.8, tieEnd = 1.5;
    var bounce = 0;
    if (t >= 0.9 && t < 1.35) bounce = Math.round(Math.abs(Math.sin((t - 0.9) * 14)) * 2);
    else if (t >= tieEnd) bounce = Math.round(Math.abs(Math.sin(t * 6)) * 1);
    var cx = 76, cy = 48 - bounce;
    epx(g, cx - 10, 60, 20, 2, 'rgba(74,47,34,0.22)');
    endSpr(g, endCharSpr(), cx, cy, 2, false, 1);

    if (t < tieStart) {
      /* 앞치마를 양손으로 펼쳐 드는 단계 */
      var flap = Math.round(Math.sin(t * 15) * 1);
      var topY = cy - 26 + flap;
      epx(g, cx - 9, topY - 1, 18, 16, '#4a2f22');
      epx(g, cx - 8, topY, 16, 14, '#fffaf1');
      epx(g, cx - 8, topY + 5, 16, 1, '#e6d3bf');
      epx(g, cx - 3, topY - 3, 1, 3, '#fffaf1');
      epx(g, cx + 2, topY - 3, 1, 3, '#fffaf1');
      epx(g, cx - 2, topY + 12, 4, 2, '#ff8fb0');
    } else if (t < tieEnd) {
      /* 앞치마가 몸에 내려와 매는 단계 */
      var p = clamp((t - tieStart) / (tieEnd - tieStart), 0, 1);
      var slide = Math.round((1 - p) * 14);
      drawEndApron(g, cx, cy - slide, false);
      if (p > 0.55) drawEndApron(g, cx, cy, false);
      if (p < 0.55) {
        epx(g, cx - 9, cy - 22 - slide, 18, 15, '#4a2f22');
        epx(g, cx - 8, cy - 21 - slide, 16, 13, '#fffaf1');
        epx(g, cx - 8, cy - 16 - slide, 16, 1, '#e6d3bf');
      }
    } else {
      /* 앞치마 완성 — 비장한 확정 포즈 */
      drawEndApron(g, cx, cy, true);
      /* 매듭 반짝임 */
      var bt = t - tieEnd;
      if (bt < 0.4) {
        var bs = Math.floor((bt / 0.4) * 3);
        epx(g, cx + 7 + bs * 2, cy + 2 - bs, 2, 2, '#fff6c0');
        epx(g, cx - 9 - bs, cy + 3 + bs, 1, 1, '#ff8fb0');
      }
      /* 각오의 느낌표 (도트) */
      var ex = cx + 14, ey = cy - 17;
      epx(g, ex, ey, 2, 6, '#ff5f8d');
      epx(g, ex, ey + 8, 2, 2, '#ff5f8d');
      if (Math.floor(t * 8) % 2 === 0) epx(g, ex - 4, ey - 2, 1, 1, '#ffd257');
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
  }

  /* 캐릭터 몸 위에 덧입히는 도트 앞치마 (흰 천 + 분홍 리본) */
  function drawEndApron(g, cx, cy, tied) {
    /* 어깨끈 */
    epx(g, cx - 3, cy - 3, 1, 4, '#fffaf1');
    epx(g, cx + 2, cy - 3, 1, 4, '#fffaf1');
    /* 가슴 덮개 */
    epx(g, cx - 4, cy + 1, 8, 5, '#b98f6e');
    epx(g, cx - 3, cy + 2, 6, 3, '#fffaf1');
    /* 허리 · 스커트 */
    epx(g, cx - 6, cy + 5, 12, 1, '#b98f6e');
    epx(g, cx - 6, cy + 6, 12, 7, '#b98f6e');
    epx(g, cx - 5, cy + 6, 10, 6, '#fffaf1');
    epx(g, cx - 5, cy + 9, 10, 1, '#e6d3bf');
    if (tied) {
      /* 옆에서 묶인 분홍 리본 */
      epx(g, cx + 5, cy + 5, 2, 3, '#ff8fb0');
      epx(g, cx + 7, cy + 4, 3, 2, '#ffd0de');
      epx(g, cx + 7, cy + 7, 3, 2, '#ffd0de');
      epx(g, cx + 5, cy + 6, 1, 1, '#e0455f');
    }
  }

  function renderEnding() {
    if (G.mode !== 'ending') return;
    if (END.stage === 2) drawEndingCut2(END.t);
    else if (END.stage === 3) drawEndingCut3(END.t);
  }

  /* ═══════════ HUD ═══════════ */
  var heartCanvases = [];
  var hudCache = { hp: -1, maxHp: -1, lv: -1, fed: -1, xp: -1, t: -1, inv: '' };

  function buildHearts() {
    var wrap = $('hearts');
    if (!wrap) return;
    wrap.innerHTML = '';
    heartCanvases = [];
    for (var i = 0; i < 5; i++) {
      var c = document.createElement('canvas');
      c.width = 21; c.height = 18;
      wrap.appendChild(c);
      heartCanvases.push(c);
    }
  }

  function drawHearts() {
    var s = SPR.heart;
    for (var i = 0; i < heartCanvases.length; i++) {
      var c = heartCanvases[i];
      var g = c.getContext('2d');
      if (!g || !s) continue;
      g.clearRect(0, 0, 21, 18);
      var seg = player ? clamp((player.hp - (player.maxHp / 5) * i) / (player.maxHp / 5), 0, 1) : 1;
      g.globalAlpha = seg > 0.01 ? 1 : 0.2;
      g.imageSmoothingEnabled = false;
      g.drawImage(s.canvas, 0, 0, s.w, s.h, 0, 0, 21, 18);
      g.globalAlpha = 1;
    }
  }

  function makeInvSlot(sprName, lv, maxLv, isPassive) {
    var slot = document.createElement('div');
    slot.className = 'inv-slot' + (isPassive ? ' is-passive' : '') + (lv >= maxLv ? ' is-max' : '');
    var cv = document.createElement('canvas');
    cv.width = 22; cv.height = 22;
    var g = cv.getContext('2d');
    var s = SPR[sprName];
    if (g && s) {
      g.imageSmoothingEnabled = false;
      var sc = Math.max(1, Math.floor(20 / Math.max(s.w, s.h)));
      var w = s.w * sc, h = s.h * sc;
      g.drawImage(s.canvas, 0, 0, s.w, s.h, Math.round((22 - w) / 2), Math.round((22 - h) / 2), w, h);
    }
    var badge = document.createElement('span');
    badge.className = 'inv-lv';
    badge.textContent = lv >= maxLv ? 'M' : String(lv);
    slot.appendChild(cv);
    slot.appendChild(badge);
    return slot;
  }

  function renderInvBar() {
    var wEl = $('invWeapons'), pEl = $('invPassives');
    if (!wEl || !pEl || !player) return;
    wEl.innerHTML = '';
    pEl.innerHTML = '';
    var wid, pid;
    for (wid in WEAPONS) {
      if (!WEAPONS.hasOwnProperty(wid)) continue;
      var wlv = player.weapons[wid] || 0;
      if (wlv > 0) wEl.appendChild(makeInvSlot(WEAPONS[wid].spr, wlv, WEAPONS[wid].max, false));
    }
    for (pid in PASSIVES) {
      if (!PASSIVES.hasOwnProperty(pid)) continue;
      var plv = player.passives[pid] || 0;
      if (plv > 0) pEl.appendChild(makeInvSlot(PASSIVES[pid].spr, plv, PASSIVES[pid].max, true));
    }
  }

  function invCacheKey() {
    if (!player) return '';
    var partsKey = [], k;
    for (k in WEAPONS) {
      if (WEAPONS.hasOwnProperty(k) && player.weapons[k]) partsKey.push('w' + k + player.weapons[k]);
    }
    for (k in PASSIVES) {
      if (PASSIVES.hasOwnProperty(k) && player.passives[k]) partsKey.push('p' + k + player.passives[k]);
    }
    return partsKey.join(',');
  }

  function syncHud(force) {
    if (!player) return;
    var hpKey = Math.round(player.hp);
    var maxKey = Math.round(player.maxHp);
    if (force || hpKey !== hudCache.hp || maxKey !== hudCache.maxHp) {
      hudCache.hp = hpKey;
      hudCache.maxHp = maxKey;
      drawHearts();
      if ($('hpNum')) $('hpNum').textContent = hpKey + '/' + maxKey;
    }
    var ik = invCacheKey();
    if (force || ik !== hudCache.inv) {
      hudCache.inv = ik;
      renderInvBar();
    }
    if (force || player.level !== hudCache.lv) {
      hudCache.lv = player.level;
      $('lvText').textContent = String(player.level);
    }
    var pct = Math.round(clamp(player.xp / player.xpNeed, 0, 1) * 100);
    if (force || pct !== hudCache.xp) {
      hudCache.xp = pct;
      $('xpFill').style.width = pct + '%';
      if ($('xpNum')) $('xpNum').textContent = Math.floor(player.xp) + '/' + player.xpNeed;
    }
    if (force || G.fed !== hudCache.fed) {
      hudCache.fed = G.fed;
      $('fedText').textContent = String(G.fed);
    }
    var ts = Math.floor(G.t);
    if (force || ts !== hudCache.t) {
      hudCache.t = ts;
      $('timer').textContent = fmtTime(G.t);
    }
    updateBuffHud(force);
    if (boss) {
      $('bossBarWrap').hidden = false;
      var bp = Math.round(clamp(boss.feed / boss.need, 0, 1) * 100);
      $('bossFill').style.width = bp + '%';
    } else {
      $('bossBarWrap').hidden = true;
    }
  }

  /* ═══════════ 입력 ═══════════ */
  var keys = {};
  var joyActive = false;
  var joyId = null;
  var joyOx = 0, joyOy = 0;
  var joyDx = 0, joyDy = 0;

  function keyDir() {
    var x = 0, y = 0;
    if (keys['ArrowLeft'] || keys['a'] || keys['A']) x -= 1;
    if (keys['ArrowRight'] || keys['d'] || keys['D']) x += 1;
    if (keys['ArrowUp'] || keys['w'] || keys['W']) y -= 1;
    if (keys['ArrowDown'] || keys['s'] || keys['S']) y += 1;
    return { x: x, y: y };
  }

  function onKeyDown(e) {
    var k = e.key;
    var code = e.code || '';
    /* 캡처 도구(Shift+Win+S)나 브라우저 단축키처럼 조합키가 섞인 입력은
       이동키로 쓰지 않고, 눌린 채 남은 이동키도 함께 풀어 준다 */
    if (e.metaKey || e.ctrlKey || e.altKey) {
      clearInput();
      return;
    }
    keys[k] = true;
    /* 레벨업 카드 선택: 1 / 2 / 3 (숫자패드 포함) */
    if (G.mode === 'levelup') {
      var idx = -1;
      if (k === '1' || code === 'Digit1' || code === 'Numpad1') idx = 0;
      else if (k === '2' || code === 'Digit2' || code === 'Numpad2') idx = 1;
      else if (k === '3' || code === 'Digit3' || code === 'Numpad3') idx = 2;
      if (idx >= 0) {
        if (e.preventDefault) e.preventDefault();
        chooseCardIndex(idx);
        return;
      }
    }
    if (G.mode === 'chest') {
      if (k === ' ' || k === 'Spacebar' || k === 'Enter' || k === '1' || code === 'Digit1' || code === 'Numpad1') {
        if (e.preventDefault) e.preventDefault();
        closeChestModal();
      }
      return;
    }
    /* v2.4 클리어 엔딩: 클릭과 같은 역할 — 1단계 도장 넘기기 · 3단계 컷신 건너뛰기 */
    if (G.mode === 'ending') {
      if (k === ' ' || k === 'Spacebar' || k === 'Enter') {
        if (e.preventDefault) e.preventDefault();
        advanceEnding();
      }
      return;
    }
    if (k === ' ' || k === 'Spacebar') {
      e.preventDefault();
      if (G.mode === 'over') finishOver();
    }
    if (k === 'Escape' || k === 'p' || k === 'P') togglePause();
    /* 배속 버튼과 같은 순환: 1× → 1.5× → 2× → 3× (누르고 있을 때 연속으로 돌지 않게 repeat은 무시)
       '마법의 게임 배속'을 사기 전에는 잠금(상점에서 해금 가능 토스트) */
    if ((k === 't' || k === 'T') && !e.repeat && (G.mode === 'playing' || G.mode === 'paused' || G.mode === 'levelup')) cycleSpeed();
    /* M: 미니맵 표시/숨김 ('다 보여 지도'를 사기 전에는 잠금) */
    if ((k === 'm' || k === 'M') && !e.repeat) toggleMap();
    if (G.mode === 'playing' && !G.moved) markMoved();
  }
  function onKeyUp(e) { keys[e.key] = false; }

  /* 눌린 키·조이스틱을 모두 놓은 상태로 만든다.
     포커스가 빠지거나(캡처 도구·Alt+Tab) 일시정지·레벨업·게임오버로
     화면이 바뀔 때 한쪽으로 계속 걸어가는 일이 없도록. */
  function clearInput() {
    for (var k in keys) {
      if (keys.hasOwnProperty(k)) keys[k] = false;
    }
    joyActive = false;
    joyId = null;
    joyDx = 0;
    joyDy = 0;
    var joy = $('joy');
    if (joy) joy.hidden = true;
  }

  function markMoved() {
    G.moved = true;
    $('hint').hidden = true;
  }

  function onPointerDown(e) {
    if (G.mode !== 'playing') return;
    if (joyActive) return;
    ensureAudio();
    var rect = canvas.getBoundingClientRect();
    joyActive = true;
    joyId = e.pointerId;
    joyOx = e.clientX;
    joyOy = e.clientY;
    joyDx = 0; joyDy = 0;
    var joy = $('joy');
    joy.hidden = false;
    joy.style.left = (e.clientX - rect.left) + 'px';
    joy.style.top = (e.clientY - rect.top) + 'px';
    var knob = $('joyKnob');
    knob.style.transform = 'translate(0px, 0px)';
    if (canvas.setPointerCapture && e.pointerId !== undefined) {
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* 무시 */ }
    }
    markMoved();
  }

  function onPointerMove(e) {
    if (!joyActive || e.pointerId !== joyId) return;
    var dx = e.clientX - joyOx;
    var dy = e.clientY - joyOy;
    var maxR = 34;
    var len = Math.sqrt(dx * dx + dy * dy);
    if (len > maxR) { dx = dx / len * maxR; dy = dy / len * maxR; }
    joyDx = dx / maxR;
    joyDy = dy / maxR;
    var knob = $('joyKnob');
    knob.style.transform = 'translate(' + Math.round(dx) + 'px,' + Math.round(dy) + 'px)';
  }

  function onPointerUp(e) {
    if (!joyActive) return;
    if (e && e.pointerId !== undefined && e.pointerId !== joyId) return;
    joyActive = false;
    joyId = null;
    joyDx = 0; joyDy = 0;
    $('joy').hidden = true;
  }

  /* ═══════════ 일시정지 ═══════════ */
  function togglePause() {
    if (G.mode === 'playing') {
      clearInput();
      G.mode = 'paused';
      $('pauseScreen').hidden = false;
      drawPauseChar();
    } else if (G.mode === 'paused') {
      clearInput();
      G.mode = 'playing';
      $('pauseScreen').hidden = true;
    }
  }

  /* 일시정지 → "여기까지만 하기": 바로 게임오버 컷신으로 넘어가며 기록도 저장된다
     단, 플레이 15초 안에 마쳤으면 포만감을 소모하지 않는다 */
  function endRunNow() {
    if (G.mode !== 'paused') return;
    $('pauseScreen').hidden = true;
    G.earlyEnd = G.t < EARLY_END_SEC;
    startGameOver();
  }

  function toggleMute() {
    muted = !muted;
    saveStr(KEY.muted, muted ? '1' : '0');
    updateMuteBtn();
    bgmApply();
    if (!muted && bgmOn && (G.mode === 'playing' || G.mode === 'levelup' || G.mode === 'paused')) bgmPlay();
  }
  function updateMuteBtn() {
    var b = $('muteBtn');
    if (!b) return;
    var c = b.querySelector('canvas.dot-ico');
    if (c) setDotIcon(c, muted ? 'speaker_off' : 'speaker_on');
    b.setAttribute('aria-label', muted ? '소리 켜기' : '소리 끄기');
    b.setAttribute('title', muted ? '소리 켜기' : '소리 끄기');
  }

  /* ═══════════ 업데이트 ═══════════ */
  function update(dt) {
    G.frame++;
    G.t += dt;

    /* v2.5: 30초 랜덤 버프 타이머 — update()는 playing일 때만 돌아서 일시정지·레벨업 창 중에는 멈춘다 */
    if (runBuff) {
      runBuff.remain -= dt;
      if (runBuff.remain <= 0) expireRunBuff();
    }

    /* v2.4: 한 판 30분(1800초)에 도달하면 게임오버 대신 30분 완주 클리어 엔딩 */
    if (G.t >= RUN_LIMIT_SEC) {
      G.t = RUN_LIMIT_SEC;
      startEnding();
      return;
    }

    /* 플레이어 이동 */
    var dir = keyDir();
    var ix = dir.x, iy = dir.y;
    if (joyActive) { ix += joyDx; iy += joyDy; }
    var mag = Math.sqrt(ix * ix + iy * iy);
    if (mag > 1) { ix /= mag; iy /= mag; }
    if (mag > 0.08) {
      player.vx = ix * player.speed;
      player.vy = iy * player.speed;
      player.walk += dt * (4 + mag * 6);
      if (Math.abs(ix) > 0.1) player.flip = ix < 0;
    } else {
      player.vx *= 0.7;
      player.vy *= 0.7;
      player.walk += dt * 1.4;
    }
    player.x = clamp(player.x + player.vx * dt, -ARENA + ARENA_PAD, ARENA - ARENA_PAD);
    player.y = clamp(player.y + player.vy * dt, -ARENA + ARENA_PAD, ARENA - ARENA_PAD);
    if (player.invuln > 0) player.invuln -= dt;
    if (player.squash > 0) player.squash -= dt;

    /* 카메라 — 플레이어에 딱 고정해 느린 이동 시 도트 떨림/깨짐 방지 */
    G.camX = clampCam(player.x, VW);
    G.camY = clampCam(player.y, VH);
    if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 26);

    /* 무기 발사 */
    for (var wid in player.weapons) {
      if (!player.weapons.hasOwnProperty(wid)) continue;
      var wdef = WEAPONS[wid];
      if (!wdef) continue;
      var lv = player.weapons[wid];
      player.fireT[wid] = (player.fireT[wid] || 0) - dt;
      if (player.fireT[wid] <= 0) {
        player.fireT[wid] = wdef.cd(lv) * (player.cdMul || 1);
        wdef.fire(lv);
      }
    }

    /* 적 스폰 (25분에 걸쳐 점점 뜨겁게, 기존 대비 +40%) */
    G.spawnT -= dt;
    if (G.spawnT <= 0) {
      var spP = tempoProgress();
      var interval = clamp(0.45 - 0.35 * Math.pow(spP, 0.72), 0.10, 0.45);
      G.spawnT = interval * rand(0.75, 1.25);
      var burst = 1 + (Math.random() < spP * 0.9 ? 1 : 0) + (G.t > 300 && Math.random() < (spP - 0.2) * 0.8 ? 1 : 0);
      for (var b2 = 0; b2 < burst; b2++) spawnEnemy();
      var maxMobs = Math.round(130 + 110 * spP);
      if (enemies.length > maxMobs) enemies.splice(0, enemies.length - maxMobs);
    }

    /* 보스 예고 */
    if (!boss && G.nextBossAt > 0 && G.t >= G.nextBossAt - 2.4 && G.bossWarnT <= 0) {
      G.bossWarnT = 2.4;
      $('bossWarn').hidden = false;
      sfx('warn');
    }
    if (G.bossWarnT > 0) {
      G.bossWarnT -= dt;
      if (G.bossWarnT <= 0) {
        $('bossWarn').hidden = true;
        G.nextBossAt = G.t + 60;
        spawnBoss();
      }
    }

    /* 적 업데이트 */
    for (var i = enemies.length - 1; i >= 0; i--) {
      var e = enemies[i];
      e.bob += dt * 5;
      if (e.squash > 0) e.squash -= dt;
      if (e.flashT > 0) e.flashT -= dt;
      if (e.slowT > 0) e.slowT -= dt;
      if (e.kx || e.ky) {
        e.x = clamp(e.x + (e.kx || 0) * dt, -ARENA + 6, ARENA - 6);
        e.y = clamp(e.y + (e.ky || 0) * dt, -ARENA + 6, ARENA - 6);
        var kbDecay = Math.max(0, 1 - dt * 10);
        e.kx = (e.kx || 0) * kbDecay;
        e.ky = (e.ky || 0) * kbDecay;
        if (Math.abs(e.kx) < 0.5) e.kx = 0;
        if (Math.abs(e.ky) < 0.5) e.ky = 0;
      }
      if (e.state === 'walk') {
        /* 고구마 잔향 도트딜 틱 처리 (중첩 불가) */
        if (e.dotTicks > 0) {
          e.dotTimer -= dt;
          if (e.dotTimer <= 0) {
            e.dotTicks--;
            e.dotTimer = 1.5;
            var ddmg = e.dotDmg || 0.5;
            e.fed += ddmg;
            e.flashT = 0.06;
            texts.push({
              k: 'dmg', x: e.x + rand(-4, 4), y: e.y - 12,
              txt: fmtDmg(ddmg), life: 0.45, maxLife: 0.45,
              color: '#f2a93c', stroke: '#fff9eb', size: 6, vy: -16
            });
            if (e.fed >= e.need) {
              e.dotTicks = 0;
              satisfyEnemy(e);
              continue;
            }
          }
        }
        var dx = player.x - e.x, dy = player.y - e.y;
        var d = Math.sqrt(dx * dx + dy * dy) || 1;
        /* 좌우 흔들림(wob)을 줄여 이동 시 픽셀 계단 떨림/지글거림 최소화 */
        var wob = Math.sin(e.bob + e.wob) * 0.08;
        var nx = dx / d, ny = dy / d;
        var spdMul = e.slowT > 0 ? 0.62 : 1;
        e.x += (nx - ny * wob) * e.spd * spdMul * dt;
        e.y += (ny + nx * wob) * e.spd * spdMul * dt;
        e.flip = dx < 0;
        if (d < e.r + 7) {
          hurtPlayer(e.dmg);
          if (G.mode !== 'playing') return;
        }
      } else if (e.state === 'happy') {
        e.st += dt;
        if (e.st > 1.35) { poofEnemy(e); enemies.splice(i, 1); }
      }
    }

    /* 적끼리 겹치지 않게 살짝 밀어내기 */
    for (var si = 0; si < enemies.length; si++) {
      var a1 = enemies[si];
      if (!a1 || a1.state !== 'walk') continue;
      for (var sj = si + 1; sj < enemies.length; sj++) {
        var a2 = enemies[sj];
        if (!a2 || a2.state !== 'walk') continue;
        var sx2 = a2.x - a1.x, sy2 = a2.y - a1.y;
        var d2 = sx2 * sx2 + sy2 * sy2;
        var minD = (a1.r + a2.r) * 0.95;
        if (d2 < minD * minD && d2 > 0.0001) {
          var dd2 = Math.sqrt(d2);
          var push = (minD - dd2) * 0.5;
          var ux2 = sx2 / dd2, uy2 = sy2 / dd2;
          a1.x -= ux2 * push; a1.y -= uy2 * push;
          a2.x += ux2 * push; a2.y += uy2 * push;
        }
      }
    }

    /* 보스 업데이트 */
    if (boss) {
      boss.bob += dt * 4;
      if (boss.squash > 0) boss.squash -= dt;
      if (boss.flashT > 0) boss.flashT -= dt;
      if (boss.slowT > 0) boss.slowT -= dt;
      if (boss.state === 'walk') {
        if (boss.dotTicks > 0) {
          boss.dotTimer -= dt;
          if (boss.dotTimer <= 0) {
            boss.dotTicks--;
            boss.dotTimer = 1.5;
            var bddmg = boss.dotDmg || 0.5;
            boss.feed += bddmg;
            boss.flashT = 0.06;
            texts.push({
              k: 'dmg', x: boss.x + rand(-8, 8), y: boss.y - 20,
              txt: fmtDmg(bddmg), life: 0.48, maxLife: 0.48,
              color: '#f2a93c', stroke: '#fff9eb', size: 7, vy: -16
            });
            if (boss.feed >= boss.need) satisfyBoss();
          }
        }
        if (boss.state === 'walk') {
          var bdx = player.x - boss.x, bdy = player.y - boss.y;
          var bd = Math.sqrt(bdx * bdx + bdy * bdy) || 1;
          var bSpdMul = boss.slowT > 0 ? 0.78 : 1;
          boss.x = clamp(boss.x + (bdx / bd) * boss.spd * bSpdMul * dt, -ARENA + 14, ARENA - 14);
          boss.y = clamp(boss.y + (bdy / bd) * boss.spd * bSpdMul * dt, -ARENA + 14, ARENA - 14);
          boss.flip = bdx < 0;
          if (bd < boss.r + 7) {
            hurtPlayer(boss.dmg);
            if (G.mode !== 'playing' || !boss) return;
          }
          if (boss.x > player.x - VW && boss.x < player.x + VW && boss.y > player.y - VH && boss.y < player.y + VH) boss.seen = Math.min(1, boss.seen + dt);
        }
      } else if (boss.state === 'balloon') {
        boss.st += dt;
        if (boss.st > 0.9) { boss.state = 'float'; boss.st = 0; }
      } else if (boss.state === 'float') {
        boss.st += dt;
        boss.y -= (18 + boss.st * 26) * dt;
        boss.x += Math.sin(boss.st * 3) * 14 * dt;
        if (Math.random() < dt * 12) {
          drops.push({ x: boss.x + rand(-16, 16), y: boss.y + rand(-8, 8), vx: rand(-20, 20), vy: rand(-10, 20), t: 0, big: true, mag: false });
        }
        if (boss.st > 2.6) {
          for (var k = 0; k < 18; k++) {
            parts.push({ k: 'heart', x: boss.x + rand(-18, 18), y: boss.y + rand(-14, 14), vx: rand(-30, 30), vy: rand(-50, -10), life: 1.4, maxLife: 1.4 });
          }
          parts.push({ k: 'poof', x: boss.x, y: boss.y, r: 4, rMax: 30, life: 0.5, maxLife: 0.5 });
          if (!boss.rewardDropped) {
            boss.rewardDropped = true;
            G.bossKills = (G.bossKills || 0) + 1;   /* 보스 처치 1마리 → 15 발바닥 코인 */
            dropBossReward(boss.x, boss.y);
            sfx('bossdown');
          }
          G.fed += 5;
          G.shake = 5;
          sfx('balloon');
          boss = null;
          $('bossBarWrap').hidden = true;
        }
      }
    }

    /* 탄환 업데이트 */
    for (var bi = 0; bi < bullets.length; bi++) {
      var b = bullets[bi];
      b.life -= dt;
      if (b.rot !== undefined && b.spin) b.rot += b.spin * dt;

      if (b.arc) {
        b.t += dt;
        var pr = clamp(b.t / b.dur, 0, 1);
        b.x = b.sx + (b.tx - b.sx) * pr;
        b.y = b.sy + (b.ty - b.sy) * pr;
        b.z = Math.sin(pr * Math.PI) * 16;
        if (pr >= 1) { explodeTuna(b); b.dead = true; }
        continue;
      }

      if (b.boomer) {
        b.travelled += Math.sqrt(b.vx * b.vx + b.vy * b.vy) * dt;
        if (b.phase === 'out' && b.travelled > b.range) {
          b.phase = 'back';
          b.hits = {};
        }
        if (b.phase === 'back') {
          var ddx = player.x - b.x, ddy = player.y - b.y;
          var dd = Math.sqrt(ddx * ddx + ddy * ddy) || 1;
          b.vx = (ddx / dd) * 235 * WORLD_SPEED;
          b.vy = (ddy / dd) * 235 * WORLD_SPEED;
          if (dd < 9) { b.dead = true; continue; }
        }
      }

      b.x += b.vx * dt;
      b.y += b.vy * dt;

      /* 충돌 */
      for (var ei = 0; ei < enemies.length; ei++) {
        var en = enemies[ei];
        if (en.state !== 'walk' || b.hits[en.id]) continue;
        var rr = b.r + en.r;
        if (dist2(b.x, b.y, en.x, en.y) < rr * rr) {
          var bspd = Math.sqrt(b.vx * b.vx + b.vy * b.vy) || 1;
          var kbAmt = b.kb || 0;
          damageEnemy(en, b.dmg, (b.vx / bspd) * kbAmt, (b.vy / bspd) * kbAmt, b.slowDur || 0);
          b.hits[en.id] = true;
          if (b.pierce <= 0) { b.dead = true; break; }
          b.pierce--;
        }
      }
      if (b.dead) continue;

      if (boss && boss.state === 'walk' && !b.hits.boss) {
        var rr2 = b.r + boss.r;
        if (dist2(b.x, b.y, boss.x, boss.y) < rr2 * rr2) {
          damageBoss(b.dmg, b.slowDur || 0);
          b.hits.boss = true;
          if (b.pierce <= 0) b.dead = true;
          else b.pierce--;
        }
      }

      if (b.life <= 0) b.dead = true;
    }
    for (var bri = bullets.length - 1; bri >= 0; bri--) {
      if (bullets[bri].dead) bullets.splice(bri, 1);
    }

    /* 하트(경험치) 업데이트 — 선회 없이 곧장 빨려 들어간다 */
    for (var di = drops.length - 1; di >= 0; di--) {
      var dp = drops[di];
      dp.t += dt;
      var mdx = player.x - dp.x, mdy = player.y - dp.y;
      var md = Math.sqrt(mdx * mdx + mdy * mdy) || 0.0001;
      var inRange = dp.mag || md < player.magnet;
      if (inRange) {
        dp.mag = true;
        /* 방향으로만 속도를 잡아 관성으로 맴돌지 않게 한다 (추적 속도 추가 -30%) */
        var sp = ((dp.fast ? 520 : 300) + (1 - clamp(md / 110, 0, 1)) * 150) * 0.49;
        var ka = Math.min(1, dt * 15);
        dp.vx += ((mdx / md) * sp - dp.vx) * ka;
        dp.vy += ((mdy / md) * sp - dp.vy) * ka;
      } else {
        /* 자석 범위 밖의 하트는 바닥에 그대로 머문다 — 직접 가서 줍는 재미 */
        dp.vx *= 0.88;
        dp.vy *= 0.88;
      }
      dp.x += dp.vx * dt;
      dp.y += dp.vy * dt;
      /* 흡수 판정: 가까워졌거나 이번 프레임에 플레이어를 지나쳤으면 바로 먹는다 */
      var ndx = player.x - dp.x, ndy = player.y - dp.y;
      var nd = Math.sqrt(ndx * ndx + ndy * ndy);
      if (nd < 10 || (inRange && md < 16 && nd >= md)) {
        collectDrop(dp);
        drops.splice(di, 1);
        continue;
      }
      if (dp.t > 90) drops.splice(di, 1);
    }

    /* 보스 보상 아이템 */
    updateRewards(dt);

    /* 파티클 */
    for (var pi = parts.length - 1; pi >= 0; pi--) {
      var pt = parts[pi];
      pt.life -= dt;
      if (pt.k === 'snack') {
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vx *= 0.965;
        pt.vy *= 0.965;
        pt.z += pt.vz * dt;
        pt.vz -= 240 * dt;
        pt.rot += pt.spin * dt * 0.3;
        if (pt.z < 0) { pt.z = 0; pt.vz = -pt.vz * 0.42; pt.spin *= 0.6; }
      } else if (pt.k === 'heart') {
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vy += 30 * dt;
      } else if (pt.k === 'warm') {
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vy += 8 * dt;
      } else if (pt.k === 'ring' || pt.k === 'poof') {
        var pr2 = 1 - pt.life / pt.maxLife;
        pt.rr = pt.r + (pt.rMax - pt.r) * pr2;
      }
      if (pt.life <= 0) parts.splice(pi, 1);
    }

    /* 텍스트 */
    for (var ti = texts.length - 1; ti >= 0; ti--) {
      var tx2 = texts[ti];
      tx2.life -= dt;
      tx2.y += (tx2.vy || 0) * dt;
      if (tx2.life <= 0) texts.splice(ti, 1);
    }

    syncHud(false);
    if (G.hintT > 0) {
      G.hintT -= dt;
      if (G.hintT <= 0) $('hint').hidden = true;
    }
  }

  function explodeTuna(b) {
    parts.push({ k: 'ring', x: b.tx, y: b.ty, r: 4, rMax: b.radius, life: 0.34, maxLife: 0.34, color: '#ffcf5c' });
    parts.push({ k: 'poof', x: b.tx, y: b.ty, r: 4, rMax: b.radius * 0.9, life: 0.4, maxLife: 0.4 });
    parts.push({ k: 'star', x: b.tx, y: b.ty, life: 0.3, maxLife: 0.3 });
    for (var i = 0; i < enemies.length; i++) {
      var e = enemies[i];
      if (e.state !== 'walk') continue;
      if (dist2(e.x, e.y, b.tx, b.ty) < b.radius * b.radius) {
        var tdx = e.x - b.tx, tdy = e.y - b.ty;
        var td = Math.sqrt(tdx * tdx + tdy * tdy) || 1;
        damageEnemy(e, b.dmg, (tdx / td) * 44, (tdy / td) * 44, 0);
      }
    }
    if (boss && boss.state === 'walk' && dist2(boss.x, boss.y, b.tx, b.ty) < (b.radius + boss.r) * (b.radius + boss.r)) damageBoss(b.dmg, 0);
    G.shake = Math.max(G.shake, 3);
    sfx('poof');
  }

  /* ═══════════ 게임오버 연출 ═══════════ */
  function updateOver(dt) {
    over.t += dt;

    if (!over.spawned && over.t > 0.55) {
      over.spawned = true;
      var count = 8;
      var isDog = player.char === 'dog';
      var mobs = isDog ? ['cat_cheese', 'dog_maltese', 'cat_black'] : ['dog_shiba', 'cat_cheese', 'dog_maltese'];
      for (var i = 0; i < count; i++) {
        var ang = (i / count) * TAU + rand(-0.2, 0.2);
        var dist0 = 90;
        var tx = player.x + Math.cos(ang) * (34 + (i % 3) * 5);
        var ty = player.y + Math.sin(ang) * (26 + (i % 2) * 6) + 6;
        friends.push({
          x: player.x + Math.cos(ang) * dist0,
          y: player.y + Math.sin(ang) * dist0 * 0.85,
          tx: tx, ty: ty,
          spr: pick(mobs),
          flip: Math.cos(ang) < 0,
          hop: rand(TAU),
          ate: false
        });
      }
    }

    if (over.phase === 0 && over.t > 2.0) {
      over.phase = 1;
      sfx('nom');
      for (var f = 0; f < friends.length; f++) {
        texts.push({
          x: friends[f].x, y: friends[f].y - 14,
          txt: pick(['냠냠', '냠!', '맛있다!', '고마워!', '냠냠냠']),
          life: 1.3, maxLife: 1.3, color: '#c96a8a', size: 7, vy: -8
        });
      }
    }

    if (over.phase === 1) {
      /* 간식이 사라지며 하트가 피어오름 */
      for (var pj = parts.length - 1; pj >= 0; pj--) {
        var pt = parts[pj];
        if (pt.k === 'snack' && Math.random() < dt * 2.2) {
          parts.push({ k: 'heart', x: pt.x, y: pt.y - 4, vx: rand(-10, 10), vy: rand(-30, -12), life: 1.1, maxLife: 1.1 });
          parts.splice(pj, 1);
        }
      }
      if (over.t > 3.5) {
        over.phase = 2;
        sfx('balloon');
        texts.push({ x: player.x, y: player.y - 26, txt: player.chubbyName + '!', life: 2.4, maxLife: 2.4, color: '#ff5f8d', size: 12, vy: -7 });
      }
    }

    if (over.phase >= 2) {
      over.inflate = clamp((over.t - 3.5) / 1.2, 0, 1);
      if (Math.random() < dt * 6) {
        parts.push({ k: 'heart', x: player.x + rand(-16, 16), y: player.y + rand(-12, 8), vx: rand(-8, 8), vy: rand(-28, -8), life: 1.2, maxLife: 1.2 });
      }
    }

    /* 친구들 이동 */
    for (var fi = 0; fi < friends.length; fi++) {
      var fr = friends[fi];
      fr.hop += dt * 4;
      var ddx = fr.tx - fr.x, ddy = fr.ty - fr.y;
      var dd = Math.sqrt(ddx * ddx + ddy * ddy);
      if (dd > 1) {
        var sp = Math.min(dd, 120 * dt);
        fr.x += (ddx / dd) * sp;
        fr.y += (ddy / dd) * sp;
      }
      fr.flip = (player.x - fr.x) < 0;
    }

    /* 텍스트/파티클 */
    for (var ti = texts.length - 1; ti >= 0; ti--) {
      var tx3 = texts[ti];
      tx3.life -= dt;
      tx3.y += (tx3.vy || 0) * dt;
      if (tx3.life <= 0) texts.splice(ti, 1);
    }
    for (var pp = parts.length - 1; pp >= 0; pp--) {
      var pt2 = parts[pp];
      pt2.life -= dt;
      if (pt2.k === 'snack') {
        pt2.x += pt2.vx * dt;
        pt2.y += pt2.vy * dt;
        pt2.vx *= 0.96;
        pt2.vy *= 0.96;
        pt2.z += pt2.vz * dt;
        pt2.vz -= 240 * dt;
        pt2.rot += pt2.spin * dt * 0.3;
        if (pt2.z < 0) { pt2.z = 0; pt2.vz = -pt2.vz * 0.4; }
      } else if (pt2.k === 'heart') {
        pt2.x += pt2.vx * dt;
        pt2.y += pt2.vy * dt;
        pt2.vy += 26 * dt;
      } else {
        var pr3 = 1 - pt2.life / pt2.maxLife;
        if (pt2.rMax) pt2.rr = pt2.r + (pt2.rMax - pt2.r) * pr3;
      }
      if (pt2.life <= 0) parts.splice(pp, 1);
    }

    if (over.t > 6.2 && !over.done) {
      over.done = true;
      finishOver();
    }
  }

  /* ═══════════ 그리기 ═══════════ */
  function hash2(x, y) {
    var n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return (n ^ (n >>> 16)) >>> 0;
  }

  function drawGround(camX, camY) {
    var TILE = 16;
    var x0 = Math.floor((camX - VW / 2) / TILE) - 1;
    var x1 = Math.floor((camX + VW / 2) / TILE) + 1;
    var y0 = Math.floor((camY - VH / 2) / TILE) - 1;
    var y1 = Math.floor((camY + VH / 2) / TILE) + 1;
    ctx.fillStyle = THEME.g1;
    ctx.fillRect(x0 * TILE, y0 * TILE, (x1 - x0 + 1) * TILE, (y1 - y0 + 1) * TILE);
    for (var ty = y0; ty <= y1; ty++) {
      for (var tx = x0; tx <= x1; tx++) {
        var px0 = tx * TILE, py0 = ty * TILE;
        var h = hash2(tx, ty);
        /* 아주 옅은 천 결 */
        px(px0 + (h % 13), py0 + ((h >> 5) % 13), 1, 1, THEME.g2);
        px(px0 + ((h >> 9) % 13) + 1, py0 + ((h >> 3) % 13) + 1, 1, 1, THEME.g2);
        var m = h % 8;
        if (m === 0) {
          /* 꽃 */
          var fx = px0 + 4 + (h % 7), fy = py0 + 4 + ((h >> 3) % 7);
          px(fx - 1, fy, 1, 1, THEME.flower);
          px(fx + 1, fy, 1, 1, THEME.flower);
          px(fx, fy - 1, 1, 1, THEME.flower);
          px(fx, fy + 1, 1, 1, THEME.flower);
          px(fx, fy, 1, 1, THEME.paw);
        } else if (m === 2) {
          var gx = px0 + 5 + (h % 6), gy = py0 + 8 + ((h >> 4) % 6);
          px(gx, gy, 1, 2, THEME.grass);
          px(gx + 2, gy + 1, 1, 1, THEME.grass);
          px(gx - 2, gy + 1, 1, 1, THEME.grass);
        } else if (m === 4) {
          var pxx = px0 + 6 + (h % 5), pyy = py0 + 6 + ((h >> 5) % 5);
          px(pxx, pyy, 1, 1, THEME.paw);
          px(pxx - 1, pyy + 1, 1, 1, THEME.paw);
          px(pxx + 1, pyy + 1, 1, 1, THEME.paw);
          px(pxx, pyy + 2, 1, 1, THEME.paw);
        } else if (m === 6) {
          var qx = px0 + 4 + (h % 8), qy = py0 + 4 + ((h >> 6) % 8);
          px(qx, qy, 2, 1, THEME.pebble);
        }
      }
    }
  }

  function drawFence(camX, camY) {
    var x0 = Math.max(-ARENA, camX - VW / 2 - 8);
    var x1 = Math.min(ARENA, camX + VW / 2 + 8);
    var y0 = Math.max(-ARENA, camY - VH / 2 - 8);
    var y1 = Math.min(ARENA, camY + VH / 2 + 8);
    var wood = dark ? '#6d5a4c' : '#e6c79c';
    var woodD = dark ? '#4a3d34' : '#c9a878';
    var step = 8;
    var x, y;
    /* 위 · 아래 */
    if (y0 === -ARENA) fenceLine(x0, x1, -ARENA, wood, woodD, step, true);
    if (y1 === ARENA) fenceLine(x0, x1, ARENA, wood, woodD, step, true);
    /* 왼쪽 · 오른쪽 */
    if (x0 === -ARENA) fenceLine(y0, y1, -ARENA, wood, woodD, step, false);
    if (x1 === ARENA) fenceLine(y0, y1, ARENA, wood, woodD, step, false);
  }

  function fenceLine(a0, a1, at, wood, woodD, step, horizontal) {
    var i;
    var n = 10; /* 기둥 간격 */
    if (horizontal) {
      px(a0, at - 7, a1 - a0, 1, woodD);
      px(a0, at - 3, a1 - a0, 1, woodD);
      for (i = Math.floor(a0 / n) * n; i <= a1; i += n) {
        px(i, at - 9, 2, 10, woodD);
        px(i, at - 9, 1, 9, wood);
        px(i, at - 10, 1, 1, woodD);
      }
      px(a0, at, a1 - a0, 1, woodD);
    } else {
      px(at - 7, a0, 1, a1 - a0, woodD);
      px(at - 3, a0, 1, a1 - a0, woodD);
      for (i = Math.floor(a0 / n) * n; i <= a1; i += n) {
        px(at - 2, i, 4, 9, woodD);
        px(at - 2, i, 1, 8, wood);
        px(at - 2, i, 4, 1, woodD);
      }
      px(at, a0, 1, a1 - a0, woodD);
    }
  }

  function drawShadow(x, y, w, alpha) {
    ctx.globalAlpha = alpha === undefined ? 0.22 : alpha;
    ctx.fillStyle = THEME.shadow;
    ctx.fillRect(Math.round(x - w / 2), Math.round(y), w, 2);
    ctx.globalAlpha = 1;
  }

  function drawPartsSnacks() {
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      if (p.k !== 'snack') continue;
      var s = SPR[p.spr];
      if (!s) continue;
      drawShadow(p.x, p.y, Math.max(4, s.w * 0.7), 0.16);
      drawSprRot(p.spr, Math.round(p.x), Math.round(p.y - p.z), 1, p.rot, clamp(p.life / 0.4, 0, 1));
    }
  }

  function drawDrops() {
    var s = SPR.heart;
    if (!s) return;
    for (var i = 0; i < drops.length; i++) {
      var d = drops[i];
      var bobY = Math.sin(d.t * 6 + i) * 1.2;
      var sc = d.big ? 1 : 1;
      drawSpr('heart', Math.round(d.x), Math.round(d.y - 3 + bobY), sc, false, 1);
    }
  }

  function zzz(x, y, t) {
    ctx.fillStyle = '#7a7a9a';
    ctx.font = '6px Galmuri11Web, Galmuri11, monospace';
    ctx.textAlign = 'center';
    for (var i = 0; i < 3; i++) {
      var a = (t * 1.2 + i * 0.33) % 1;
      ctx.globalAlpha = (1 - a) * 0.9;
      ctx.fillText('z', Math.round(x + 6 + i * 3 + a * 3), Math.round(y - a * 10 - i * 2));
    }
    ctx.globalAlpha = 1;
  }

  function drawBoss() {
    if (!boss) return;
    /* v2.4 1단계: 배고픈 대장도 멈춰서 꿀잠 */
    if (G.mode === 'ending' && END.stage === 1) {
      var bx0 = Math.round(boss.x), by0 = Math.round(boss.y);
      drawShadow(bx0, by0 + 14, 26, 0.22);
      drawSpr(boss.spr, bx0, by0, 2, boss.flip, 1);
      drawSpr('crown', bx0, by0 - 18, 1, false, 1);
      zzz(bx0 + 14, by0 - 18, END.t + 0.4);
      return;
    }
    if (boss.state === 'walk') {
      var bob = Math.sin(boss.bob) > 0.35 ? -1 : 0;
      var bsx = Math.round(boss.x - G.camX) + Math.round(G.camX);
      var bsy = Math.round(boss.y - G.camY) + Math.round(G.camY);
      drawShadow(bsx, bsy + 14, 26, 0.22);
      if (boss.flashT > 0) drawSprWhite(boss.spr, bsx, bsy + bob, 2, boss.flip, 1);
      else drawSpr(boss.spr, bsx, bsy + bob, 2, boss.flip, 1);
      if (boss.slowT > 0) {
        px(bsx + Math.round(Math.sin(boss.bob * 2) * 10), bsy - 12 + bob, 2, 2, '#8ee0ff');
      }
      if (boss.dotTicks > 0 && Math.floor(boss.bob * 3) % 2 === 0) {
        px(bsx - Math.round(Math.cos(boss.bob * 2) * 9), bsy - 10 + bob, 2, 2, '#ffcf5c');
      }
      /* 왕관 */
      drawSpr('crown', bsx, bsy + bob - 18, 1, false, 1);
      /* 포만감 게이지 (보스만!) */
      var w = 40, h = 5;
      var bx = Math.round(boss.x - w / 2), by = Math.round(boss.y - 26);
      px(bx - 1, by - 1, w + 2, h + 2, '#4a2f22');
      px(bx, by, w, h, '#fff1e0');
      var f = clamp(boss.feed / boss.need, 0, 1);
      px(bx, by, Math.round(w * f), h, '#ff6f9c');
      px(bx, by, Math.round(w * f), 1, '#ffd0de');
      ctx.fillStyle = '#4a2f22';
      ctx.font = '6px Galmuri11Web, Galmuri11, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('포만감', Math.round(boss.x), by - 4);
    } else if (boss.state === 'balloon') {
      var t = clamp(boss.st / 0.9, 0, 1);
      var sc = 2 + t * 0.15;
      drawShadow(boss.x, boss.y + 14, 20 + t * 6, 0.14);
      drawSpr(boss.balloon, Math.round(boss.x), Math.round(boss.y - t * 4), sc, boss.flip, 1);
      if (t < 0.99) drawSpr(boss.spr, Math.round(boss.x), Math.round(boss.y), Math.max(0.2, 2 * (1 - t)), boss.flip, 1 - t);
    } else if (boss.state === 'float') {
      var sway = Math.sin(boss.st * 3) * 2;
      drawSpr(boss.balloon, Math.round(boss.x + sway), Math.round(boss.y), 2.15, boss.flip, 1);
      /* 줄 */
      px(boss.x + sway, boss.y + 14, 1, 4, 'rgba(74,47,34,0.5)');
    }
  }

  function drawBullets() {
    for (var i = 0; i < bullets.length; i++) {
      var b = bullets[i];
      var y = b.y - (b.z || 0);
      if (b.kind === 'tuna') {
        drawShadow(b.x, b.y, 6, 0.2);
        drawSprRot('tuna', Math.round(b.x), Math.round(y), 1, b.rot, 1);
      } else {
        drawSprRot(b.spr, Math.round(b.x), Math.round(y), 1, b.rot, 1);
      }
    }
  }

  function drawParts() {
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      if (p.k === 'snack') continue;
      if (p.k === 'ring') {
        var r = p.rr || p.r;
        var alpha = clamp(p.life / p.maxLife, 0, 1);
        ctx.globalAlpha = alpha * 0.8;
        ctx.fillStyle = p.color || '#ffb3c7';
        dotCircle(p.x, p.y, r, 22);
        ctx.globalAlpha = 1;
      } else if (p.k === 'poof') {
        var r2 = p.rr || p.r;
        fillCircle(p.x, p.y, r2, dark ? '#ffe9f0' : '#ffffff', clamp(p.life / p.maxLife, 0, 1) * 0.8);
      } else if (p.k === 'heart') {
        drawSpr('heart', Math.round(p.x), Math.round(p.y), 1, false, clamp(p.life / p.maxLife, 0, 1));
      } else if (p.k === 'warm') {
        var wa = clamp(p.life / p.maxLife, 0, 1);
        ctx.globalAlpha = wa * 0.85;
        px(p.x, p.y, 1, 1, '#ffd98a');
        ctx.globalAlpha = wa * 0.45;
        px(p.x - 1, p.y - 1, 1, 1, '#ffb3c7');
        ctx.globalAlpha = 1;
      } else if (p.k === 'star') {
        var a2 = clamp(p.life / p.maxLife, 0, 1);
        ctx.globalAlpha = a2;
        var cx = p.x, cy = p.y;
        for (var s = 0; s < 6; s++) {
          var ang = s * TAU / 6 + p.life * 6;
          px(cx + Math.cos(ang) * (6 + (1 - a2) * 10), cy + Math.sin(ang) * (6 + (1 - a2) * 10), 2, 2, '#ffcf5c');
        }
        ctx.globalAlpha = 1;
      }
    }
  }

  function dotCircle(x, y, r, n) {
    for (var i = 0; i < n; i++) {
      var a = (i / n) * TAU;
      ctx.fillRect(Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r), 1, 1);
    }
  }

  function fillCircle(x, y, r, color, alpha) {
    var prev = ctx.globalAlpha;
    if (alpha !== undefined) ctx.globalAlpha = prev * alpha;
    ctx.fillStyle = color;
    var rr = Math.ceil(r);
    for (var dy = -rr; dy <= rr; dy++) {
      var w = Math.floor(Math.sqrt(Math.max(0, r * r - dy * dy)));
      ctx.fillRect(Math.round(x - w), Math.round(y + dy), w * 2 + 1, 1);
    }
    ctx.globalAlpha = prev;
  }

  function drawTexts() {
    ctx.textAlign = 'center';
    for (var i = 0; i < texts.length; i++) {
      var t = texts[i];
      var a = clamp(t.life / t.maxLife, 0, 1);
      ctx.globalAlpha = t.k === 'dmg' ? clamp(a * 1.4, 0, 1) : a;
      ctx.font = (t.size || 8) + 'px Galmuri11Web, Galmuri11, monospace';
      var tx = Math.round(t.x), ty = Math.round(t.y);
      if (t.stroke) {
        ctx.fillStyle = t.stroke;
        ctx.fillText(t.txt, tx - 1, ty);
        ctx.fillText(t.txt, tx + 1, ty);
        ctx.fillText(t.txt, tx, ty - 1);
        ctx.fillText(t.txt, tx, ty + 1);
      }
      ctx.fillStyle = t.color || '#4a2f22';
      ctx.fillText(t.txt, tx, ty);
      ctx.globalAlpha = 1;
    }
    ctx.textAlign = 'left';
  }

  /* ═══════════ 고구마 말랭이 오라 ═══════════ */
  function potatoRadius() {
    var lv = (player && player.weapons && player.weapons.potato) || 0;
    if (!lv) return 0;
    return 30 + lv * 6 + (player.projBonus || 0) * 5;
  }

  /* 화면 흔들림 없이, 캐릭터 주변에 계속 도는 빛의 파동으로 오라 범위를 보여 준다 */
  function drawAura() {
    if (!player) return;
    if (G.mode === 'title' || G.mode === 'result' || G.mode === 'over' || G.mode === 'ending') return;
    var R = potatoRadius();
    if (R <= 0) return;
    var t = G.t;
    var pulse = 0.5 + Math.sin(t * 2.4) * 0.5;
    var cx = player.x, cy = player.y;
    /* 1) 바닥에 번지는 따뜻한 빛 — 같은 색 계단으로 부드럽게 */
    for (var gi = 0; gi < 3; gi++) {
      ctx.globalAlpha = 0.035 + gi * 0.028 + pulse * 0.018;
      fillCircle(cx, cy, R * (1 - gi * 0.24), '#ffd98a', 1);
    }
    /* 2) 범위를 또렷하게 알려 주는 점선 링 두 겹 */
    ctx.fillStyle = '#f2a93c';
    ctx.globalAlpha = 0.5 + pulse * 0.2;
    dotCircle(cx, cy, R * (0.94 + pulse * 0.05), Math.max(18, Math.round(R * 0.7)));
    ctx.globalAlpha = 0.2 + pulse * 0.12;
    dotCircle(cx, cy, R * 0.7, Math.max(14, Math.round(R * 0.5)));
    /* 3) 천천히 맴돌며 떠 있는 작은 도트 파티클 */
    for (var i = 0; i < 8; i++) {
      var a = t * 0.8 + i * TAU / 8;
      var rr = R * (0.52 + (i % 3) * 0.15) + Math.sin(t * 3 + i * 1.3) * 1.5;
      ctx.globalAlpha = 0.3 + Math.sin(t * 3 + i * 1.7) * 0.22;
      px(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.86, 1, 1, (i % 2) ? '#ff9fb8' : '#ffcf5c');
    }
    ctx.globalAlpha = 1;
  }

  function drawPlayer() {
    if (!player) return;
    var bob = Math.round(Math.sin(player.walk) * 0.9) + (player.squash > 0 ? 1 : 0);
    var alpha = (player.invuln > 0 && Math.floor(player.invuln * 14) % 2 === 0) ? 0.55 : 1;
    var pxX = Math.round(player.x), pxY = Math.round(player.y);
    fillCircle(pxX, pxY + 5, 9.5, dark ? '#4a3d55' : '#fff6e8', 0.5);
    drawShadow(pxX, pxY + 6, 11, 0.2);
    drawSpr(player.spr, pxX, pxY + bob, 1, player.flip, alpha);
    /* 무적 링 */
    if (player.invuln > 0) {
      ctx.globalAlpha = 0.5 * clamp(player.invuln, 0, 1);
      ctx.fillStyle = '#ffffff';
      dotCircle(pxX, pxY, 11, 14);
      ctx.globalAlpha = 1;
    }
  }

  function drawTitleScene(t) {
    var camX = VW / 2 + Math.sin(t * 0.00018) * 26;
    var camY = VH / 2 + Math.cos(t * 0.00013) * 18;
    ctx.setTransform(K, 0, 0, K, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.translate(-Math.round(camX - VW / 2), -Math.round(camY - VH / 2));
    drawGround(camX, camY);
    var list = [
      { spr: 'player_cat', x: 40, y: 60, ph: 0 },
      { spr: 'player_dog', x: 120, y: 90, ph: 1.4 },
      { spr: 'cat_black', x: 90, y: 150, ph: 2.2 },
      { spr: 'dog_shiba', x: 30, y: 200, ph: 3.1 },
      { spr: 'cat_cheese', x: 140, y: 210, ph: 0.7 }
    ];
    for (var i = 0; i < list.length; i++) {
      var s = list[i];
      var bob = Math.sin(t * 0.003 + s.ph) * 1.4;
      drawShadow(s.x, s.y + 6, 10, 0.14);
      drawSpr(s.spr, Math.round(s.x), Math.round(s.y + bob), 1, false, 0.95);
    }
  }

  function render() {
    if (!ctx) return;
    ctx.setTransform(K, 0, 0, K, 0, 0);
    ctx.imageSmoothingEnabled = false;

    if (G.mode === 'title') {
      drawTitleScene(nowMs());
      return;
    }

    var camX = Math.round(G.camX);
    var camY = Math.round(G.camY);
    var sx = 0, sy = 0;
    if (G.shake > 0.2) {
      sx = Math.round(rand(-G.shake, G.shake) * 0.5);
      sy = Math.round(rand(-G.shake, G.shake) * 0.5);
    }
    var offX = Math.floor(VW / 2) - camX + sx;
    var offY = Math.floor(VH / 2) - camY + sy;

    ctx.fillStyle = THEME.g3;
    ctx.fillRect(0, 0, VW, VH);
    ctx.translate(offX, offY);
    drawGround(camX, camY);
    drawFence(camX, camY);
    drawAura();

    drawPartsSnacks();
    drawDrops();
    drawRewards();

    /* y 정렬: 적 + 보스 + 플레이어 */
    var actors = [];
    var i;
    for (i = 0; i < enemies.length; i++) actors.push({ y: enemies[i].y, t: 'e', o: enemies[i] });
    if (boss) actors.push({ y: boss.y, t: 'b', o: boss });
    if (player && G.mode !== 'over') actors.push({ y: player.y, t: 'p', o: player });
    actors.sort(function (a, b) { return a.y - b.y; });

    for (i = 0; i < actors.length; i++) {
      var a = actors[i];
      if (a.t === 'e') drawEnemiesSingle(a.o);
      else if (a.t === 'b') drawBoss();
    }
    /* 플레이어는 언제나 맨 위 (무리 속에서도 보이게) */
    if (player && G.mode !== 'over') drawPlayer();

    /* 게임오버 친구들 */
    for (i = 0; i < friends.length; i++) {
      var fr = friends[i];
      var hop = Math.abs(Math.sin(fr.hop)) * 2;
      drawShadow(fr.x, fr.y + 5, 9, 0.16);
      drawSpr(fr.spr, Math.round(fr.x), Math.round(fr.y - hop), 1, fr.flip, 1);
    }

    drawBullets();
    drawParts();

    if (G.mode === 'over') {
      ctx.globalAlpha = clamp(over.t / 1.4, 0, 1) * 0.42;
      ctx.fillStyle = THEME.dim;
      ctx.fillRect(camX - VW / 2 - 8, camY - VH / 2 - 8, VW + 16, VH + 16);
      ctx.globalAlpha = 1;
    }

    /* 게임오버 연출 (돼냥이가 친구들 위로) */
    if (G.mode === 'over') drawOverScene(camX, camY);

    /* v2.4 1단계: 멈춘 판 위로 도장 연출 — 살짝 어둡게 + 피어오르는 도트 하트 */
    if (G.mode === 'ending' && END.stage === 1) {
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = THEME.dim;
      ctx.fillRect(camX - VW / 2 - 8, camY - VH / 2 - 8, VW + 16, VH + 16);
      ctx.globalAlpha = 1;
      drawEndingHeartsWorld();
    }

    drawTexts();

    /* 화면 공간으로 돌아와 화면 밖 보상 화살표와 미니맵을 그린다 */
    ctx.setTransform(K, 0, 0, K, 0, 0);
    ctx.imageSmoothingEnabled = false;
    drawRewardArrow();
    drawMinimap();
  }

  function drawEnemiesSingle(e) {
    var spr = e.spr;
    /* v2.4 1단계: 친구들이 멈추고 기분 좋게 낮잠(zZ) — 하트는 필드 위로 피어오른다 */
    if (G.mode === 'ending' && END.stage === 1) {
      var camXe = Math.round(G.camX), camYe = Math.round(G.camY);
      var exe = camXe + Math.round(e.x - G.camX);
      var eye = camYe + Math.round(e.y - G.camY);
      var sleepName = (SPR[e.spr + '_sleep']) ? (e.spr + '_sleep') : e.spr;
      drawShadow(exe, eye + 5, 10, 0.18);
      drawSpr(sleepName, exe, eye - 2, 1, e.flip, 1);
      zzz(exe, eye - 6, END.t + (e.seed || 0) * 0.05);
      return;
    }
    /* 이중 반올림 방지: 카메라 기준 상대 좌표를 한 번만 반올림해 도트 지글거림 차단 */
    var camXi = Math.round(G.camX), camYi = Math.round(G.camY);
    var ex = camXi + Math.round(e.x - G.camX);
    var ey = camYi + Math.round(e.y - G.camY);
    /* 클래식 2프레임 1px 홉 애니메이션 (소수점 떨림 없음) */
    var bob = (Math.sin(e.bob) > 0.35 ? -1 : 0) + (e.squash > 0 ? 1 : 0);
    if (e.state === 'happy') {
      spr = e.spr + '_' + e.pose;
      drawShadow(ex, ey + 5, 10, 0.18);
      drawSpr(spr, ex, ey - (e.pose === 'sleep' ? 2 : 0), 1, e.flip, 1);
      if (e.pose === 'sleep') zzz(ex, ey - 6, e.st);
      if (e.st > 1.0) {
        var puff = clamp((e.st - 1.0) / 0.35, 0, 1);
        fillCircle(ex, ey - 3, 5 + puff * 13, dark ? '#ffe9f0' : '#ffffff', 0.6 * (1 - puff));
      }
    } else {
      drawShadow(ex, ey + 5, 10, 0.16);
      if (e.flashT > 0) drawSprWhite(spr, ex, ey + bob, 1, e.flip, 1);
      else drawSpr(spr, ex, ey + bob, 1, e.flip, 1);
      if (e.slowT > 0) {
        px(ex - 5, ey - 6 + bob, 2, 2, '#8ee0ff');
      }
      if (e.dotTicks > 0 && Math.floor(e.bob * 2) % 2 === 0) {
        px(ex + 1, ey - 9 + bob, 2, 2, '#ffcf5c');
      }
      var pa = 0.3 + Math.sin(e.bob * 1.6) * 0.18;
      if (pa > 0.2) {
        ctx.globalAlpha = pa;
        px(ex + 4, ey - 8 + bob, 2, 2, '#ff8fb0');
        ctx.globalAlpha = 1;
      }
    }
  }

  function drawOverScene(camX, camY) {
    /* 간식 더미는 이미 파티클로 그림 */
    /* 플레이어: 부풀어오르는 연출 */
    if (!player) return;
    var inf = over.inflate;
    var scale = 1 + inf * 2.2;
    var bob = Math.sin(over.t * 3) * (1 + inf * 2);
    if (inf > 0.02) {
      var wobble = 1 + Math.sin(over.t * 8) * 0.03 * inf;
      drawShadow(player.x, player.y + 6, 11 + inf * 18, 0.22);
      drawSpr(player.balloon, Math.round(player.x), Math.round(player.y - inf * 3 + bob * 0.4), scale * wobble, player.flip, 1);
    } else {
      drawShadow(player.x, player.y + 6, 11, 0.2);
      drawSpr(player.spr, Math.round(player.x), Math.round(player.y + bob * 0.3), 1, player.flip, 1);
    }
  }

  /* ═══════════ 미니맵 ═══════════ */
  var mapWrap = null, mapCanvas = null, mapCtx = null;
  var mapOn = true, mapDpr = 2, mapDockState = null;

  function mapInit() {
    mapWrap = $('mapWrap');
    mapCanvas = $('miniMap');
    mapOn = loadStr(KEY.map, '1') !== '0';
    mapResize();
    syncMapDock(true);
  }

  /* 화면 배율이 바뀌어도 미니맵이 또렷하게 */
  function mapResize() {
    if (!mapCanvas) return;
    var dpr = Math.min((typeof window !== 'undefined' && window.devicePixelRatio) || 1, 3);
    if (dpr === mapDpr && mapCanvas.width === Math.round(104 * dpr)) return;
    mapDpr = dpr;
    mapCanvas.width = Math.round(104 * mapDpr);
    mapCanvas.height = Math.round(104 * mapDpr);
    mapCtx = mapCanvas.getContext('2d');
    if (mapCtx) mapCtx.imageSmoothingEnabled = false;
  }

  /* 게임 중에만 도크를 보이고(게임오버 컷신은 숨김), 미니맵은 토글 상태를 따른다.
     '다 보여 지도'를 사기 전에는 미니맵 버튼·미니맵 모두 잠금 상태로 보인다 */
  function syncMapDock(force) {
    var onGame = (G.mode === 'playing' || G.mode === 'levelup' || G.mode === 'paused' || G.mode === 'chest');
    var locked = mapLocked();
    var key = (onGame ? 1 : 0) + '' + (mapOn ? 1 : 0) + '' + (locked ? 1 : 0);
    if (!force && key === mapDockState) return;
    mapDockState = key;
    var dock = $('mapDock');
    if (dock) dock.hidden = !onGame;
    if (mapWrap) mapWrap.hidden = locked || !mapOn;
    var b = $('mapBtn');
    if (b) {
      b.classList.toggle('is-locked', locked);
      b.classList.toggle('is-off', !locked && !mapOn);
      var mc = b.querySelector('canvas.dot-ico');
      if (mc) setDotIcon(mc, locked ? 'lock' : 'map');
      b.setAttribute('aria-pressed', locked ? 'false' : (mapOn ? 'true' : 'false'));
      b.setAttribute('aria-label', locked ? '미니맵 잠금 — 상점에서 해금 가능' : '미니맵 표시/숨기기');
      b.setAttribute('title', locked ? '미니맵 잠금 (상점에서 해금 가능)' : '미니맵');
    }
  }

  function toggleMap() {
    if (mapLocked()) { toast('상점에서 해금 가능!'); return; }
    mapOn = !mapOn;
    saveStr(KEY.map, mapOn ? '1' : '0');
    syncMapDock(true);
    sfx('select');
  }

  function drawMinimap() {
    if (mapLocked() || !mapOn || !mapCtx || !player) return;
    var S = 104, g = mapCtx, d = mapDpr;
    var pad = 7;
    var inner = S - pad * 2;
    var sc = inner / (ARENA * 2);
    function mx(x) { return pad + (x + ARENA) * sc; }
    function my(y) { return pad + (y + ARENA) * sc; }
    g.setTransform(d, 0, 0, d, 0, 0);
    g.clearRect(0, 0, S, S);
    /* 바탕과 놀이터 */
    g.fillStyle = dark ? 'rgba(44,34,51,0.94)' : 'rgba(214,240,222,0.96)';
    g.fillRect(0, 0, S, S);
    g.fillStyle = dark ? '#2a1f31' : '#f8fdf4';
    g.fillRect(pad, pad, inner, inner);
    g.fillStyle = dark ? '#6d5a4c' : '#c9a878';
    g.fillRect(pad, pad, inner, 1.5);
    g.fillRect(pad, pad + inner - 1.5, inner, 1.5);
    g.fillRect(pad, pad, 1.5, inner);
    g.fillRect(pad + inner - 1.5, pad, 1.5, inner);
    /* 지금 보이는 화면 범위 */
    g.fillStyle = dark ? 'rgba(255,233,240,0.14)' : 'rgba(74,47,34,0.10)';
    g.fillRect(Math.round(mx(G.camX - VW / 2)), Math.round(my(G.camY - VH / 2)),
      Math.round(VW * sc) + 1, Math.round(VH * sc) + 1);
    g.fillStyle = dark ? 'rgba(255,233,240,0.34)' : 'rgba(74,47,34,0.26)';
    g.fillRect(Math.round(mx(G.camX - VW / 2)), Math.round(my(G.camY - VH / 2)), Math.round(VW * sc) + 1, 1);
    g.fillRect(Math.round(mx(G.camX - VW / 2)), Math.round(my(G.camY + VH / 2)), Math.round(VW * sc) + 1, 1);
    /* 특별 보상 (금색) */
    for (var i = 0; i < rewards.length; i++) {
      var r = rewards[i];
      var rx = Math.round(mx(r.x)), ry = Math.round(my(r.y));
      g.fillStyle = '#ffe9a8';
      g.fillRect(rx - 3, ry - 3, 7, 7);
      g.fillStyle = '#e0a02c';
      g.fillRect(rx - 2, ry - 2, 5, 5);
    }
    /* 보스 (빨강, 깜박임) */
    if (boss) {
      var bx = Math.round(mx(boss.x)), by = Math.round(my(boss.y));
      g.fillStyle = '#4a2f22';
      g.fillRect(bx - 4, by - 4, 9, 9);
      g.fillStyle = (Math.floor(G.t * 4) % 2 === 0) ? '#ff4f6d' : '#c22a45';
      g.fillRect(bx - 3, by - 3, 7, 7);
    }
    /* 나 (핑크) */
    var pxp = Math.round(mx(player.x)), pyp = Math.round(my(player.y));
    g.fillStyle = dark ? '#2a1d24' : '#ffffff';
    g.fillRect(pxp - 4, pyp - 4, 9, 9);
    g.fillStyle = '#ff5f8d';
    g.fillRect(pxp - 3, pyp - 3, 7, 7);
  }

  /* ═══════════ 화면 밖 특별 보상 화살표 ═══════════ */
  var arrowA = 0;
  var arrowDbg = { shown: false, x: 0, y: 0, ang: 0, inside: false };

  function rewardTarget() {
    for (var i = 0; i < rewards.length; i++) {
      if (rewards[i].k === 'chest') return rewards[i];
    }
    return null;
  }

  function drawRewardArrow() {
    var r = (G.mode === 'ending') ? null : rewardTarget();
    var hw = VW / 2 - 12, hh = VH / 2 - 20;
    var dx = 0, dy = 0, inside = false;
    if (r) {
      dx = R2(r.x - G.camX);
      dy = R2(r.y - G.camY);
      inside = Math.abs(dx) < hw && Math.abs(dy) < hh;
    }
    var want = (r && !inside) ? 1 : 0;
    arrowA += (want - arrowA) * 0.2;
    if (want === 0 && arrowA < 0.03) arrowA = 0;
    arrowDbg = { shown: arrowA > 0.05, x: 0, y: 0, ang: 0, inside: inside };
    if (arrowA <= 0.02 || !r) return;

    var ang = Math.atan2(dy, dx);
    var ca = Math.cos(ang), sa = Math.sin(ang);
    /* 화면 가장자리 — 위쪽은 HUD·보스 바를 피해 조금 더 안쪽에 둔다 */
    var ccx = VW / 2, ccy = VH / 2 + 4;
    var padSide = 16, padTop = 50, padBottom = 26;
    var limX = (dx >= 0 ? (VW - padSide - ccx) : (ccx - padSide)) / Math.max(0.0001, Math.abs(ca));
    var limY = (dy >= 0 ? (VH - padBottom - ccy) : (ccy - padTop)) / Math.max(0.0001, Math.abs(sa));
    var lim = Math.min(limX, limY);
    var ax = ccx + ca * lim;
    var ay = ccy + sa * lim;
    arrowDbg.x = Math.round(ax);
    arrowDbg.y = Math.round(ay);
    arrowDbg.ang = Math.round(ang * 100) / 100;

    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(ang);
    ctx.globalAlpha = arrowA;
    var i2;
    /* 테두리 (어두운 픽셀) */
    ctx.fillStyle = dark ? '#2a1d24' : '#4a2f22';
    ctx.fillRect(-8.5, -3.4, 12, 6.8);
    for (i2 = 0; i2 <= 7; i2++) {
      ctx.fillRect(1 + i2, -i2 - 1.2, 1.6, i2 * 2 + 2.4);
    }
    /* 금빛 화살대 + 화살촉 */
    ctx.fillStyle = '#ffcf5c';
    ctx.fillRect(-7.5, -1.9, 11, 3.8);
    for (i2 = 0; i2 <= 6; i2++) {
      ctx.fillRect(1 + i2, -i2, 1.4, i2 * 2);
    }
    ctx.fillStyle = '#ffe9a8';
    ctx.fillRect(-6.5, -0.8, 9, 1.4);
    ctx.fillStyle = '#e0a02c';
    ctx.fillRect(-8, -1.9, 1.4, 3.8);
    ctx.restore();

    ctx.globalAlpha = arrowA;
    ctx.fillStyle = dark ? '#ffe9f0' : '#4a2f22';
    ctx.font = '6px Galmuri11Web, Galmuri11, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('보상', Math.round(ax - ca * 18), Math.round(ay - sa * 18 + 2));
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  }

  function R2(v) { return Math.round(v * 100) / 100; }

  /* ═══════════ 루프 ═══════════ */
  var lastT = 0;
  var MAX_FRAME_DT = 0.05;   /* 프레임 간격 상한 — 탭이 백그라운드였다 돌아와도 폭주하지 않게 */
  var MAX_STEP_DT = 0.034;   /* 시뮬레이션 한 단계의 상한 — 배속을 올려도 잘게 나눠 실행 */

  /* 배속을 곱한 게임 시간만큼 update를 돌리되,
     한 단계가 너무 길어져 총알·적이 서로를 건너뛰지 않도록 잘게 나눈다 */
  function stepPlaying(dt) {
    var total = dt * gameSpeed;
    if (total <= 0) return;
    var steps = Math.max(1, Math.ceil(total / MAX_STEP_DT - 1e-9));
    var step = total / steps;
    for (var i = 0; i < steps; i++) {
      if (G.mode !== 'playing') break;
      update(step);
    }
  }

  /* ═══════════ PC 한정 백그라운드 계속 진행 ═══════════
     숨겨진 탭·가려진 창에서는 브라우저가 requestAnimationFrame을 멈추므로,
     PC에서는 Web Worker 타이머로 게임 시간을 이어 간다.
     휴대폰·태블릿에서는 배터리를 아끼려고 기존처럼 숨기면 멈춘다. */
  var BG_TICK_MS = 100;
  var BG_MAX_DT = 5.0;       /* 타이머가 오래 멈춰 있었을 때 한 tick에 진행할 최대 시간(초) */
  var bgTimerOn = false;
  var bgLastT = 0;
  var bgWorker = null;
  var bgWorkerUrl = null;
  var bgUseFallback = false;
  var bgIntervalId = null;

  function isDesktopBgAllowed() {
    try {
      var ua = (window.navigator && window.navigator.userAgent) || '';
      if (/Android|iPhone|iPad|iPod|Mobile/i.test(ua)) return false;
      var coarse = false;
      if (window.matchMedia) {
        var mq = window.matchMedia('(pointer: coarse)');
        coarse = !!(mq && mq.matches);
      }
      var w = (typeof window.innerWidth === 'number') ? window.innerWidth : 1024;
      if (coarse && w <= 900) return false;
      return true;
    } catch (e) {
      return false;
    }
  }

  function bgWorkerSource() {
    return 'var id=null;onmessage=function(e){var d=e&&e.data;' +
      'if(d==="start"){if(id===null)id=setInterval(function(){postMessage("tick");},' + BG_TICK_MS + ');}' +
      'else if(d==="stop"){if(id!==null){clearInterval(id);id=null;}}};';
  }

  function startBgFallback() {
    if (bgIntervalId !== null) return;
    if (typeof setInterval !== 'function') return;
    bgIntervalId = setInterval(onBgTick, BG_TICK_MS);
  }

  function stopBgFallback() {
    if (bgIntervalId !== null) {
      try { clearInterval(bgIntervalId); } catch (e) {}
      bgIntervalId = null;
    }
  }

  function ensureBgWorker() {
    if (bgUseFallback) return null;
    if (bgWorker) return bgWorker;
    try {
      if (typeof Worker === 'undefined' || typeof Blob === 'undefined' ||
          typeof URL === 'undefined' || !URL.createObjectURL) {
        bgUseFallback = true;
        return null;
      }
      var blob = new Blob([bgWorkerSource()], { type: 'application/javascript' });
      bgWorkerUrl = URL.createObjectURL(blob);
      var w = new Worker(bgWorkerUrl);
      bgWorker = w;
      w.onmessage = function () { onBgTick(); };
      w.onerror = function () {
        /* Worker를 만들 수 없는 환경(보안 정책 등)에서는 setInterval로 대신한다 */
        bgUseFallback = true;
        try { w.terminate(); } catch (e) {}
        if (bgWorker === w) bgWorker = null;
        if (bgWorkerUrl) { try { URL.revokeObjectURL(bgWorkerUrl); } catch (e2) {} bgWorkerUrl = null; }
        if (bgTimerOn) { stopBgFallback(); startBgFallback(); }
      };
      return w;
    } catch (e) {
      bgUseFallback = true;
      bgWorker = null;
      return null;
    }
  }

  function startBgTimer() {
    if (bgTimerOn) return;
    bgTimerOn = true;
    bgLastT = nowMs();
    var w = ensureBgWorker();
    if (w) {
      try { w.postMessage('start'); } catch (e) {}
    } else {
      startBgFallback();
    }
  }

  function stopBgTimer() {
    if (!bgTimerOn) return;
    bgTimerOn = false;
    if (bgWorker) {
      try { bgWorker.postMessage('stop'); } catch (e) {}
    }
    stopBgFallback();
  }

  function onBgTick() {
    if (!bgTimerOn || !document.hidden) return;
    var now = nowMs();
    var dt = (now - bgLastT) / 1000;
    bgLastT = now;
    if (dt <= 0) return;
    if (dt > BG_MAX_DT) dt = BG_MAX_DT;
    /* 레벨업 선택·일시정지·게임오버·타이틀에서는 멈춰서 사용자를 기다린다 */
    if (G.mode === 'playing') stepPlaying(dt);
  }

  /* 탭이 다시 보이면 백그라운드 tick 이후의 자잘한 잔여 시간만 이어 받고,
     다음 rAF 프레임부터는 lastT를 지금 시각으로 맞춰 이중 계산을 막는다 */
  function finishBgTimer() {
    if (!bgTimerOn) return false;
    var now = nowMs();
    var rest = (now - bgLastT) / 1000;
    bgLastT = now;
    stopBgTimer();
    if (rest > 0 && G.mode === 'playing') {
      if (rest > BG_MAX_DT) rest = BG_MAX_DT;
      stepPlaying(rest);
    }
    return true;
  }

  function frame(ts) {
    var now = (typeof ts === 'number') ? ts : nowMs();
    if (!lastT) lastT = now;
    var dt = clamp((now - lastT) / 1000, 0, MAX_FRAME_DT);
    lastT = now;

    if (G.mode === 'playing') {
      /* 숨겨진 탭에서 백그라운드 Worker 타이머가 도는 중이면 rAF 쪽은 건너뛰어 이중 계산을 막는다 */
      if (!bgTimerOn) stepPlaying(dt);
    } else if (G.mode === 'chest') {
      updateChest(dt);
    } else if (G.mode === 'over') {
      updateOver(dt);
    } else if (G.mode === 'ending') {
      updateEnding(dt);
    }

    syncMapDock(false);
    render();
    if (G.mode === 'ending') renderEnding();
    requestAnimationFrame(frame);
  }

  /* ═══════════ 타이틀 UI: 발바닥 코인 · 플레이/돌보기 탭 ═══════════ */
  var titleTab = 'play';
  var toastTimer = null;

  function toast(msg) {
    var el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    el.classList.remove('is-pop');
    void el.offsetWidth;
    el.classList.add('is-pop');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, 2400);
  }

  /* ── v2.3: 도트 UI 아이콘 — data-ico 이름의 SPR.ico_* 스프라이트를 캔버스에 선명하게 ── */
  var DOT_ICO_SCALE = 2;   /* 스프라이트 1픽셀 → 캔버스 2픽셀 (CSS display = 2배) */

  function paintDotIcon(c) {
    if (!c) return;
    var name = c.getAttribute('data-ico');
    var s = SPR['ico_' + name];
    if (!s) return;
    var sc = Number(c.getAttribute('data-scale')) || DOT_ICO_SCALE;
    if (sc < 1) sc = DOT_ICO_SCALE;
    c.width = s.w * sc;
    c.height = s.h * sc;
    var g = c.getContext('2d');
    if (!g) return;
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, c.width, c.height);
    g.drawImage(s.canvas, 0, 0, s.w, s.h, 0, 0, s.w * sc, s.h * sc);
  }

  function setDotIcon(c, name) {
    if (!c) return;
    c.setAttribute('data-ico', name);
    paintDotIcon(c);
  }

  function paintDotIcons() {
    var list = document.querySelectorAll('canvas.dot-ico');
    for (var i = 0; i < list.length; i++) paintDotIcon(list[i]);
  }

  /* 발바닥 코인 도트 스프라이트를 코인 칸 캔버스에 선명하게 그린다 */
  function paintCoinCanvases() {
    var list = document.querySelectorAll('canvas[data-coin]');
    var s = SPR.paw_coin;
    if (!s) return;
    for (var i = 0; i < list.length; i++) {
      var c = list[i];
      var g = c.getContext('2d');
      if (!g) continue;
      g.clearRect(0, 0, c.width, c.height);
      g.imageSmoothingEnabled = false;
      var sc = Math.max(1, Math.floor(Math.min(c.width / s.w, c.height / s.h)));
      var w = s.w * sc, h = s.h * sc;
      g.drawImage(s.canvas, 0, 0, s.w, s.h, Math.round((c.width - w) / 2), Math.round((c.height - h) / 2), w, h);
    }
  }

  /* 포만감 5칸 게이지 — 둥근 CSS 원 대신 도트 하트 캔버스 5칸으로 그린다.
     빈 칸은 어두운 도트 윤곽선(SPR.full_off), 채워진 칸은 금색 하트(SPR.full_on). */
  var FULL_PIP_W = 8, FULL_PIP_H = 7;

  function buildFullGauges() {
    var list = document.querySelectorAll('.full-gauge');
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      if (el.children.length === MAX_FULL) continue;
      el.innerHTML = '';
      for (var j = 0; j < MAX_FULL; j++) {
        var c = document.createElement('canvas');
        c.width = FULL_PIP_W;
        c.height = FULL_PIP_H;
        c.className = 'full-pip is-off';
        c.setAttribute('aria-hidden', 'true');
        el.appendChild(c);
      }
    }
  }

  function drawFullPip(c, on) {
    var g = c.getContext('2d');
    if (!g) return;
    g.clearRect(0, 0, c.width, c.height);
    g.imageSmoothingEnabled = false;
    var s = on ? SPR.full_on : SPR.full_off;
    if (s) g.drawImage(s.canvas, 0, 0, s.w, s.h, 0, 0, s.w, s.h);
  }

  function renderFullGauges() {
    var list = document.querySelectorAll('.full-gauge');
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      var ch = el.getAttribute('data-char') === 'dog' ? 'dog' : 'cat';
      var f = fullnessOf(ch);
      for (var j = 0; j < el.children.length; j++) {
        var on = j < f;
        el.children[j].className = on ? 'full-pip is-on' : 'full-pip is-off';
        el.children[j].setAttribute('data-on', on ? '1' : '0');
        drawFullPip(el.children[j], on);
      }
      el.setAttribute('aria-label', (ch === 'dog' ? '시바견' : '치즈냥') + ' 포만감 ' + f + '/' + MAX_FULL);
    }
    var nums = document.querySelectorAll('[data-full-num]');
    for (var k = 0; k < nums.length; k++) {
      var c2 = nums[k].getAttribute('data-full-num') === 'dog' ? 'dog' : 'cat';
      nums[k].textContent = fullnessOf(c2) + ' / ' + MAX_FULL;
    }
  }

  function renderAtkMods() {
    var list = document.querySelectorAll('.atk-mod');
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      var ch = el.getAttribute('data-char') === 'dog' ? 'dog' : 'cat';
      var info = atkModInfo(ch);
      el.textContent = info.text;
      el.classList.remove('is-up', 'is-max', 'is-down');
      el.classList.add(info.cls);
    }
  }

  function renderCareButtons() {
    var chs = ['cat', 'dog'];
    for (var i = 0; i < chs.length; i++) {
      (function (ch) {
        var card = document.querySelector('.care-card[data-char="' + ch + '"]');
        var btn = $(ch === 'dog' ? 'feedDog' : 'feedCat');
        var unlocked = ch === 'cat' || meta.dogUnlocked;
        var f = fullnessOf(ch);
        var maxed = unlocked && f >= MAX_FULL;
        var poor = unlocked && meta.coins < FEED_COST;
        if (card) card.classList.toggle('is-locked', !unlocked);
        if (btn) {
          btn.hidden = !unlocked;
          btn.disabled = !unlocked || maxed;
          btn.classList.toggle('is-maxed', maxed);
          btn.classList.toggle('is-poor', !maxed && poor);
          if (maxed) btn.textContent = '포만감 만땅!';
          else if (poor) btn.textContent = '사료 주기 (15코인) · 코인 부족';
          else btn.textContent = '사료 주기 (15코인)';
        }
        if (ch === 'dog') {
          var lockCare = $('careDogLock');
          if (lockCare) lockCare.hidden = meta.dogUnlocked;
          var ub = $('dogUnlockCare');
          if (ub) {
            ub.hidden = meta.dogUnlocked;
            ub.classList.toggle('is-short', meta.coins < DOG_UNLOCK_COST);
            ub.textContent = meta.coins >= DOG_UNLOCK_COST
              ? '시바견 데려오기 (100코인)'
              : '시바견 데려오기 (100코인) · ' + meta.coins + '/' + DOG_UNLOCK_COST;
          }
        }
      })(chs[i]);
    }
  }

  /* ═══════════ 상점(뒷골목) · 턱시도 고양이 상인 (v2.2, v2.3.1 대사·이스터에그) ═══════════ */
  var shopSelected = null;
  var shopAngry = false;      /* v2.3.1: 상인 하악질(화난 표정) 상태 */
  var shopPokeCount = 0;      /* v2.3.1: 상인 도트 연타 카운터 */
  var lastShopRandom = -1;    /* v2.3.1: 랜덤 대사 바로 전 번호 (연속 중복 방지) */
  var SHOP_LINES = {
    enter: '이쪽일세, 이방인... 아니, 이방냥. 사업 얘기나 좀 해보는 게 어떻겠냥?',
    soldout: '오호, 내 코트가 텅 비어버렸잖냥! 이제 골목길의 큰손이라옹.',
    select: '워리유 봐아아~잉?(무엇을 구매할 테냥?)',
    owned: '그건 이미 네 주머니에 있지 않냥? 아주 잘 고른 물건이라옹, 크흐흐.',
    bought: '히히히헿!! 고맙다옹.',
    poor: '돈이 모자라잖냥!! 이방냥!',
    angry: '카아아악!! (하악질) 자꾸 찌르면 물건 안 판다옹!! 이방냥, 당장 손 떼라옹!!'
  };

  /* v2.3.1: 상인 도트(NPC)를 누르면 랜덤으로 하는 5종 대사 */
  var SHOP_RANDOM = [
    '흥미로운 물건이 아주 많지... 눈으로만 보지 말고 골라 보라옹.',
    '이 코트 안엔 없는 게 없다옹. ...물론 코인만 두둑하다면 말이냥.',
    '골목길 소문 들었냥? 오늘 배고픈 대장이 유난히 날뛰더구만...',
    '츄르 냄새가 진동하는구만... 이방냥, 한 건 크게 당겼나 본데?',
    '가끔 어디서 본 듯한 코트라고? 크흐흐... 먼 스페인 어느 마을 상인 선배한테 물려받은 거라옹.'
  ];

  /* 플레이 탭에서 고른 캐릭터에 맞춰 '이방냥' ↔ '이방멍'으로 바뀐다 */
  function npcLocalize(t) {
    return chosenChar === 'dog' ? t.split('이방냥').join('이방멍') : t;
  }
  function npcLine(kind) {
    return npcLocalize(SHOP_LINES[kind] || '');
  }

  function setShopText(text) {
    var p = $('shopSay');
    if (p) p.textContent = text;
    var b = $('shopBubble');
    if (b) {
      b.classList.remove('is-pop');
      void b.offsetWidth;
      b.classList.add('is-pop');
    }
  }

  function setShopLine(kind) {
    setShopText(npcLine(kind));
  }

  /* 턱시도 고양이 상인 도트 스프라이트를 상점 캔버스에 3배로 선명하게 */
  function drawShopNpc() {
    var c = $('shopNpc');
    if (!c) return;
    var g = c.getContext('2d');
    if (!g) return;
    g.clearRect(0, 0, c.width, c.height);
    g.imageSmoothingEnabled = false;
    /* v2.3.1: 화난 상태면 송곳니를 드러낸 화난 표정 스프라이트로 교체 */
    var s = shopAngry ? (SPR.npc_merchant_angry || SPR.npc_merchant) : SPR.npc_merchant;
    if (!s) return;
    var sc = Math.max(1, Math.floor(Math.min(c.width / s.w, c.height / s.h)));
    var w = s.w * sc, h = s.h * sc;
    g.drawImage(s.canvas, 0, 0, s.w, s.h, Math.round((c.width - w) / 2), Math.round((c.height - h) / 2), w, h);
  }

  /* v2.3.1: 화난 표정·연타 카운터를 기본 상태로 되돌린다 (v2.3.2: 통통 튀기 클래스도 함께 해제) */
  function resetShopMerchant() {
    shopAngry = false;
    shopPokeCount = 0;
    var c = $('shopNpc');
    if (c) c.classList.remove('is-angry', 'is-angry-hop');
    drawShopNpc();
  }

  /* v2.3.2: 화나서 발 동동 — 두 번 통통 튀는 1회성 애니메이션을 매번 처음부터 다시 재생.
     화난 상태(is-angry)에서는 둥실거림이 멈춘 정적 자세를 유지하고, 이 클래스는 잠깐만 붙는다. */
  function hopShopNpc() {
    var c = $('shopNpc');
    if (!c) return;
    c.classList.add('is-angry');
    c.classList.remove('is-angry-hop');
    void c.offsetWidth;   /* 리플로우로 애니메이션을 처음부터 다시 재생 (재클릭 때마다) */
    c.classList.add('is-angry-hop');
  }

  /* v2.3.1: 상인 도트를 연속으로 10번 넘게(11번째 이상) 누르면 하악질 이스터에그 */
  function pokeShopNpc() {
    shopPokeCount++;
    if (shopAngry || shopPokeCount > 10) {
      shopAngry = true;
      drawShopNpc();
      hopShopNpc();
      setShopLine('angry');
      sfx('hiss');
      return;
    }
    /* 1~10번째: 5종 랜덤 대사 — 바로 전 대사는 피한다 */
    var idx;
    if (lastShopRandom < 0) {
      idx = Math.floor(Math.random() * SHOP_RANDOM.length);
    } else {
      idx = Math.floor(Math.random() * (SHOP_RANDOM.length - 1));
      if (idx >= lastShopRandom) idx++;
    }
    lastShopRandom = idx;
    setShopText(npcLocalize(SHOP_RANDOM[idx]));
    sfx('uiPop');
  }

  function paintShopIcons() {
    var list = document.querySelectorAll('canvas[data-shop-icon]');
    for (var i = 0; i < list.length; i++) {
      var c = list[i];
      var id = c.getAttribute('data-shop-icon');
      var s = SPR['shop_' + id];
      if (!s) continue;
      var g = c.getContext('2d');
      if (!g) continue;
      g.clearRect(0, 0, c.width, c.height);
      g.imageSmoothingEnabled = false;
      var sc = Math.max(1, Math.floor(Math.min(c.width / s.w, c.height / s.h)));
      var w = s.w * sc, h = s.h * sc;
      g.drawImage(s.canvas, 0, 0, s.w, s.h, Math.round((c.width - w) / 2), Math.round((c.height - h) / 2), w, h);
    }
  }

  function renderShop() {
    for (var i = 0; i < SHOP_IDS.length; i++) {
      var id = SHOP_IDS[i];
      var item = SHOP_ITEMS[id];
      var card = document.querySelector('.shop-card[data-shop="' + id + '"]');
      if (!card) continue;
      var owned = hasShopItem(id);
      var poor = !owned && meta.coins < item.price;
      var sel = shopSelected === id;
      card.classList.toggle('is-owned', owned);
      card.classList.toggle('is-selected', sel);
      card.classList.toggle('is-poor', poor);
      card.setAttribute('aria-pressed', sel ? 'true' : 'false');
      var badge = card.querySelector('[data-shop-badge="' + id + '"]');
      if (badge) {
        badge.textContent = owned ? '보유 중' : (poor ? '코인 부족' : '구매');
        badge.classList.toggle('is-owned', owned);
        badge.classList.toggle('is-poor', poor);
      }
    }
    var btn = $('shopBuyBtn');
    if (btn) {
      if (!shopSelected) {
        btn.disabled = true;
        btn.textContent = '아이템을 골라 주세요';
      } else if (hasShopItem(shopSelected)) {
        btn.disabled = true;
        btn.textContent = SHOP_ITEMS[shopSelected].name + ' · 이미 보유 중';
      } else {
        btn.disabled = false;
        btn.textContent = SHOP_ITEMS[shopSelected].name + ' 구매 · ' + SHOP_ITEMS[shopSelected].price + ' 코인';
      }
    }
  }

  /* 상점 탭에 들어올 때마다 선택·화난 상태를 비우고 입장 대사를 띄운다.
     모든 아이템을 이미 보유했으면 완판(큰손) 대사를 띄운다. */
  function openShop() {
    shopSelected = null;
    resetShopMerchant();
    paintShopIcons();
    var allOwned = true;
    for (var i = 0; i < SHOP_IDS.length; i++) {
      if (!hasShopItem(SHOP_IDS[i])) { allOwned = false; break; }
    }
    setShopLine(allOwned ? 'soldout' : 'enter');
    renderShop();
  }

  function selectShopItem(id) {
    if (!SHOP_ITEMS[id]) return;
    resetShopMerchant();
    shopSelected = id;
    setShopLine(hasShopItem(id) ? 'owned' : 'select');
    renderShop();
    sfx('uiPop');
  }

  function buyShopItem() {
    resetShopMerchant();
    var id = shopSelected;
    if (!id || !SHOP_ITEMS[id]) return false;
    var item = SHOP_ITEMS[id];
    if (hasShopItem(id)) {
      renderShop();
      return false;
    }
    if (meta.coins < item.price) {
      setShopLine('poor');
      sfx('deny');
      toast('발바닥 코인이 부족해요! (보유 ' + meta.coins + ' / ' + item.price + ')');
      renderShop();
      return false;
    }
    meta.coins -= item.price;
    meta.shop[id] = true;
    saveMeta();
    setShopLine('bought');
    sfx('coin');   /* v2.3.1: 구매 성공 — 경쾌한 '짤랑' */
    updateSpeedUi();
    syncMapDock(true);
    updateMetaUi();
    renderShop();
    toast(item.name + ' 구매 완료!');
    return true;
  }

  function updateMetaUi() {
    var cn = $('titleCoinNum');
    if (cn) cn.textContent = String(meta.coins);
    var chars = document.querySelectorAll('.char-card');
    for (var i = 0; i < chars.length; i++) {
      var ch = chars[i].getAttribute('data-char') === 'dog' ? 'dog' : 'cat';
      var locked = ch === 'dog' && !meta.dogUnlocked;
      chars[i].classList.toggle('is-locked', locked);
      chars[i].classList.toggle('is-on', ch === chosenChar);
      /* 잠긴 카드도 누르면 언락을 시도하는 버튼이라 disabled로 막지 않는다 */
      chars[i].setAttribute('title', locked ? '100 발바닥 코인으로 시바견 언락' : '');
    }
    var lo = $('dogLockOverlay');
    if (lo) lo.hidden = meta.dogUnlocked;
    var unb = $('dogUnlockPlay');
    if (unb) {
      unb.textContent = meta.coins >= DOG_UNLOCK_COST
        ? '100 코인으로 언락'
        : '100 코인으로 언락 (' + meta.coins + '/' + DOG_UNLOCK_COST + ')';
    }
    renderFullGauges();
    renderAtkMods();
    renderCareButtons();
    renderShop();
  }

  /* 사료 주기 도트 반응 (콩콩 뛰기 + '+1' + 도트 하트) */
  function reactCareChar(ch) {
    var cards = document.querySelectorAll('.care-card[data-char="' + ch + '"]');
    for (var i = 0; i < cards.length; i++) {
      (function (card) {
        card.classList.remove('is-happy');
        void card.offsetWidth;
        var wrap = card.querySelector('.care-preview-wrap');
        if (wrap) {
          var old = wrap.querySelector('canvas.care-heart');
          if (old && old.parentNode) old.parentNode.removeChild(old);
          var hc = document.createElement('canvas');
          hc.className = 'dot-ico care-heart';
          hc.setAttribute('data-ico', 'heart');
          hc.setAttribute('aria-hidden', 'true');
          paintDotIcon(hc);
          wrap.appendChild(hc);
        }
        card.classList.add('is-happy');
        setTimeout(function () {
          card.classList.remove('is-happy');
          var h2 = card.querySelector('canvas.care-heart');
          if (h2 && h2.parentNode) h2.parentNode.removeChild(h2);
        }, 720);
      })(cards[i]);
    }
  }

  function feedChar(ch) {
    ch = ch === 'dog' ? 'dog' : 'cat';
    var name = ch === 'dog' ? '시바견' : '치즈냥';
    if (ch === 'dog' && !meta.dogUnlocked) {
      toast('시바견을 먼저 데려와야 해요!');
      return false;
    }
    if (fullnessOf(ch) >= MAX_FULL) {
      toast(name + '은(는) 이미 포만감 만땅이에요!');
      return false;
    }
    if (meta.coins < FEED_COST) {
      toast('발바닥 코인이 부족해요! (보유 ' + meta.coins + ' / ' + FEED_COST + ')');
      return false;
    }
    meta.coins -= FEED_COST;
    meta.fullness[ch] = clampFull(meta.fullness[ch] + 1);
    saveMeta();
    sfx('feed');
    reactCareChar(ch);
    updateMetaUi();
    toast(name + ' 포만감 +1 (' + meta.fullness[ch] + '/' + MAX_FULL + ') · 간식 파워 +' + (meta.fullness[ch] * 5) + '%');
    return true;
  }

  function unlockDog() {
    if (meta.dogUnlocked) return true;
    if (meta.coins < DOG_UNLOCK_COST) {
      toast('발바닥 코인이 부족해요! (보유 ' + meta.coins + ' / ' + DOG_UNLOCK_COST + ')');
      sfx('select');
      return false;
    }
    meta.coins -= DOG_UNLOCK_COST;
    meta.dogUnlocked = true;
    meta.fullness.dog = MAX_FULL;   /* 데려온 날은 포만감 만땅에서 시작 */
    saveMeta();
    sfx('unlock');
    updateMetaUi();
    drawCharPreviews();
    toast('시바견을 데려왔어요! 포만감 만땅으로 시작해요');
    return true;
  }

  function setTitleTab(tab) {
    titleTab = (tab === 'care' || tab === 'shop') ? tab : 'play';
    var tabs = {
      play: [$('tabPlay'), $('tabPanelPlay')],
      care: [$('tabCare'), $('tabPanelCare')],
      shop: [$('tabShop'), $('tabPanelShop')]
    };
    for (var key in tabs) {
      if (!tabs.hasOwnProperty(key)) continue;
      var btn = tabs[key][0], panel = tabs[key][1];
      var on = (key === titleTab);
      if (btn) {
        btn.classList.toggle('is-on', on);
        btn.setAttribute('aria-selected', on ? 'true' : 'false');
      }
      if (panel) panel.hidden = !on;
    }
    if (titleTab === 'care') {
      resetShopMerchant();   /* v2.3.1: 다른 탭으로 이동하면 상인 화난 상태·연타 카운터 초기화 */
      drawCharPreviews();
      updateMetaUi();
    } else if (titleTab === 'shop') {
      openShop();
      updateMetaUi();
    } else {
      resetShopMerchant();
    }
  }

  /* ═══════════ UI 연결 ═══════════ */
  function bindUI() {
    var chars = document.querySelectorAll('.char-card');
    var i;
    for (i = 0; i < chars.length; i++) {
      (function (el) {
        el.addEventListener('click', function () {
          var c = el.getAttribute('data-char') || 'cat';
          sfx('uiPop');   /* v2.3.1: 타이틀 캐릭터 카드 — 뽀용! */
          if (c === 'dog' && !meta.dogUnlocked) {
            /* 잠긴 시바견 카드를 누르면 언락을 시도한다 (100코인) */
            if (unlockDog()) {
              chosenChar = 'dog';
              saveStr(KEY.char, chosenChar);
              drawCharPreviews();
              renderCharStats();
              updateMetaUi();
            }
            return;
          }
          chosenChar = c;
          for (var j = 0; j < chars.length; j++) chars[j].classList.remove('is-on');
          el.classList.add('is-on');
          saveStr(KEY.char, chosenChar);
          drawCharPreviews();
          renderCharStats();
          updateMetaUi();
        });
      })(chars[i]);
    }

    /* 뒷골목 / 플레이 / 돌보기 탭 — v2.3.1: 뽀용! (uiPop) */
    var tabPlayBtn = $('tabPlay'), tabCareBtn = $('tabCare'), tabShopBtn = $('tabShop');
    if (tabPlayBtn) tabPlayBtn.addEventListener('click', function () { sfx('uiPop'); setTitleTab('play'); });
    if (tabCareBtn) tabCareBtn.addEventListener('click', function () { sfx('uiPop'); setTitleTab('care'); });
    if (tabShopBtn) tabShopBtn.addEventListener('click', function () { sfx('uiPop'); setTitleTab('shop'); });

    /* v2.3.1: 상인 도트 클릭 — 랜덤 대사, 10번 넘게 연타하면 하악질 이스터에그 */
    var shopNpcEl = $('shopNpc');
    if (shopNpcEl) {
      shopNpcEl.addEventListener('click', function (e) {
        if (e && e.stopPropagation) e.stopPropagation();
        pokeShopNpc();
      });
      shopNpcEl.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
          if (e.preventDefault) e.preventDefault();
          pokeShopNpc();
        }
      });
      /* v2.3.2: 발 동동 1회성 애니메이션이 끝나면 클래스를 떼어 정적 상태로 돌아간다 */
      shopNpcEl.addEventListener('animationend', function (e) {
        if (e.animationName === 'npc-angry-hop' && shopNpcEl.classList.contains('is-angry')) {
          shopNpcEl.classList.remove('is-angry-hop');
        }
      });
    }

    /* 상점: 아이템 카드 선택 → 구매 버튼 */
    var shopCards = document.querySelectorAll('.shop-card');
    for (i = 0; i < shopCards.length; i++) {
      (function (el) {
        el.addEventListener('click', function (e) {
          if (e && e.stopPropagation) e.stopPropagation();
          selectShopItem(el.getAttribute('data-shop'));
        });
      })(shopCards[i]);
    }
    var shopBuyBtn = $('shopBuyBtn');
    if (shopBuyBtn) shopBuyBtn.addEventListener('click', function (e) {
      if (e && e.stopPropagation) e.stopPropagation();
      buyShopItem();
    });

    /* 사료 주기 · 시바견 데려오기 */
    var feedBtns = document.querySelectorAll('[data-feed]');
    for (i = 0; i < feedBtns.length; i++) {
      (function (el) {
        el.addEventListener('click', function (e) {
          if (e && e.stopPropagation) e.stopPropagation();
          sfx('uiPop');   /* v2.3.1: 타이틀 버튼 — 뽀용! */
          feedChar(el.getAttribute('data-feed'));
        });
      })(feedBtns[i]);
    }
    var unlockCareBtn = $('dogUnlockCare');
    if (unlockCareBtn) unlockCareBtn.addEventListener('click', function (e) {
      if (e && e.stopPropagation) e.stopPropagation();
      sfx('uiPop');
      unlockDog();
    });

    var startBtn = $('startBtn');
    if (startBtn) startBtn.addEventListener('click', function () { sfx('uiPop'); startRun(); });

    var retry = $('retryBtn');
    if (retry) retry.addEventListener('click', function () { startRun(); });

    var change = $('changeBtn');
    if (change) change.addEventListener('click', function () {
      sfx('uiPop');
      $('resultScreen').hidden = true;
      $('titleScreen').hidden = false;
      G.mode = 'title';
      $('hud').hidden = true;
      $('bossBarWrap').hidden = true;
      $('bossWarn').hidden = true;
      bgmStop();
      refreshBestTexts();
      drawCharPreviews();
      renderCharStats();
      setTitleTab('play');
      paintCoinCanvases();
      updateMetaUi();
    });

    var skip = $('skipBtn');
    if (skip) skip.addEventListener('click', function () { finishOver(); });

    /* v2.4 클리어 엔딩 — 1단계 도장 클릭으로 즉시 2단계 · '다음 날로' 버튼 · 3단계 클릭 스킵 */
    var ending1El = $('ending1');
    if (ending1El) ending1El.addEventListener('click', function () { advanceEnding(); });
    var nextDayBtn = $('nextDayBtn');
    if (nextDayBtn) nextDayBtn.addEventListener('click', function (e) {
      if (e && e.stopPropagation) e.stopPropagation();
      sfx('uiPop');
      goEndingStage3();
    });
    var ending3El = $('ending3');
    if (ending3El) ending3El.addEventListener('click', function () { advanceEnding(); });

    var pauseBtn = $('pauseBtn');
    if (pauseBtn) pauseBtn.addEventListener('click', function (e) { e.stopPropagation(); togglePause(); });

    /* v2.5: 레벨업 랜덤으로 고르기 — 1회만 / 내내, HUD 자동선택 ON 배지 해제 */
    var randOnceBtn = $('randOnceBtn');
    if (randOnceBtn) randOnceBtn.addEventListener('click', function (e) { if (e && e.stopPropagation) e.stopPropagation(); onRandOnceClick(); });
    var randAlwaysBtn = $('randAlwaysBtn');
    if (randAlwaysBtn) randAlwaysBtn.addEventListener('click', function (e) { if (e && e.stopPropagation) e.stopPropagation(); onRandAlwaysClick(); });
    var autoPickChip = $('autoPickChip');
    if (autoPickChip) autoPickChip.addEventListener('click', function (e) {
      if (e && e.stopPropagation) e.stopPropagation();
      if (!autoPickRun) return;
      setAutoPick(false);
      sfx('uiPop');
      toast('랜덤 자동 선택 OFF');
    });

    var resumeBtn = $('resumeBtn');
    if (resumeBtn) resumeBtn.addEventListener('click', function () { togglePause(); });

    var quitBtn = $('quitBtn');
    if (quitBtn) quitBtn.addEventListener('click', function () {
      $('pauseScreen').hidden = true;
      $('titleScreen').hidden = false;
      G.mode = 'title';
      $('hud').hidden = true;
      $('bossBarWrap').hidden = true;
      $('bossWarn').hidden = true;
      $('hint').hidden = true;
      G.hintT = 0;
      bgmStop();
      refreshBestTexts();
      drawCharPreviews();
      renderCharStats();
      setTitleTab('play');
      paintCoinCanvases();
      updateMetaUi();
    });

    var endRunBtn = $('endRunBtn');
    if (endRunBtn) endRunBtn.addEventListener('click', function (e) {
      if (e && e.stopPropagation) e.stopPropagation();
      endRunNow();
    });

    var chestBtn = $('chestBtn');
    if (chestBtn) chestBtn.addEventListener('click', function (e) {
      if (e && e.stopPropagation) e.stopPropagation();
      closeChestModal();
    });

    var mute = $('muteBtn');
    if (mute) mute.addEventListener('click', function () { toggleMute(); });

    var mapBtn = $('mapBtn');
    if (mapBtn) mapBtn.addEventListener('click', function (e) {
      if (e && e.stopPropagation) e.stopPropagation();
      toggleMap();
    });

    var speedBtn = $('speedBtn');
    if (speedBtn) speedBtn.addEventListener('click', function (e) {
      if (e && e.stopPropagation) e.stopPropagation();
      cycleSpeed();
    });

    var speedSegs = document.querySelectorAll('.speed-seg');
    for (i = 0; i < speedSegs.length; i++) {
      (function (el) {
        el.addEventListener('click', function (e) {
          if (e && e.stopPropagation) e.stopPropagation();
          setSpeed(el.getAttribute('data-speed'));
        });
      })(speedSegs[i]);
    }

    var bgmBtn = $('bgmToggleBtn');
    if (bgmBtn) bgmBtn.addEventListener('click', function (e) {
      if (e && e.stopPropagation) e.stopPropagation();
      toggleBgm();
    });

    var vol = $('bgmVol');
    if (vol) {
      var onVol = function () {
        var v = Number(vol.value);
        if (isNaN(v)) v = 45;
        setBgmVolume(v / 100);
      };
      vol.addEventListener('input', onVol);
      vol.addEventListener('change', onVol);
    }

    /* 효과음(SFX) 켜기/끄기 · 음량 슬라이더 */
    var sfxBtn = $('sfxToggleBtn');
    if (sfxBtn) sfxBtn.addEventListener('click', function (e) {
      if (e && e.stopPropagation) e.stopPropagation();
      toggleSfx();
    });
    var sfxVolEl = $('sfxVol');
    if (sfxVolEl) {
      var onSfxVol = function () {
        var v = Number(sfxVolEl.value);
        if (isNaN(v)) v = 100;
        setSfxVolume(v / 100);
      };
      sfxVolEl.addEventListener('input', onSfxVol);
      sfxVolEl.addEventListener('change', onSfxVol);
    }

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    canvas.addEventListener('pointerleave', function (e) { if (joyActive && e.pointerId === joyId) onPointerUp(e); });

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('resize', function () { resize(); });
    /* 창 전환·탭 숨김으로 자동 일시정지하지 않는다.
       다만 포커스를 잃는 순간 눌려 있던 키·조이스틱은 풀어 캐릭터가 계속 걸어가지 않게 한다. */
    window.addEventListener('blur', function () {
      clearInput();
    });
    document.addEventListener('visibilitychange', function () {
      clearInput();
      if (document.hidden) {
        /* PC에서는 숨겨진 동안에도 게임이 이어 돌아가게 한다 */
        if (isDesktopBgAllowed()) {
          startBgTimer();
        } else {
          stopBgTimer();
          lastT = 0;
        }
      } else {
        /* PC였다면 백그라운드 tick 뒤의 잔여 시간만 이어 받고, 모바일이었다면 기존처럼 초기화 */
        if (finishBgTimer()) lastT = nowMs();
        else lastT = 0;
      }
    });
  }

  function drawPauseChar() {
    var c = $('pauseChar');
    if (!c) return;
    var g = c.getContext('2d');
    if (!g) return;
    var W = c.width, H = c.height;
    g.clearRect(0, 0, W, H);
    g.imageSmoothingEnabled = false;
    var spr = SPR[player ? player.spr : 'player_cat'];
    if (!spr) return;
    var sc = Math.max(2, Math.floor(Math.min((W - 8) / spr.w, (H - 12) / spr.h)));
    var w = spr.w * sc, h = spr.h * sc;
    g.globalAlpha = 0.16;
    g.fillStyle = '#4a2f22';
    g.fillRect(Math.round((W - w) / 2) + 4, Math.round((H + h) / 2) - 3, Math.max(2, w - 8), 3);
    g.globalAlpha = 1;
    g.drawImage(spr.canvas, 0, 0, spr.w, spr.h, Math.round((W - w) / 2), Math.round((H - h) / 2), w, h);
  }

  function drawCharPreviews() {
    var list = document.querySelectorAll('.char-preview, .care-preview');
    for (var i = 0; i < list.length; i++) {
      var c = list[i];
      var ch = c.getAttribute('data-char');
      var g = c.getContext('2d');
      if (!g) continue;
      g.clearRect(0, 0, c.width, c.height);
      g.imageSmoothingEnabled = false;
      var s = SPR[ch === 'dog' ? 'player_dog' : 'player_cat'];
      if (!s) continue;
      var sc = 6;
      var w = s.w * sc, h = s.h * sc;
      var x = Math.round((c.width - w) / 2);
      var y = Math.round((c.height - h) / 2) + 6;
      /* 그림자 */
      g.globalAlpha = 0.18;
      g.fillStyle = '#4a2f22';
      g.fillRect(x + 10, y + h - 2, w - 20, 4);
      g.globalAlpha = 1;
      g.drawImage(s.canvas, 0, 0, s.w, s.h, x, y, w, h);
    }
    var fedIcon = $('fedIcon');
    if (fedIcon) {
      var g2 = fedIcon.getContext('2d');
      var s2 = SPR.churu;
      if (g2 && s2) {
        g2.imageSmoothingEnabled = false;
        g2.drawImage(s2.canvas, 0, 0, s2.w, s2.h, 0, 0, 10, 4);
      }
    }
  }

  /* ═══════════ 캐릭터 능력치 미리보기 (실제 게임 값 그대로) ═══════════ */
  function charInfo(ch) {
    var p = makePlayer(ch);
    var wid = null;
    for (var k in p.weapons) {
      if (p.weapons.hasOwnProperty(k)) { wid = k; break; }
    }
    var w = wid ? WEAPONS[wid] : null;
    var isDog = p.char === 'dog';
    return {
      ch: p.char,
      name: isDog ? '시바견' : '치즈냥',
      tag: isDog ? '튼튼 · 자석 넓음' : '연사 빠름 · 슬로우',
      weaponId: wid,
      weapon: w ? w.name : '',
      speed: p.baseSpeed,
      hp: p.baseHp,
      magnet: p.baseMagnet
    };
  }

  /* 게이지 최대값 — 두 캐릭터 중 큰 값보다 조금 위 (표시 수치는 게임 값 그대로) */
  var STAT_MAX = { speed: 56, hp: 160, magnet: 90 };

  function setStatBar(barId, valId, v, max) {
    var b = $(barId);
    if (b) b.style.width = Math.round(clamp(v / max, 0.08, 1) * 100) + '%';
    var n = $(valId);
    if (n) n.textContent = String(v);
  }

  function renderCharStats() {
    var info = charInfo(chosenChar);
    if ($('statWeapon')) $('statWeapon').textContent = info.weapon;
    if ($('statTag')) $('statTag').textContent = info.tag;
    setStatBar('barSpeed', 'valSpeed', info.speed, STAT_MAX.speed);
    setStatBar('barHp', 'valHp', info.hp, STAT_MAX.hp);
    setStatBar('barMag', 'valMag', info.magnet, STAT_MAX.magnet);
    var c = $('statWeaponIcon');
    if (c) {
      var g = c.getContext('2d');
      var sprName = (info.weaponId && WEAPONS[info.weaponId]) ? WEAPONS[info.weaponId].spr : 'churu';
      var s = SPR[sprName] || SPR.churu;
      if (g && s) {
        g.clearRect(0, 0, c.width, c.height);
        g.imageSmoothingEnabled = false;
        var sc = Math.max(2, Math.floor(Math.min((c.width - 6) / s.w, (c.height - 6) / s.h)));
        var ww = s.w * sc, hh = s.h * sc;
        g.drawImage(s.canvas, 0, 0, s.w, s.h, Math.round((c.width - ww) / 2), Math.round((c.height - hh) / 2), ww, hh);
      }
    }
  }

  /* ═══════════ 시작 ═══════════ */
  function init() {
    muted = loadStr(KEY.muted, '0') === '1';
    loadMeta();
    chosenChar = loadStr(KEY.char, 'cat') === 'dog' ? 'dog' : 'cat';
    /* 시바견이 아직 잠겨 있으면 치즈냥으로 돌린다 */
    if (chosenChar === 'dog' && !meta.dogUnlocked) chosenChar = 'cat';
    var chars = document.querySelectorAll('.char-card');
    for (var i = 0; i < chars.length; i++) {
      if (chars[i].getAttribute('data-char') === chosenChar) chars[i].classList.add('is-on');
      else chars[i].classList.remove('is-on');
    }
    resize();
    buildHearts();
    buildFullGauges();
    paintDotIcons();
    updateMuteBtn();
    updateSpeedUi();
    bindUI();
    bgmInit();
    sfxInit();
    mapInit();
    paintCoinCanvases();
    drawShopNpc();
    paintShopIcons();
    setTitleTab('play');
    updateMetaUi();
    drawCharPreviews();
    renderCharStats();
    drawPauseChar();
    refreshBestTexts();
    $('hud').hidden = true;
    $('titleScreen').hidden = false;
    $('levelupScreen').hidden = true;
    $('resultScreen').hidden = true;
    $('pauseScreen').hidden = true;
    $('skipBtn').hidden = true;
    $('hint').hidden = true;
    G.mode = 'title';
    requestAnimationFrame(frame);
  }

  /* 테스트용 노출 (헤드리스 검증) */
  window.__SNACK__ = {
    G: G,
    startRun: startRun,
    finishOver: finishOver,
    update: update,
    updateOver: updateOver,
    render: render,
    togglePause: togglePause,
    chooseCard: function (i) {
      var cards = document.querySelectorAll('#cardRow .card');
      if (cards[i]) cards[i].click();
    },
    getPlayer: function () { return player; },
    getEnemies: function () { return enemies; },
    getBullets: function () { return bullets; },
    getBoss: function () { return boss; },
    spawnBoss: spawnBoss,
    hurt: hurtPlayer,
    kill: function () { if (player) { player.invuln = 0; hurtPlayer(999999); } },
    feedBoss: function (n) { if (boss) { boss.feed = boss.need; boss.state = 'balloon'; boss.st = 0; } },
    levelUp: levelUp,
    keys: keys,
    setDir: function (x, y) { joyActive = true; joyDx = x; joyDy = y; },
    clearDir: function () { joyActive = false; joyDx = 0; joyDy = 0; },
    resize: resize,
    drawResultChar: drawResultChar,
    chooseCardIndex: chooseCardIndex,
    endRunNow: endRunNow,
    xpNeedFor: xpNeedFor,
    getRewards: function () { return rewards; },
    getDrops: function () { return drops; },
    dropBossReward: dropBossReward,
    applyGrowth: applyGrowth,
    maxOut: function () {
      var id;
      for (id in WEAPONS) if (WEAPONS.hasOwnProperty(id)) player.weapons[id] = WEAPONS[id].max;
      for (id in PASSIVES) if (PASSIVES.hasOwnProperty(id)) player.passives[id] = PASSIVES[id].max;
      if (!player.growth) player.growth = { atk: 0, cd: 0, proj: 0, spd: 0 };
      for (id in GROWTH) if (GROWTH.hasOwnProperty(id)) player.growth[id] = GROWTH[id].max;
      recomputePassives();
    },
    setGrowth: function (id, v) {
      if (!player.growth) player.growth = { atk: 0, cd: 0, proj: 0, spd: 0 };
      player.growth[id] = v;
      recomputePassives();
    },
    resetGrowth: function () {
      player.growth = { atk: 0, cd: 0, proj: 0, spd: 0 };
      recomputePassives();
    },
    /* v2.5 풀강 보너스·랜덤 고르기 검증용 */
    getRunBuff: function () {
      if (!runBuff) return null;
      var d = RUN_BUFFS[runBuff.id];
      return { id: runBuff.id, name: d ? d.name : '', remain: runBuff.remain, sec: Math.max(1, Math.ceil(runBuff.remain)) };
    },
    applyRunBuff: applyRunBuff,
    getAutoPick: function () { return autoPickRun; },
    setAutoPick: setAutoPick,
    getCurrentCards: function () { return currentCards.map(function (c) { return c.type + ':' + c.id; }); },
    randOnce: onRandOnceClick,
    randAlways: onRandAlwaysClick,
    clearExtras: clearRunExtras,
    addXp: addXp,
    buffDefs: function () { return RUN_BUFFS; },
    buffSec: function () { return RUN_BUFF_SEC; },
    buildCards: buildCards,
    mkCards: function () { var cs = buildCards(); return cs.map(function (c) { return c.type + ':' + (c.id || ''); }); },
    /* 검증용 */
    view: function () { return { K: K, VW: Math.round(VW * 10) / 10, VH: Math.round(VH * 10) / 10, CSSW: CSSW, CSSH: CSSH, DPR: DPR }; },
    charInfo: charInfo,
    potatoRadius: potatoRadius,
    getArrow: function () { return { a: Math.round(arrowA * 100) / 100, shown: arrowDbg.shown, x: arrowDbg.x, y: arrowDbg.y, ang: arrowDbg.ang, inside: arrowDbg.inside }; },
    sfx: sfx,
    sfxCounts: function () { return sfxCount; },
    resetSfx: function () { sfxCount = {}; lastSfx = {}; },
    toggleMap: toggleMap,
    mapState: function () { var w = $('mapWrap'); return { on: mapOn, hidden: w ? !!w.hidden : null, dockHidden: $('mapDock') ? !!$('mapDock').hidden : null }; },
    bgmState: function () { return { on: bgmOn, vol: bgmVol, muted: muted, el: !!bgmEl, playing: !!(bgmEl && bgmEl.paused === false) }; },
    toggleBgm: toggleBgm,
    toggleMute: toggleMute,
    clearInput: clearInput,
    keysRef: function () { return keys; },
    setBgmVolume: setBgmVolume,
    speed: function () { return gameSpeed; },
    speeds: function () { return SPEEDS.slice(); },
    cycleSpeed: cycleSpeed,
    setSpeed: setSpeed,
    isDesktopBgAllowed: isDesktopBgAllowed,
    bgTick: onBgTick,
    bgState: function () { return { on: bgTimerOn, lastT: bgLastT, worker: !!bgWorker, fallback: bgUseFallback, interval: bgIntervalId !== null, hidden: !!document.hidden, lastFrameT: lastT }; },
    speedState: function () {
      var b = $('speedBtn');
      var on = [];
      var segs = document.querySelectorAll('.speed-seg');
      for (var si = 0; si < segs.length; si++) if (segs[si].classList.contains('is-on')) on.push(segs[si].getAttribute('data-speed'));
      return { mul: gameSpeed, idx: speedIdx, text: b ? b.textContent : null, fast: b ? b.classList.contains('is-fast') : false, segOn: on };
    },
    potatoFire: function (lv) { WEAPONS.potato.fire(lv || 1); },
    aura: function () { return { R: potatoRadius(), mode: G.mode, t: G.t }; },
    /* v2.1 발바닥 코인 · 돌보기 검증용 */
    getMeta: function () {
      return {
        coins: meta.coins, dogUnlocked: meta.dogUnlocked,
        fullness: { cat: meta.fullness.cat, dog: meta.fullness.dog },
        shop: { speed: meta.shop.speed, map: meta.shop.map }
      };
    },
    setMeta: function (o) {
      if (!o) return;
      if (typeof o.coins === 'number') meta.coins = Math.max(0, Math.floor(o.coins));
      if (o.dogUnlocked !== undefined) meta.dogUnlocked = !!o.dogUnlocked;
      if (o.fullness) {
        if (o.fullness.cat !== undefined) meta.fullness.cat = clampFull(o.fullness.cat);
        if (o.fullness.dog !== undefined) meta.fullness.dog = clampFull(o.fullness.dog);
      }
      if (o.shop) {
        if (o.shop.speed !== undefined) meta.shop.speed = !!o.shop.speed;
        if (o.shop.map !== undefined) meta.shop.map = !!o.shop.map;
      }
      saveMeta();
      updateSpeedUi();
      syncMapDock(true);
      updateMetaUi();
    },
    feedChar: feedChar,
    unlockDog: unlockDog,
    fullnessAtkMul: fullnessAtkMul,
    setTitleTab: setTitleTab,
    getTitleTab: function () { return titleTab; },
    getChosenChar: function () { return chosenChar; },
    paintCoinCanvases: paintCoinCanvases,
    paintDotIcons: paintDotIcons,
    toast: toast,
    /* v2.2 상점 · 효과음 검증용 */
    getShop: function () {
      return {
        selected: shopSelected,
        say: $('shopSay') ? $('shopSay').textContent : '',
        items: SHOP_ITEMS,
        owned: { speed: hasShopItem('speed'), map: hasShopItem('map') },
        locked: { speed: speedLocked(), map: mapLocked() }
      };
    },
    selectShopItem: selectShopItem,
    buyShopItem: buyShopItem,
    hasShopItem: hasShopItem,
    npcLine: npcLine,
    /* v2.3.1 뒷골목·이스터에그 검증용 */
    getNpc: function () {
      return {
        angry: shopAngry,
        pokes: shopPokeCount,
        sprite: shopAngry ? 'npc_merchant_angry' : 'npc_merchant',
        lastRandom: lastShopRandom,
        randomLines: SHOP_RANDOM.slice(),
        lines: SHOP_LINES
      };
    },
    pokeShopNpc: pokeShopNpc,
    sfxState: function () { return { on: sfxOn, vol: sfxVol }; },
    setSfxVolume: setSfxVolume,
    toggleSfx: toggleSfx,
    /* v2.4 30분 완주 클리어 엔딩 검증용 */
    setTime: function (sec) {
      if (!player) return false;
      G.t = clamp(Number(sec) || 0, 0, RUN_LIMIT_SEC);
      hudCache.t = -1;
      syncHud(true);
      if ($('timer')) $('timer').textContent = fmtTime(G.t);
      return G.t;
    },
    triggerEnding: function () {
      if (G.mode !== 'playing') return false;
      G.t = RUN_LIMIT_SEC;
      return startEnding();
    },
    endingState: function () {
      var slept = 0;
      for (var i = 0; i < enemies.length; i++) {
        if (enemies[i].state === 'happy' && enemies[i].pose === 'sleep') slept++;
      }
      return {
        mode: G.mode,
        stage: END.stage,
        t: Math.round(END.t * 1000) / 1000,
        total: Math.round(END.total * 1000) / 1000,
        timer: $('timer') ? $('timer').textContent : '',
        hudHidden: $('hud') ? !!$('hud').hidden : null,
        enemies: enemies.length,
        sleeping: slept,
        hearts: END.hearts.length,
        settled: !!G.settled,
        settle: G.settleInfo,
        coins: meta.coins,
        fullness: { cat: meta.fullness.cat, dog: meta.fullness.dog },
        e1Hidden: $('ending1') ? !!$('ending1').hidden : null,
        e2Hidden: $('ending2') ? !!$('ending2').hidden : null,
        e3Hidden: $('ending3') ? !!$('ending3').hidden : null,
        stamp: $('endingStamp') ? $('endingStamp').textContent.trim() : '',
        end2: {
          time: $('end2Time') ? $('end2Time').textContent : '',
          fed: $('end2Fed') ? $('end2Fed').textContent : '',
          boss: $('end2Boss') ? $('end2Boss').textContent : '',
          earn: $('end2Earn') ? $('end2Earn').textContent : '',
          have: $('end2Have') ? $('end2Have').textContent : '',
          detail: $('end2Detail') ? $('end2Detail').textContent : '',
          full: $('end2Full') ? $('end2Full').textContent : ''
        },
        end3Line: $('end3Line') ? $('end3Line').textContent : '',
        best: { time: loadNum(KEY.bestTime, 0), fed: loadNum(KEY.bestFed, 0), score: loadNum(KEY.bestScore, 0) },
        runLimitSec: RUN_LIMIT_SEC,
        clearBonus: CLEAR_BONUS_COINS
      };
    },
    setEndingTime: function (t) {
      if (G.mode !== 'ending') return false;
      END.t = Math.max(0, Number(t) || 0);
      renderEnding();
      return END.t;
    },
    nextDay: function () { return goEndingStage3(); },
    advanceEnding: advanceEnding,
    finishEnding: finishEnding
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
