/* 한 판의 상태와 규칙. 화면(DOM)을 전혀 모르므로 Node에서 그대로 시험할 수 있다 */
(function (g, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./engine.js'));
  else g.Game = factory(g.CapyEngine);
})(typeof self !== 'undefined' ? self : this, function (E) {
  'use strict';
  // 칸 상태. LOCK은 확실히 비는 칸(자동 표시), WRONG은 틀리게 들어갔던 칸
  var EMPTY = 0, CAPY = 1, MARK = 2, LOCK = 3, WRONG = 4;

  function unpack(a) { return { n: a[0], z: a[1], big: a[2], r: a[3], c: a[4], y: a[5], b: a[6], s: a[7] }; }

  function create(level, saved, auto) {
    var p = E.build(level), N = p.N, sol = new Uint8Array(N), i;
    level.s.forEach(function (q) { sol[q] = 1; });
    var g = {
      level: level, p: p, n: p.n, N: N, total: level.s.length,
      cells: new Uint8Array(N), towels: 3, revived: false, ms: 0, miss: 0, hintsUsed: 0,
      phase: 'play', auto: auto !== false
    };
    var history = [];

    if (saved && saved.cells && saved.cells.length === N && saved.towels > 0) {
      var ok = true;
      for (i = 0; i < N; i++) {
        var v = +saved.cells[i];
        if ((v === CAPY && !sol[i]) || ((v === LOCK || v === WRONG) && sol[i]) || (v && p.fixed[i])) ok = false;
      }
      if (ok) {
        for (i = 0; i < N; i++) g.cells[i] = +saved.cells[i];
        g.towels = Math.min(3, saved.towels); g.revived = !!saved.revived; g.ms = saved.ms || 0; g.miss = saved.miss || 0; g.hintsUsed = saved.hints || 0;
      }
    }

    g.count = function () { var k = 0; for (var i = 0; i < N; i++) if (g.cells[i] === CAPY) k++; return k; };

    // 카피바라 둘레와 다 찬 묶음의 남은 칸을 잠근다
    g.relock = function () {
      if (!g.auto) return [];
      var out = [];
      function lock(q) { if (!p.fixed[q] && (g.cells[q] === EMPTY || g.cells[q] === MARK) && !sol[q]) { g.cells[q] = LOCK; out.push(q); } }
      for (var i = 0; i < N; i++) if (g.cells[i] === CAPY) p.nbr[i].forEach(lock);
      p.units.forEach(function (u) { if (placedIn(u) === u.need) u.cells.forEach(lock); });
      return out;
    };
    function placedIn(u) { var k = 0; u.cells.forEach(function (q) { if (g.cells[q] === CAPY) k++; }); return k; }
    g.placedIn = placedIn;

    g.setAuto = function (on) {
      g.auto = on;
      if (on) return g.relock();
      for (var i = 0; i < N; i++) if (g.cells[i] === LOCK) g.cells[i] = MARK;
      return [];
    };

    /* 거품 표시를 바꾼다. 바꾼 칸만 되돌리기에 남는다 */
    g.setMarks = function (cells, on, sameStroke) {
      if (g.phase !== 'play') return [];
      var ch = [];
      cells.forEach(function (q) {
        if (p.fixed[q]) return;
        if (on && g.cells[q] === EMPTY) { ch.push([q, EMPTY]); g.cells[q] = MARK; }
        else if (!on && g.cells[q] === MARK) { ch.push([q, MARK]); g.cells[q] = EMPTY; }
      });
      if (ch.length) {
        if (sameStroke && history.length) history[history.length - 1] = history[history.length - 1].concat(ch);
        else history.push(ch);
        if (history.length > 200) history.shift();
      }
      return ch.map(function (x) { return x[0]; });
    };
    g.canUndo = function () { return history.length > 0; };
    g.undo = function () {
      if (g.phase !== 'play') return [];
      while (history.length) {
        var ch = history.pop(), done = [];
        ch.slice().reverse().forEach(function (x) { if (g.cells[x[0]] === EMPTY || g.cells[x[0]] === MARK) { if (g.cells[x[0]] !== x[1]) done.push(x[0]); g.cells[x[0]] = x[1]; } });
        if (done.length) return done;
      }
      return [];
    };
    g.dropLast = function () { history.pop(); }; // 두 번 누르기의 첫 번째 누름은 기록에서 뺀다

    /* 카피바라를 들여보낸다 */
    g.place = function (q) {
      if (g.phase !== 'play') return { type: 'noop' };
      if (p.fixed[q]) return { type: 'fixed' };
      if (g.cells[q] === CAPY) return { type: 'noop' };
      if (g.cells[q] === LOCK || g.cells[q] === WRONG) return { type: 'locked' };
      if (sol[q]) {
        g.cells[q] = CAPY;
        var locked = g.relock();
        if (g.count() === g.total) g.phase = 'won';
        return { type: 'ok', locked: locked, won: g.phase === 'won' };
      }
      var why = { type: 'wrong', near: false, unit: null };
      why.near = p.nbr[q].some(function (m) { return g.cells[m] === CAPY; });
      p.unitsOf[q].forEach(function (ui) { if (!why.unit && placedIn(p.units[ui]) >= p.units[ui].need) why.unit = p.units[ui]; });
      g.cells[q] = WRONG; g.towels--; g.miss++;
      if (g.towels <= 0) { g.towels = 0; g.phase = 'lost'; }
      why.lost = g.phase === 'lost';
      return why;
    };
    g.revive = function () { if (g.phase !== 'lost' || g.revived) return false; g.revived = true; g.towels = 1; g.phase = 'play'; return true; };

    /* 지금 판에서 가장 쉬운 다음 추론. 틀린 거품이 있으면 그것부터 알려 준다 */
    g.hint = function () {
      if (g.phase !== 'play') return null;
      var st = E.freshState(p), wrong = [], i;
      for (i = 0; i < N; i++) {
        if (g.cells[i] === MARK && sol[i]) wrong.push(i);
        if (g.cells[i] === CAPY) st[i] = E.CAPY; else if (g.cells[i] !== EMPTY) st[i] = E.BLOCK;
      }
      if (wrong.length) return { tech: 'wrong', place: [], block: [], clear: wrong, units: [], focus: wrong };
      var s = E.nextStep(p, st, 5);
      if (!s || s.bad) { // 여기까지 오지 않도록 시험하지만, 만약을 위해 정답 한 칸을 알려 준다
        for (i = 0; i < N; i++) if (sol[i] && g.cells[i] !== CAPY) return { tech: 'none', place: [i], block: [], clear: [], units: [], focus: [i] };
        return null;
      }
      return { tech: s.tech, place: s.place, block: s.block, clear: [], units: s.units, focus: s.place.concat(s.block) };
    };
    g.applyHint = function (h) {
      var out = { placed: [], locked: [], won: false };
      if (g.phase !== 'play') return out;
      h.clear.forEach(function (q) { if (g.cells[q] === MARK) g.cells[q] = EMPTY; });
      h.block.forEach(function (q) { if (!sol[q] && (g.cells[q] === EMPTY || g.cells[q] === MARK)) g.cells[q] = g.auto ? LOCK : MARK; });
      h.place.forEach(function (q) { if (sol[q] && g.cells[q] !== CAPY) { g.cells[q] = CAPY; out.placed.push(q); } });
      out.locked = g.relock();
      if (g.count() === g.total) { g.phase = 'won'; out.won = true; }
      return out;
    };

    g.serialize = function (at) { return { cells: Array.prototype.join.call(g.cells, ''), towels: g.towels, revived: g.revived, ms: Math.round(g.ms), miss: g.miss, hints: g.hintsUsed, at: at || 0 }; };
    g.touched = function () { return g.miss > 0 || g.hintsUsed > 0 || Array.prototype.some.call(g.cells, function (v) { return v === CAPY || v === MARK; }); };
    g.relock();
    return g;
  }

  // 날짜 → 데일리 판. 월요일 0 … 일요일 6, 53주마다 되풀이
  function dayNumber(key) { var a = key.split('-'); return Math.floor(Date.UTC(+a[0], +a[1] - 1, +a[2]) / 864e5); }
  function dayKey(num) { return new Date(num * 864e5).toISOString().slice(0, 10); }
  function localKey(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function dailyIndex(key) { var d = dayNumber(key) + 3; return (Math.floor(d / 7) % 53) * 7 + d % 7; }
  function streak(daily, today) { // 오늘을 아직 안 했으면 어제까지 이어진 날수
    var d = dayNumber(today), k = 0;
    if (!daily[today]) d--;
    while (daily[dayKey(d)]) { k++; d--; }
    return k;
  }
  function bestStreak(daily) {
    var days = Object.keys(daily).map(dayNumber).sort(function (a, b) { return a - b; }), best = 0, run = 0;
    days.forEach(function (d, i) { run = i && d === days[i - 1] + 1 ? run + 1 : 1; if (run > best) best = run; });
    return best;
  }

  return { create: create, unpack: unpack, EMPTY: EMPTY, CAPY: CAPY, MARK: MARK, LOCK: LOCK, WRONG: WRONG, dayNumber: dayNumber, dayKey: dayKey, localKey: localKey, dailyIndex: dailyIndex, streak: streak, bestStreak: bestStreak };
});
