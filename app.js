/* 이건 억까가 아닙니다 — 메인 스크립트
 * 100% 오프라인 정적 파일. 광고·로그인·외부 요청·데이터 수집 없음.
 * 저장하는 것: 최고 기록(연속/최단 반응)과 소리 설정만 localStorage에 보관합니다.
 */
(function () {
  'use strict';

  var D = window.NR_DATA;
  var EXCUSES = D.EXCUSES;
  var CHART_TITLES = D.CHART_TITLES;
  var RANKS = D.RANKS;

  function $(id) { return document.getElementById(id); }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c];
    });
  }
  function pad2(n) { return String(n).padStart(2, '0'); }

  var els = {
    bigBtn: $('bigBtn'), bigBtnLabel: $('bigBtnLabel'), bigBtnSub: $('bigBtnSub'),
    message: $('message'), stage: $('stage'), mosquito: $('mosquito'), toast: $('toast'),
    hudRound: $('hudRound'), hudStreak: $('hudStreak'), hudBest: $('hudBest'), hudBestMs: $('hudBestMs'),
    modeFair: $('modeFair'), modeHard: $('modeHard'), muteBtn: $('muteBtn'),
    popup: $('popup'), popupNow: $('popupNow'), popupLater: $('popupLater'),
    reportOverlay: $('reportOverlay'), reportSerial: $('reportSerial'), reportVerdict: $('reportVerdict'),
    reportIndex: $('reportIndex'), reportChart: $('reportChart'), reportChartCap: $('reportChartCap'),
    reportMs: $('reportMs'), reportCause: $('reportCause'), reportStreak: $('reportStreak'),
    reportBest: $('reportBest'), reportExcuse: $('reportExcuse'), reportNote: $('reportNote'),
    retryBtn: $('retryBtn'), reportShareBtn: $('reportShareBtn'),
    trophyOverlay: $('trophyOverlay'), certCanvas: $('certCanvas'), nicknameInput: $('nicknameInput'),
    downloadBtn: $('downloadBtn'), trophyShareBtn: $('trophyShareBtn'), againBtn: $('againBtn')
  };

  /* ───────────── 저장소 (최고 기록 + 소리 설정만) ───────────── */
  var STORE_KEY = 'not-rigged-best-v1';
  var SOUND_KEY = 'not-rigged-sound-v1';

  function loadBest() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (!raw) return { bestStreak: 0, bestMs: null };
      var o = JSON.parse(raw);
      return {
        bestStreak: Math.max(0, Number(o.bestStreak) || 0),
        bestMs: (typeof o.bestMs === 'number' && isFinite(o.bestMs)) ? Math.round(o.bestMs) : null
      };
    } catch (e) { return { bestStreak: 0, bestMs: null }; }
  }
  function saveBest(b) {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(b)); } catch (e) {}
  }

  /* ───────────── 웹오디오 신스 효과음 ───────────── */
  var soundOn = true;
  try { soundOn = localStorage.getItem(SOUND_KEY) !== 'off'; } catch (e) {}
  var actx = null;

  function getAC() {
    if (!soundOn) return null;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      if (!actx) actx = new AC();
      if (actx.state === 'suspended') { actx.resume().catch(function () {}); }
      return actx;
    } catch (e) { return null; }
  }

  function tone(freq, dur, type, vol, slideTo, delay) {
    var ac = getAC();
    if (!ac) return;
    try {
      var t0 = ac.currentTime + (delay || 0);
      var o = ac.createOscillator();
      var g = ac.createGain();
      o.type = type || 'square';
      o.frequency.setValueAtTime(freq, t0);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol || 0.06), t0 + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g);
      g.connect(ac.destination);
      o.start(t0);
      o.stop(t0 + dur + 0.02);
    } catch (e) {}
  }

  var SFX = {
    tick: function () { tone(880, 0.035, 'square', 0.04); },
    start: function () { tone(330, 0.06, 'triangle', 0.05); },
    ding: function () { tone(1318.5, 0.09, 'sine', 0.08); tone(1760, 0.16, 'sine', 0.08, null, 0.07); },
    buzzer: function () { tone(140, 0.3, 'sawtooth', 0.08, 70); tone(98, 0.34, 'square', 0.04, 60, 0.02); },
    popup: function () { tone(520, 0.07, 'triangle', 0.05); tone(392, 0.09, 'triangle', 0.05, null, 0.08); },
    fail: function () { tone(220, 0.15, 'square', 0.05, 110); },
    mosquito: function () {
      var ac = getAC();
      if (!ac) return;
      try {
        var t0 = ac.currentTime;
        var o = ac.createOscillator();
        var g = ac.createGain();
        var lfo = ac.createOscillator();
        var lg = ac.createGain();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(380, t0);
        o.frequency.linearRampToValueAtTime(520, t0 + 0.4);
        o.frequency.linearRampToValueAtTime(420, t0 + 0.9);
        o.frequency.linearRampToValueAtTime(560, t0 + 1.2);
        lfo.frequency.value = 27;
        lg.gain.value = 60;
        lfo.connect(lg);
        lg.connect(o.frequency);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(0.05, t0 + 0.15);
        g.gain.setValueAtTime(0.05, t0 + 0.9);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.22);
        o.connect(g);
        g.connect(ac.destination);
        o.start(t0);
        lfo.start(t0);
        o.stop(t0 + 1.3);
        lfo.stop(t0 + 1.3);
      } catch (e) {}
    },
    fanfare: function () {
      var notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
      notes.forEach(function (f, i) { tone(f, 0.16, 'triangle', 0.09, null, i * 0.11); });
      [523.25, 659.25, 783.99, 1046.5].forEach(function (f) { tone(f, 0.7, 'sine', 0.05, null, 0.62); });
    }
  };

  /* ───────────── 상태 ───────────── */
  var TROLLS = ['runaway', 'fake_lime', 'popup', 'shrink', 'shake', 'countdown'];
  var WAIT_TROLLS = ['fake_lime', 'popup', 'countdown'];
  var GO_TROLLS = ['runaway', 'shrink', 'shake'];
  var LIMIT = { normal: 1600, fair: 1600, hard: 1000 };

  var state = {
    state: 'idle',        // idle | waiting | lime | go | pause | report | trophy
    mode: 'normal',       // normal | fair | hard
    round: 1,
    streak: 0,
    history: [],
    plan: null,
    roundStartAt: 0,
    greenAt: 0,
    limeAt: 0,
    popupShownAt: 0,
    currentCount: '',
    lastReaction: null,
    lastReason: null,
    lastReport: null,
    lastCertificate: null,
    lastCopied: null,
    lastDownloadName: null,
    forced: null,
    nickname: '',
    best: loadBest()
  };

  var timers = [];
  function later(fn, ms) {
    var id = setTimeout(function () {
      timers = timers.filter(function (t) { return t !== id; });
      fn();
    }, ms);
    timers.push(id);
    return id;
  }
  function clearTimers() {
    timers.forEach(function (t) { clearTimeout(t); });
    timers = [];
  }

  /* ───────────── UI 헬퍼 ───────────── */
  var toastTimer = null;
  function toast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { els.toast.classList.remove('show'); }, 1900);
  }
  function setMessage(text, kind) {
    els.message.textContent = text;
    els.message.dataset.kind = kind || 'idle';
  }
  function setBigBtn(kind, label, sub) {
    els.bigBtn.dataset.kind = kind;
    els.bigBtnLabel.textContent = label;
    els.bigBtnSub.textContent = sub;
  }
  function updateHud() {
    els.hudRound.textContent = String(state.round);
    els.hudStreak.textContent = String(state.streak);
    els.hudBest.textContent = state.best.bestStreak > 0 ? (state.best.bestStreak + '연속') : '0';
    els.hudBestMs.textContent = state.best.bestMs !== null ? (state.best.bestMs + 'ms') : '—';
  }
  function updateModeButtons() {
    els.modeFair.setAttribute('aria-pressed', String(state.mode === 'fair'));
    els.modeHard.setAttribute('aria-pressed', String(state.mode === 'hard'));
  }
  function updateSoundBtn() {
    els.muteBtn.textContent = soundOn ? '🔊' : '🔇';
    els.muteBtn.setAttribute('aria-pressed', String(!soundOn));
    els.muteBtn.title = soundOn ? '소리 끄기' : '소리 켜기';
  }
  function clearMods() {
    els.stage.classList.remove('shaking');
    els.mosquito.classList.remove('fly');
    els.bigBtn.style.transform = '';
  }
  function hidePopup() { els.popup.hidden = true; }
  function setBodyState(s) { document.body.dataset.state = s; }

  /* ───────────── 라운드 계획 ───────────── */
  function buildPlan(mode, round, forced) {
    var limit = LIMIT[mode] || 1600;
    var p;
    if (forced) {
      if (forced === 'fair') p = { events: [], waitMs: 700, fair: true };
      else if (forced === 'combo') p = { events: [pick(WAIT_TROLLS), pick(GO_TROLLS)], waitMs: 900, fair: false };
      else p = { events: [forced], waitMs: forced === 'countdown' ? 1550 : 850, fair: false };
      p.limit = limit; p.forced = true;
      return p;
    }
    if (round === 1) {
      return { events: [], waitMs: Math.round(rnd(520, 820)), limit: limit, fair: true };
    }
    if (mode === 'fair') {
      return { events: [], waitMs: Math.round(rnd(900, 1800)), limit: limit, fair: true };
    }
    // 기본: 30~40%는 정정당당한 라운드, 나머지는 억까
    var trollProb = mode === 'hard' ? 0.9 : 0.65;
    if (Math.random() >= trollProb) {
      return { events: [], waitMs: Math.round(rnd(900, 1800)), limit: limit, fair: true };
    }
    var events;
    if (mode === 'hard' && Math.random() < 0.45) {
      events = [pick(WAIT_TROLLS), pick(GO_TROLLS)];
    } else {
      events = [pick(TROLLS)];
    }
    if (events.indexOf('countdown') >= 0) {
      return { events: events, waitMs: 1550, limit: limit, fair: false };
    }
    return {
      events: events,
      waitMs: Math.round(mode === 'hard' ? rnd(650, 1200) : rnd(850, 1500)),
      limit: limit,
      fair: false
    };
  }

  /* ───────────── 라운드 진행 ───────────── */
  function clearReportVars() {
    state.lastReport = null;
    state.lastReason = null;
    state.lastReaction = null;
  }

  function startRound() {
    clearTimers();
    clearMods();
    hidePopup();
    els.reportOverlay.hidden = true;
    els.trophyOverlay.hidden = true;

    var plan = buildPlan(state.mode, state.round, state.forced);
    state.forced = null;
    state.plan = plan;
    state.state = 'waiting';
    state.roundStartAt = performance.now();
    state.greenAt = 0;
    state.limeAt = 0;
    state.currentCount = '';
    setBodyState('waiting');

    setBigBtn('waiting', '기다려…', '초록불 오면 클릭!');
    setMessage('기다려…', 'wait');
    updateHud();
    SFX.start();

    var ev = plan.events;
    var hasCountdown = ev.indexOf('countdown') >= 0;
    var hasLime = ev.indexOf('fake_lime') >= 0;
    var hasPopup = ev.indexOf('popup') >= 0;
    var greenDelay;

    if (hasCountdown) {
      greenDelay = 1550;
      state.currentCount = '3';
      setMessage('3', 'count');
      later(function () {
        if (state.state !== 'waiting') return;
        state.currentCount = '2';
        setMessage('2', 'count');
        SFX.tick();
      }, 450);
      later(function () {
        if (state.state !== 'waiting') return;
        state.currentCount = '2.5';
        setMessage('2.5', 'count');
        SFX.tick();
      }, 900);
      later(function () {
        if (state.state !== 'waiting') return;
        setMessage('2.5…', 'count');
      }, 1200);
    } else {
      greenDelay = plan.waitMs;
    }

    if (hasPopup) {
      later(function () {
        if (state.state === 'waiting') showPopup();
      }, hasCountdown ? 420 : 140);
    }

    if (hasLime) {
      later(function () {
        if (state.state === 'waiting') enterLime();
      }, Math.max(80, greenDelay - 430));
    }

    later(goGreen, greenDelay);
  }

  function enterLime() {
    state.state = 'lime';
    state.limeAt = performance.now();
    setBodyState('lime');
    setBigBtn('lime', '초록불?', '색상 #C6FF00 · 라임');
    setMessage('어? 초록불?', 'lime');
    SFX.popup();
  }

  function showPopup() {
    state.popupShownAt = performance.now();
    els.popup.hidden = false;
    SFX.popup();
    later(function () { hidePopup(); }, 350);
  }

  function applyGoTransform(ev) {
    var btn = els.bigBtn;
    var tx = 0, ty = 0, sc = 1;
    if (ev.indexOf('runaway') >= 0) {
      var stage = els.stage.getBoundingClientRect();
      var r = btn.getBoundingClientRect();
      var dist = rnd(40, 160);
      var ang = rnd(0, Math.PI * 2);
      tx = Math.cos(ang) * dist;
      ty = Math.sin(ang) * dist * 0.8;
      var margin = 10;
      var minTx = stage.left + margin - r.left;
      var maxTx = stage.right - margin - r.right;
      var minTy = stage.top + margin - r.top;
      var maxTy = stage.bottom - margin - r.bottom;
      tx = clamp(tx, minTx, maxTx);
      ty = clamp(ty, minTy, maxTy);
      if (Math.abs(tx) < 40 && Math.abs(ty) < 40) {
        if (maxTx - minTx >= 70) tx = clamp(maxTx >= 45 ? 70 : minTx, minTx, maxTx);
        else if (maxTy - minTy >= 70) ty = clamp(maxTy >= 45 ? 60 : minTy, minTy, maxTy);
      }
    }
    if (ev.indexOf('shrink') >= 0) sc = 0.6;
    btn.style.transform = 'translate(' + tx.toFixed(1) + 'px,' + ty.toFixed(1) + 'px) scale(' + sc + ')';
    state.plan.tx = Math.round(tx);
    state.plan.ty = Math.round(ty);
    state.plan.scale = sc;
  }

  function startShake() {
    els.stage.classList.remove('shaking');
    void els.stage.offsetWidth;
    els.stage.classList.add('shaking');
    els.mosquito.classList.remove('fly');
    void els.mosquito.offsetWidth;
    els.mosquito.classList.add('fly');
    SFX.mosquito();
    later(function () { els.stage.classList.remove('shaking'); }, 520);
    later(function () { els.mosquito.classList.remove('fly'); }, 1400);
  }

  function goGreen() {
    if (state.state !== 'waiting' && state.state !== 'lime') return;
    hidePopup();
    state.state = 'go';
    state.greenAt = performance.now();
    setBodyState('go');
    setBigBtn('go', '지금!', '진짜 초록불 #22C55E');
    setMessage('지금!!', 'go');
    SFX.ding();

    var ev = state.plan.events;
    if (ev.indexOf('shrink') >= 0 || ev.indexOf('runaway') >= 0) applyGoTransform(ev);
    if (ev.indexOf('shake') >= 0) startShake();

    var limit = state.plan.limit;
    later(function () {
      if (state.state === 'go') failRound('slow', limit);
    }, limit + 20);
  }

  /* ───────────── 입력 판정 ───────────── */
  function onPress() {
    if (state.state === 'idle') {
      state.round = 1;
      state.streak = 0;
      state.history = [];
      clearReportVars();
      startRound();
      return;
    }
    if (state.state === 'waiting') { failRound('early', null); return; }
    if (state.state === 'lime') { failRound('lime', null); return; }
    if (state.state === 'go') {
      var rt = Math.round(performance.now() - state.greenAt);
      if (rt > state.plan.limit) { failRound('slow', rt); return; }
      winRound(rt);
      return;
    }
    // pause / report / trophy 에서는 무시
  }

  function winRound(rt) {
    clearTimers();
    hidePopup();
    clearMods();
    state.streak += 1;
    state.history.push(rt);
    state.lastReaction = rt;
    if (state.best.bestMs === null || rt < state.best.bestMs) state.best.bestMs = rt;
    if (state.streak > state.best.bestStreak) state.best.bestStreak = state.streak;
    saveBest(state.best);
    updateHud();

    if (state.streak >= 3) {
      state.state = 'trophy';
      setBodyState('trophy');
      setBigBtn('go', '면제!', '3연속 초록불 명중');
      setMessage('🎉 공식 억까 면제권 발급!', 'trophy');
      showTrophy();
      return;
    }

    state.state = 'pause';
    setBodyState('pause');
    var msg = pick(['통과!', '정정당당!', '억까 돌파!', '이건 억까가 아니었습니다!']);
    setMessage(msg + ' ' + rt + 'ms', 'win');
    setBigBtn('pause', rt + 'ms', state.streak + '연속 성공');
    SFX.tick();
    later(function () {
      if (state.state === 'pause') {
        state.round += 1;
        startRound();
      }
    }, 620);
  }

  var REASON_VERDICT = {
    early: '판정: 피시험자 무죄 — 초록불보다 손가락이 너무 성실했습니다',
    lime: '판정: 피시험자 무죄 — 그 색은 초록불이 아니라 라임이었습니다',
    popup: '판정: 피시험자 무죄 — 시키는 대로 했을 뿐입니다',
    slow: '판정: 피시험자 무죄 — 우주와 버튼이 먼저 움직였습니다'
  };

  function failRound(reason, rt) {
    if (state.state !== 'waiting' && state.state !== 'lime' && state.state !== 'go') return;
    var now = performance.now();
    if (typeof rt !== 'number') {
      if (reason === 'lime') rt = Math.max(0, Math.round(now - (state.limeAt || now)));
      else if (reason === 'popup') rt = Math.max(0, Math.round(now - (state.popupShownAt || now)));
      else rt = Math.max(0, Math.round(now - state.roundStartAt));
    }
    var plan = state.plan || { events: [], limit: LIMIT[state.mode] };
    var limit = plan.limit || LIMIT[state.mode];
    var countAtFail = state.currentCount;

    clearTimers();
    hidePopup();
    clearMods();
    state.streak = 0;
    state.lastReason = reason;
    state.lastReaction = rt;
    state.state = 'report';
    setBodyState('report');
    setBigBtn('idle', '다음 기회에', '아래 판정서를 확인하세요');
    setMessage('억까 판정 중…', 'wait');
    updateHud();
    SFX.buzzer();

    renderReport(reason, rt, limit, plan, countAtFail);
    els.reportOverlay.hidden = false;
    els.reportOverlay.scrollTop = 0;
  }

  /* ───────────── 판정서 ───────────── */
  var lastExcuseIdx = -1;

  function msTextFor(reason, rt, limit) {
    if (reason === 'early') return rt + 'ms (조기 클릭)';
    if (reason === 'lime') return rt + 'ms (라임색 반응)';
    if (reason === 'popup') return rt + 'ms (업데이트 동의)';
    if (reason === 'slow') return rt + 'ms (제한 ' + limit + 'ms 초과)';
    return rt + 'ms';
  }

  function noteFor(reason, limit, plan, countAtFail) {
    if (reason === 'early') {
      if (plan.events && plan.events.indexOf('countdown') >= 0) {
        return '카운트다운 "' + (countAtFail || '3') + '"에서 클릭하셨습니다. 2.5는 3과 2 사이의 숫자가 맞습니다. 지나치게 성실한 손가락은 죄가 아닙니다.';
      }
      return '초록불이 켜지기 전에 클릭했습니다. 너무 빠른 손가락은 죄가 되지 않습니다.';
    }
    if (reason === 'lime') return '그 색은 초록불(#22C55E)이 아니라 라임색(#C6FF00)이었습니다. 색채학의 영역입니다.';
    if (reason === 'popup') return '"지금 업데이트"를 누르셨습니다. 시키는 대로 한 성실함은 죄가 아닙니다.';
    return '제한 시간 ' + limit + 'ms 안에 클릭이 도착하지 않았습니다. 버튼 잘못입니다.';
  }

  function calcIndex(reason) {
    var v = 78 + Math.random() * 21.9;
    if (reason === 'slow') v = Math.min(99.9, v + 1.5);
    if (reason === 'early') v = Math.min(99.9, v + 0.8);
    return clamp(v, 0, 99.9).toFixed(1);
  }

  function makeChart(title, measured, reason) {
    var W = 460, H = 250;
    var padL = 48, padR = 14, padT = 44, padB = 32;
    var pw = W - padL - padR, ph = H - padT - padB;
    var seed = ((Date.now() % 100000) ^ Math.floor(Math.random() * 1e9)) >>> 0;
    function r() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }

    var style = r() < 0.34 ? 'bars' : 'line';
    var n = 14;
    var mMax = Math.max(300, Math.ceil(measured / 100) * 100 + 100);
    var mNorm = clamp(measured / mMax, 0.06, 0.94);
    var hiIdx = Math.floor(r() * n);
    if (hiIdx === 0) hiIdx = 1;
    if (hiIdx === n - 1) hiIdx = n - 2;

    var vals = [];
    for (var i = 0; i < n; i++) {
      var v = 0.24 + r() * 0.34 + Math.sin(i * 0.85 + r() * 2) * 0.12;
      vals.push(clamp(v, 0.06, 0.9));
    }
    vals[hiIdx] = mNorm;

    function X(i) { return padL + (pw * i) / (n - 1); }
    function Y(v) { return padT + ph * (1 - v); }

    var s = [];
    s.push('<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(title) + '" preserveAspectRatio="xMidYMid meet">');
    s.push('<defs><linearGradient id="nrArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4de3ff" stop-opacity="0.32"/><stop offset="1" stop-color="#4de3ff" stop-opacity="0"/></linearGradient></defs>');
    s.push('<rect x="0" y="0" width="' + W + '" height="' + H + '" rx="10" fill="#0a1026"/>');
    s.push('<text x="' + padL + '" y="23" font-size="14" font-weight="800" fill="#dbe6ff" font-family="inherit">' + esc(title) + '</text>');
    s.push('<text x="' + (W - padR) + '" y="23" font-size="9" fill="#6f80a8" text-anchor="end" font-family="inherit">억까과학연구원 · 실시간 계측</text>');
    s.push('<rect x="' + padL + '" y="' + padT + '" width="' + pw + '" height="' + ph + '" fill="rgba(255,255,255,0.025)" stroke="#1e2a4e" stroke-width="1"/>');

    // 그리드 + y축 (ms)
    for (var g = 0; g <= 4; g++) {
      var gy = padT + (ph * g) / 4;
      s.push('<line x1="' + padL + '" y1="' + gy + '" x2="' + (padL + pw) + '" y2="' + gy + '" stroke="#1a2545" stroke-width="1"/>');
      s.push('<text x="' + (padL - 6) + '" y="' + (gy + 3) + '" font-size="9" fill="#7d8fb5" text-anchor="end" font-family="inherit">' + (mMax - (mMax * g) / 4) + '</text>');
    }
    s.push('<text x="' + (padL - 34) + '" y="' + (padT - 6) + '" font-size="9" fill="#7d8fb5" font-family="inherit">ms</text>');

    // x축
    var xTicks = [0, 4, 8, 13];
    xTicks.forEach(function (xi) {
      var xx = X(xi);
      s.push('<line x1="' + xx + '" y1="' + (padT + ph) + '" x2="' + xx + '" y2="' + (padT + ph + 4) + '" stroke="#3a4a78" stroke-width="1"/>');
      s.push('<text x="' + xx + '" y="' + (padT + ph + 16) + '" font-size="9" fill="#7d8fb5" text-anchor="middle" font-family="inherit">' + (xi === 13 ? '13s' : xi + 's') + '</text>');
    });

    // 억까 임계선
    var thY = Y(0.8);
    s.push('<line x1="' + padL + '" y1="' + thY + '" x2="' + (padL + pw) + '" y2="' + thY + '" stroke="#ff3b5c" stroke-width="1.4" stroke-dasharray="5 4"/>');
    s.push('<text x="' + (padL + pw - 3) + '" y="' + (thY - 4) + '" font-size="9" fill="#ff8fa0" text-anchor="end" font-family="inherit">억까 임계선</text>');

    if (style === 'bars') {
      var bw = (pw / n) * 0.62;
      for (var b = 0; b < n; b++) {
        var bx = padL + (pw * (b + 0.5)) / n - bw / 2;
        var bh = vals[b] * ph;
        s.push('<rect x="' + bx.toFixed(1) + '" y="' + (padT + ph - bh).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + bh.toFixed(1) + '" rx="2" fill="' + (b === hiIdx ? '#ffd166' : '#2c7be5') + '" opacity="' + (b === hiIdx ? '0.95' : '0.72') + '"/>');
      }
    } else {
      var dLine = '', dArea = '';
      for (var k = 0; k < n; k++) {
        dLine += (k === 0 ? 'M' : 'L') + X(k).toFixed(1) + ' ' + Y(vals[k]).toFixed(1) + ' ';
      }
      dArea = dLine + 'L' + X(n - 1).toFixed(1) + ' ' + (padT + ph) + ' L' + padL + ' ' + (padT + ph) + ' Z';
      s.push('<path d="' + dArea + '" fill="url(#nrArea)"/>');
      s.push('<path d="' + dLine + '" fill="none" stroke="#4de3ff" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>');
      for (var q = 0; q < n; q++) {
        s.push('<circle cx="' + X(q).toFixed(1) + '" cy="' + Y(vals[q]).toFixed(1) + '" r="2.4" fill="#9be9ff"/>');
      }
    }

    // 실측 지점
    var mx = style === 'bars' ? padL + (pw * (hiIdx + 0.5)) / n : X(hiIdx);
    var my = Y(mNorm);
    s.push('<line x1="' + mx.toFixed(1) + '" y1="' + my.toFixed(1) + '" x2="' + mx.toFixed(1) + '" y2="' + (padT + ph) + '" stroke="#ffd166" stroke-width="1.2" stroke-dasharray="3 3"/>');
    s.push('<line x1="' + padL + '" y1="' + my.toFixed(1) + '" x2="' + mx.toFixed(1) + '" y2="' + my.toFixed(1) + '" stroke="#ffd166" stroke-width="1.2" stroke-dasharray="3 3"/>');
    s.push('<circle cx="' + mx.toFixed(1) + '" cy="' + my.toFixed(1) + '" r="5.2" fill="#ffd166" stroke="#0a1026" stroke-width="2"/>');

    var label = '실측 ' + measured + 'ms';
    var lbW = 88, lbH = 20;
    var lbX = mx + 8;
    if (lbX + lbW > padL + pw - 2) lbX = mx - 8 - lbW;
    var lbY = clamp(my - 26, padT + 2, padT + ph - lbH - 2);
    s.push('<rect x="' + lbX.toFixed(1) + '" y="' + lbY.toFixed(1) + '" width="' + lbW + '" height="' + lbH + '" rx="5" fill="#1c2547" stroke="#ffd166" stroke-width="1"/>');
    s.push('<text x="' + (lbX + lbW / 2).toFixed(1) + '" y="' + (lbY + 14).toFixed(1) + '" font-size="10.5" font-weight="800" fill="#ffd166" text-anchor="middle" font-family="inherit">' + label + '</text>');

    // 범례
    s.push('<circle cx="' + (padL + 5) + '" cy="' + (H - 8) + '" r="3.4" fill="#4de3ff"/>');
    s.push('<text x="' + (padL + 13) + '" y="' + (H - 5) + '" font-size="9" fill="#8fa0c4" font-family="inherit">손가락 반응(ms)</text>');
    s.push('<line x1="' + (padL + 112) + '" y1="' + (H - 8) + '" x2="' + (padL + 132) + '" y2="' + (H - 8) + '" stroke="#ff3b5c" stroke-width="1.6" stroke-dasharray="4 3"/>');
    s.push('<text x="' + (padL + 138) + '" y="' + (H - 5) + '" font-size="9" fill="#8fa0c4" font-family="inherit">억까 임계선</text>');
    s.push('<text x="' + (W - padR) + '" y="' + (H - 5) + '" font-size="9" fill="#6f80a8" text-anchor="end" font-family="inherit">n=1 · p&lt;0.0001</text>');

    s.push('</svg>');
    return { svg: s.join(''), style: style };
  }

  function renderReport(reason, rt, limit, plan, countAtFail) {
    var idx = Math.floor(Math.random() * EXCUSES.length);
    if (idx === lastExcuseIdx) idx = (idx + 1) % EXCUSES.length;
    lastExcuseIdx = idx;
    var ex = EXCUSES[idx];

    var now = new Date();
    var serial = pad2(now.getMonth() + 1) + pad2(now.getDate()) + '-' + String(1000 + Math.floor(Math.random() * 9000));
    var serialFull = now.getFullYear() + '-' + serial;

    var chartTitle = pick(CHART_TITLES);
    var chart = makeChart(chartTitle, Math.max(0, rt), reason);
    els.reportChart.innerHTML = chart.svg;
    els.reportChartCap.textContent = '그림 1. ' + chartTitle + ' — 억까과학연구원, 2026 (피험자 n=1)';

    var indexPct = calcIndex(reason);
    var msText = msTextFor(reason, rt, limit);
    var verdict = REASON_VERDICT[reason] || REASON_VERDICT.slow;
    var note = noteFor(reason, limit, plan, countAtFail);

    els.reportSerial.textContent = 'NOT YOUR FAULT REPORT · No. ' + serialFull;
    els.reportVerdict.textContent = verdict;
    els.reportIndex.textContent = indexPct + '%';
    els.reportMs.textContent = msText;
    els.reportCause.textContent = ex.c;
    els.reportStreak.textContent = String(state.streak);
    els.reportBest.textContent = state.best.bestStreak + '연속 · ' + (state.best.bestMs !== null ? state.best.bestMs + 'ms' : '—');
    els.reportExcuse.textContent = ex.t;
    els.reportNote.textContent = note;

    state.lastReport = {
      reason: reason,
      rt: rt,
      msText: msText,
      excuse: ex.t,
      excuseCause: ex.c,
      chartTitle: chartTitle,
      chartStyle: chart.style,
      indexPct: indexPct,
      serial: serialFull,
      verdict: verdict,
      note: note
    };
  }

  /* ───────────── 면제권 (트로피 + 캔버스 증서) ───────────── */
  var CERT_FONT = '"Noto Sans CJK KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif';
  var DEFAULT_NICK = '무명 장인';

  function getNickname() {
    var v = (els.nicknameInput.value || '').trim();
    if (!v) v = DEFAULT_NICK;
    return v.slice(0, 16);
  }

  function pickRank(avg) {
    for (var i = 0; i < RANKS.length; i++) {
      if (avg <= RANKS[i].max) return RANKS[i];
    }
    return RANKS[RANKS.length - 1];
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function showTrophy() {
    var avg = Math.round(state.history.reduce(function (a, b) { return a + b; }, 0) / state.history.length);
    var rank = pickRank(avg);
    var now = new Date();
    var dateStr = now.getFullYear() + '.' + pad2(now.getMonth() + 1) + '.' + pad2(now.getDate()) +
      ' ' + pad2(now.getHours()) + ':' + pad2(now.getMinutes()) + ':' + pad2(now.getSeconds());
    var serial = '제 ' + now.getFullYear() + '-' + pad2(now.getMonth() + 1) + pad2(now.getDate()) + '-' +
      String(1000 + Math.floor(Math.random() * 9000)) + ' 호';
    var modeLabel = state.mode === 'fair' ? '정정당당 모드' : (state.mode === 'hard' ? '하드코어 억까 모드 돌파' : '기본 억까 모드 돌파');

    els.nicknameInput.value = '';
    state.lastCertificate = {
      nickname: DEFAULT_NICK,
      rank: rank.name,
      rankDesc: rank.desc,
      avgMs: avg,
      mode: state.mode,
      modeLabel: modeLabel,
      dateStr: dateStr,
      serial: serial,
      streak: state.streak
    };
    drawCertificate();
    els.trophyOverlay.hidden = false;
    els.trophyOverlay.scrollTop = 0;
    SFX.fanfare();
  }

  function drawCertificate() {
    var cert = state.lastCertificate;
    if (!cert) return;
    var c = els.certCanvas;
    var ctx = c.getContext('2d');
    var W = c.width, H = c.height;

    var g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#0b1230');
    g.addColorStop(0.5, '#161d42');
    g.addColorStop(1, '#0a0f26');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // 은은한 빛줄기
    ctx.save();
    var rg = ctx.createRadialGradient(W / 2, 0, 30, W / 2, 0, 520);
    rg.addColorStop(0, 'rgba(255,209,102,0.22)');
    rg.addColorStop(1, 'rgba(255,209,102,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();

    // 워터마크
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.rotate(-0.3);
    ctx.font = '900 110px ' + CERT_FONT;
    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('NOT YOUR FAULT', 0, 0);
    ctx.restore();
    ctx.textBaseline = 'alphabetic';

    // 테두리
    ctx.strokeStyle = '#f5c542';
    ctx.lineWidth = 6;
    roundRectPath(ctx, 22, 22, W - 44, H - 44, 22);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(245,197,66,0.45)';
    ctx.lineWidth = 2;
    roundRectPath(ctx, 36, 36, W - 72, H - 72, 14);
    ctx.stroke();

    // 모서리 별
    [[60, 60], [W - 60, 60], [60, H - 60], [W - 60, H - 60]].forEach(function (p) {
      ctx.fillStyle = 'rgba(255,209,102,0.85)';
      ctx.font = '18px ' + CERT_FONT;
      ctx.textAlign = 'center';
      ctx.fillText('✦', p[0], p[1] + 6);
    });

    ctx.textAlign = 'center';
    ctx.fillStyle = '#7fe0ff';
    ctx.font = '800 21px ' + CERT_FONT;
    ctx.fillText('NOT YOUR FAULT · OFFICIAL EXEMPTION PASS', W / 2, 96);

    ctx.save();
    ctx.fillStyle = '#ffd166';
    ctx.font = '900 76px ' + CERT_FONT;
    ctx.shadowColor = 'rgba(255,209,102,0.55)';
    ctx.shadowBlur = 26;
    ctx.fillText('공식 억까 면제권', W / 2, 190);
    ctx.restore();

    ctx.strokeStyle = 'rgba(255,209,102,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(170, 220);
    ctx.lineTo(W - 170, 220);
    ctx.stroke();

    ctx.fillStyle = '#c9d4f2';
    ctx.font = '600 19px ' + CERT_FONT;
    ctx.fillText('아래 인물은 초록불 3연속 명중을 달성하여,', W / 2, 264);
    ctx.fillText('우주·기기·목성·이웃집 전자레인지·소주병의 모든 억까로부터 면제됨을 증명합니다.', W / 2, 294);

    // 닉네임 (길면 자동 축소)
    var nick = cert.nickname || DEFAULT_NICK;
    var nFont = 66;
    ctx.font = '900 ' + nFont + 'px ' + CERT_FONT;
    var nw = ctx.measureText(nick).width;
    if (nw > 660) {
      nFont = Math.max(30, Math.floor(nFont * 660 / nw));
      ctx.font = '900 ' + nFont + 'px ' + CERT_FONT;
      nw = ctx.measureText(nick).width;
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillText(nick, W / 2, 390);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    var ulW = Math.max(280, Math.min(W - 240, ctx.measureText(nick).width + 140));
    ctx.beginPath();
    ctx.moveTo(W / 2 - ulW / 2, 414);
    ctx.lineTo(W / 2 + ulW / 2, 414);
    ctx.stroke();

    // 등급 pill
    ctx.fillStyle = 'rgba(77,227,255,0.14)';
    roundRectPath(ctx, W / 2 - 300, 438, 600, 46, 23);
    ctx.fill();
    ctx.strokeStyle = 'rgba(77,227,255,0.6)';
    ctx.lineWidth = 2;
    roundRectPath(ctx, W / 2 - 300, 438, 600, 46, 23);
    ctx.stroke();
    ctx.fillStyle = '#7fe0ff';
    ctx.font = '800 20px ' + CERT_FONT;
    ctx.fillText('등급: ' + cert.rank + '  ·  평균 반응 ' + cert.avgMs + 'ms', W / 2, 468);

    ctx.fillStyle = '#9fb0d8';
    ctx.font = '700 19px ' + CERT_FONT;
    ctx.fillText(cert.modeLabel + ' · ' + cert.streak + '연속 성공', W / 2, 522);

    // 발급일 / 일련번호
    ctx.textAlign = 'left';
    ctx.fillStyle = '#c9d4f2';
    ctx.font = '700 18px ' + CERT_FONT;
    ctx.fillText('발급일: ' + cert.dateStr + ' KST', 76, 568);
    ctx.fillText('일련번호: ' + cert.serial, 76, 598);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#8fa0c4';
    ctx.font = '600 15px ' + CERT_FONT;
    ctx.fillText('발급: 억까과학연구원 · 팬메이드 오리지널 패러디', W - 76, 598);
    ctx.fillStyle = '#6f80a8';
    ctx.font = '600 13px ' + CERT_FONT;
    ctx.fillText('광고 없음 · 데이터 수집 없음 · 특정 인물과 공식 제휴 없음', W - 76, 574);

    // 직인
    ctx.save();
    ctx.translate(W - 112, 488);
    ctx.rotate(-0.14);
    ctx.strokeStyle = '#ff5c7a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, 48, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,92,122,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 38, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ff8fa0';
    ctx.textAlign = 'center';
    ctx.font = '900 20px ' + CERT_FONT;
    ctx.fillText('억까', 0, -3);
    ctx.fillText('면제', 0, 21);
    ctx.restore();
  }

  /* ───────────── 공유 문구 ───────────── */
  function fallbackCopy(txt) {
    try {
      var ta = document.createElement('textarea');
      ta.value = txt;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      ta.style.top = '0';
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) { return false; }
  }

  function copyText(txt) {
    state.lastCopied = txt;
    return new Promise(function (resolve) {
      var done = false;
      function finish(v) { if (!done) { done = true; resolve(v); } }
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(txt).then(function () { finish(true); }, function () { finish(fallbackCopy(txt)); });
        } else {
          finish(fallbackCopy(txt));
        }
      } catch (e) { finish(fallbackCopy(txt)); }
    });
  }

  function reportShareText() {
    var r = state.lastReport;
    if (!r) return '';
    return '[이건 억까가 아닙니다] 과학적 억까 판정서 No.' + r.serial + ' — "' + r.excuse + '" · 실측 ' + r.msText +
      ' · 억까 지수 ' + r.indexPct + '% · 판정: 피시험자 무죄. 0.1초 반응속도 테스트인 척하는 억까 게임.';
  }

  function trophyShareText() {
    var cert = state.lastCertificate;
    if (!cert) return '';
    return '[이건 억까가 아닙니다] 3연속 초록불 명중! 🎉 공식 억까 면제권 발급 — 닉네임 ' + cert.nickname +
      ' · 등급 ' + cert.rank + ' · 평균 반응 ' + cert.avgMs + 'ms · ' + cert.modeLabel + '. 너도 해봐, 이건 억까가 아니다.';
  }

  /* ───────────── 리셋 / 리트라이 ───────────── */
  function retry() {
    clearTimers();
    hidePopup();
    clearMods();
    els.reportOverlay.hidden = true;
    els.trophyOverlay.hidden = true;
    state.round = 1;
    state.streak = 0;
    state.history = [];
    state.forced = null;
    state.lastCertificate = null;
    clearReportVars();
    startRound();
  }

  function toIdle() {
    clearTimers();
    hidePopup();
    clearMods();
    els.reportOverlay.hidden = true;
    els.trophyOverlay.hidden = true;
    state.state = 'idle';
    state.round = 1;
    state.streak = 0;
    state.history = [];
    state.plan = null;
    state.forced = null;
    state.lastCertificate = null;
    state.currentCount = '';
    clearReportVars();
    setBodyState('idle');
    setBigBtn('idle', '클릭해서 시작', '튜토리얼 없음 · 0.1초 즉시 시작');
    setMessage('초록불이 켜지면 최대한 빨리 클릭!', 'idle');
    updateHud();
  }

  /* ───────────── 이벤트 바인딩 ───────────── */
  els.bigBtn.addEventListener('pointerdown', function (e) {
    if (typeof e.button === 'number' && e.button !== 0) return;
    e.preventDefault();
    onPress();
  });

  window.addEventListener('keydown', function (e) {
    if (e.code !== 'Space' && e.code !== 'Enter') return;
    var t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
    if (t && t.closest && t.closest('button') && t.id !== 'bigBtn') return;
    e.preventDefault();
    onPress();
  });

  els.popupNow.addEventListener('click', function (e) {
    e.stopPropagation();
    if (state.state === 'waiting' || state.state === 'lime') {
      var rt = Math.max(0, Math.round(performance.now() - (state.popupShownAt || performance.now())));
      failRound('popup', rt);
    }
  });
  els.popupLater.addEventListener('click', function (e) {
    e.stopPropagation();
    hidePopup();
    SFX.tick();
    toast('현명한 선택입니다.');
  });

  els.modeFair.addEventListener('click', function () {
    if (state.state !== 'idle') { toast('라운드 중에는 모드 변경 불가!'); return; }
    state.mode = state.mode === 'fair' ? 'normal' : 'fair';
    updateModeButtons();
    SFX.tick();
    toast(state.mode === 'fair' ? '정정당당 모드: 억까가 전부 사라집니다.' : '기본 억까 모드로 돌아왔습니다.');
  });
  els.modeHard.addEventListener('click', function () {
    if (state.state !== 'idle') { toast('라운드 중에는 모드 변경 불가!'); return; }
    state.mode = state.mode === 'hard' ? 'normal' : 'hard';
    updateModeButtons();
    SFX.tick();
    toast(state.mode === 'hard' ? '하드코어 억까 모드: 억까 90% + 2중 억까 + 제한 1.0초' : '기본 억까 모드로 돌아왔습니다.');
  });
  els.muteBtn.addEventListener('click', function () {
    soundOn = !soundOn;
    try { localStorage.setItem(SOUND_KEY, soundOn ? 'on' : 'off'); } catch (e) {}
    updateSoundBtn();
    if (soundOn) SFX.tick();
  });

  els.retryBtn.addEventListener('click', function () { SFX.tick(); retry(); });
  els.againBtn.addEventListener('click', function () { SFX.tick(); retry(); });

  els.reportShareBtn.addEventListener('click', function () {
    var txt = reportShareText();
    if (!txt) return;
    copyText(txt).then(function (ok) {
      toast(ok ? '공유 문구 복사 완료!' : '복사 실패 — 길게 눌러 복사하세요');
    });
  });
  els.trophyShareBtn.addEventListener('click', function () {
    var txt = trophyShareText();
    if (!txt) return;
    copyText(txt).then(function (ok) {
      toast(ok ? '공유 문구 복사 완료!' : '복사 실패 — 길게 눌러 복사하세요');
    });
  });

  els.nicknameInput.addEventListener('input', function () {
    if (!state.lastCertificate) return;
    state.lastCertificate.nickname = getNickname();
    drawCertificate();
  });

  els.downloadBtn.addEventListener('click', function () {
    try {
      var url = els.certCanvas.toDataURL('image/png');
      var nm = (state.lastCertificate && state.lastCertificate.nickname) || DEFAULT_NICK;
      var fname = '억까면제권_' + nm.replace(/[\\/:*?"<>|\s]/g, '_') + '.png';
      var a = document.createElement('a');
      a.href = url;
      a.download = fname;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      state.lastDownloadName = fname;
      toast('PNG 저장 완료!');
    } catch (e) {
      toast('PNG 저장 실패');
    }
  });

  /* ───────────── 테스트/디버그 훅 (사용자 UI에는 노출되지 않음) ───────────── */
  function snapshot() {
    var plan = state.plan ? {
      events: state.plan.events.slice(),
      waitMs: state.plan.waitMs,
      limit: state.plan.limit,
      fair: state.plan.fair,
      tx: state.plan.tx || 0,
      ty: state.plan.ty || 0,
      scale: state.plan.scale || 1
    } : null;
    return {
      state: state.state,
      mode: state.mode,
      round: state.round,
      streak: state.streak,
      plan: plan,
      lastReaction: state.lastReaction,
      lastReason: state.lastReason,
      best: { bestStreak: state.best.bestStreak, bestMs: state.best.bestMs },
      lastReport: state.lastReport,
      lastCertificate: state.lastCertificate,
      lastCopied: state.lastCopied,
      lastDownloadName: state.lastDownloadName,
      history: state.history.slice(),
      forced: state.forced,
      soundOn: soundOn,
      popupVisible: !els.popup.hidden
    };
  }

  window.__NR__ = {
    getState: snapshot,
    getExcuses: function () { return EXCUSES.map(function (e) { return e.t; }); },
    getChartTitles: function () { return CHART_TITLES.slice(); },
    getRanks: function () { return RANKS.map(function (r) { return r.name; }); },
    forceNext: function (ev) { state.forced = ev; },
    setMode: function (m) { state.mode = m; updateModeButtons(); updateHud(); },
    reset: toIdle,
    retry: retry,
    simulatePlans: function (n, mode) {
      n = Math.max(1, Math.min(5000, parseInt(n, 10) || 100));
      mode = mode || state.mode;
      var fair = 0, troll = 0, combos = 0, counts = {};
      for (var i = 0; i < n; i++) {
        var p = buildPlan(mode, 2, null);
        if (p.fair) fair++; else troll++;
        if (p.events.length > 1) combos++;
        p.events.forEach(function (e) { counts[e] = (counts[e] || 0) + 1; });
      }
      return { n: n, fair: fair, troll: troll, combos: combos, counts: counts, fairRatio: fair / n };
    }
  };

  /* ───────────── 초기화 ───────────── */
  updateHud();
  updateModeButtons();
  updateSoundBtn();
  setBigBtn('idle', '클릭해서 시작', '튜토리얼 없음 · 0.1초 즉시 시작');
  setMessage('초록불이 켜지면 최대한 빨리 클릭!', 'idle');
  setBodyState('idle');
})();
