/* 한 판의 상태와 규칙. 화면(DOM)을 전혀 모르므로 Node에서 그대로 시험할 수 있다 */
(function (g, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./engine.js'));
  else g.Game = factory(g.MongleEngine);
})(typeof self !== 'undefined' ? self : this, function (E) {
  'use strict';
  // 칸 상태. LOCK은 확실히 비는 칸(자동 표시), WRONG은 틀리게 들어갔던 칸
  var EMPTY = 0, SEAT = 1, MARK = 2, LOCK = 3, WRONG = 4;

  function unpack(a) { return { n: a[0], z: a[1], big: a[2], r: a[3], c: a[4], y: a[5], b: a[6], s: a[7] }; }

  function create(level, saved, auto) {
    var p = E.build(level), N = p.N, sol = new Uint8Array(N), i;
    level.s.forEach(function (q) { sol[q] = 1; });
    var g = {
      level: level, p: p, n: p.n, N: N, total: level.s.length,
      cells: new Uint8Array(N), towels: 3, revived: false, ms: 0, miss: 0, hintsUsed: 0,
      phase: 'play', auto: auto !== false,
      col: level.c.slice(), row: level.r.slice(), // 가장자리 숫자. 잠든 김이 덮은 줄은 -1이고, 부채로 걷으면 채워진다
      fanned: [], itemsUsed: 0
    };
    var history = [];

    if (saved && saved.cells && saved.cells.length === N && saved.towels > 0) {
      var ok = true;
      for (i = 0; i < N; i++) {
        var v = +saved.cells[i];
        if ((v === SEAT && !sol[i]) || ((v === LOCK || v === WRONG) && sol[i]) || (v && p.fixed[i])) ok = false;
      }
      if (ok) {
        for (i = 0; i < N; i++) g.cells[i] = +saved.cells[i];
        g.towels = Math.min(3, saved.towels); g.revived = !!saved.revived; g.ms = saved.ms || 0; g.miss = saved.miss || 0; g.hintsUsed = saved.hints || 0; g.itemsUsed = saved.items || 0;
        lift((saved.fan || []).filter(function (k) { return hidden().indexOf(k) >= 0; }));
      }
    }

    /* 줄 번호 k: 세로줄 0…n-1, 가로줄 n…2n-1 */
    function lineCells(k) { var a = []; for (var i = 0; i < p.n; i++) a.push(k < p.n ? i * p.n + k : (k - p.n) * p.n + i); return a; }
    function hidden() { var a = []; for (var k = 0; k < 2 * level.n; k++) if ((k < level.n ? g.col[k] : g.row[k - level.n]) < 0) a.push(k); return a; }
    function lift(lines) { // 김을 걷고, 드러난 숫자를 넣어 단서 묶음을 다시 만든다
      if (!lines.length) return;
      lines.forEach(function (k) {
        var v = lineCells(k).filter(function (q) { return sol[q]; }).length;
        if (k < level.n) g.col[k] = v; else g.row[k - level.n] = v;
        if (g.fanned.indexOf(k) < 0) g.fanned.push(k);
      });
      p = g.p = E.build({ n: level.n, z: level.z, big: level.big, r: g.row, c: g.col, y: level.y, b: level.b, s: level.s });
    }

    g.count = function () { var k = 0; for (var i = 0; i < N; i++) if (g.cells[i] === SEAT) k++; return k; };

    // 몽글이 둘레와 다 찬 묶음의 남은 칸을 잠근다
    g.relock = function () {
      if (!g.auto) return [];
      var out = [];
      function lock(q) { if (!p.fixed[q] && (g.cells[q] === EMPTY || g.cells[q] === MARK) && !sol[q]) { g.cells[q] = LOCK; out.push(q); } }
      for (var i = 0; i < N; i++) if (g.cells[i] === SEAT) p.nbr[i].forEach(lock);
      p.units.forEach(function (u) { if (placedIn(u) === u.need) u.cells.forEach(lock); });
      return out;
    };
    function placedIn(u) { var k = 0; u.cells.forEach(function (q) { if (g.cells[q] === SEAT) k++; }); return k; }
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

    /* 몽글이를 들여보낸다 */
    g.place = function (q) {
      if (g.phase !== 'play') return { type: 'noop' };
      if (p.fixed[q]) return { type: 'fixed' };
      if (g.cells[q] === SEAT) return { type: 'noop' };
      if (g.cells[q] === LOCK || g.cells[q] === WRONG) return { type: 'locked' };
      if (sol[q]) {
        g.cells[q] = SEAT;
        var locked = g.relock();
        if (g.count() === g.total) g.phase = 'won';
        return { type: 'ok', locked: locked, won: g.phase === 'won' };
      }
      var why = { type: 'wrong', near: false, unit: null };
      why.near = p.nbr[q].some(function (m) { return g.cells[m] === SEAT; });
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
        if (g.cells[i] === SEAT) st[i] = E.SEAT; else if (g.cells[i] !== EMPTY) st[i] = E.BLOCK;
      }
      if (wrong.length) return { tech: 'wrong', place: [], block: [], clear: wrong, units: [], focus: wrong };
      var s = E.nextStep(p, st, 5);
      if (!s || s.bad) { // 여기까지 오지 않도록 시험하지만, 만약을 위해 정답 한 칸을 알려 준다
        for (i = 0; i < N; i++) if (sol[i] && g.cells[i] !== SEAT) return { tech: 'none', place: [i], block: [], clear: [], units: [], focus: [i] };
        return null;
      }
      return { tech: s.tech, place: s.place, block: s.block, clear: [], units: s.units, focus: s.place.concat(s.block) };
    };
    g.applyHint = function (h) {
      var out = { placed: [], locked: [], won: false };
      if (g.phase !== 'play') return out;
      h.clear.forEach(function (q) { if (g.cells[q] === MARK) g.cells[q] = EMPTY; });
      h.block.forEach(function (q) { if (!sol[q] && (g.cells[q] === EMPTY || g.cells[q] === MARK)) g.cells[q] = g.auto ? LOCK : MARK; });
      h.place.forEach(function (q) { if (sol[q] && g.cells[q] !== SEAT) { g.cells[q] = SEAT; out.placed.push(q); } });
      out.locked = g.relock();
      if (g.count() === g.total) { g.phase = 'won'; out.won = true; }
      return out;
    };

    /* ── 아이템 ── 쓸 수 없는 이유를 돌려준다. 빈 문자열이면 쓸 수 있다. 쓸모없는 때에는 줄어들지 않게 먼저 묻는다 */
    g.cannot = function (item) {
      if (item === 'towel') return g.phase === 'lost' || (g.phase === 'play' && g.towels < 3) ? '' : 'full';
      if (g.phase !== 'play') return 'over';
      if (item === 'soap') return soapCells().length ? '' : 'none';
      if (item === 'fan') return level.r.concat(level.c).indexOf(-1) < 0 ? 'never' : hidden().length ? '' : 'none';
      return ''; // 초대장: 아직 안 들어온 몽글이가 늘 있다
    };
    // 비누: 탕마다 자리가 아닌 빈칸을 하나씩
    function soapCells() {
      var by = {}, out = [];
      for (var i = 0; i < N; i++) if (g.cells[i] === EMPTY && !sol[i] && !p.fixed[i]) (by[level.z[i]] = by[level.z[i]] || []).push(i);
      Object.keys(by).sort().forEach(function (ch) { out.push(by[ch][by[ch].length >> 1]); });
      return out;
    }
    // 초대장: 거품으로 잘못 덮은 자리가 있으면 거기부터, 아니면 들어왔을 때 빈칸이 가장 많이 정리되는 자리
    function inviteCell() {
      var best = -1, bs = -1;
      for (var q = 0; q < N; q++) {
        if (!sol[q] || g.cells[q] === SEAT) continue;
        var gone = {}, k = g.cells[q] === MARK ? 1000 : 0, open = function (m) { if (m !== q && !p.fixed[m] && g.cells[m] === EMPTY && !sol[m] && !gone[m]) { gone[m] = 1; k++; } };
        p.nbr[q].forEach(open);
        p.unitsOf[q].forEach(function (ui) { var u = p.units[ui]; if (placedIn(u) + 1 === u.need) u.cells.forEach(open); });
        if (k > bs) { bs = k; best = q; }
      }
      return best;
    }
    // 부채: 바로 정리되는 줄부터 두 줄
    function fanLines() {
      return hidden().map(function (k) {
        var c = lineCells(k).filter(function (q) { return !p.fixed[q]; }), need = c.filter(function (q) { return sol[q]; }).length;
        var has = c.filter(function (q) { return g.cells[q] === SEAT; }).length, open = c.filter(function (q) { return g.cells[q] === EMPTY || g.cells[q] === MARK; }).length;
        return { k: k, v: !open ? -1 : has === need || open === need - has ? 100 + open : 50 - open };
      }).sort(function (a, b) { return b.v - a.v || a.k - b.k; }).slice(0, 2).map(function (x) { return x.k; });
    }
    /* 아이템 하나를 쓴다. 쓸 수 없으면 null이고 판은 그대로다 */
    g.use = function (item) {
      if (['towel', 'soap', 'invite', 'fan'].indexOf(item) < 0 || g.cannot(item)) return null;
      var out = { item: item, placed: [], marked: [], lines: [], won: false };
      if (item === 'towel') { if (g.phase === 'lost') { g.towels = 1; g.phase = 'play'; } else g.towels++; }
      if (item === 'soap') { out.marked = soapCells(); out.marked.forEach(function (q) { g.cells[q] = g.auto ? LOCK : MARK; }); }
      if (item === 'invite') { var q = inviteCell(); g.cells[q] = SEAT; out.placed = [q]; }
      if (item === 'fan') { out.lines = fanLines(); lift(out.lines); }
      g.relock(); g.itemsUsed++;
      if (g.count() === g.total) { g.phase = 'won'; out.won = true; }
      return out;
    };
    // 남기는 기록은 틀린 횟수로만 정한다. 수건 아이템을 써도 기록이 좋아지지는 않는다
    g.rating = function () { return Math.max(1, 3 - g.miss); };

    g.serialize = function (at) { return { fan: g.fanned.slice(), items: g.itemsUsed, cells: Array.prototype.join.call(g.cells, ''), towels: g.towels, revived: g.revived, ms: Math.round(g.ms), miss: g.miss, hints: g.hintsUsed, at: at || 0 }; };
    g.touched = function () { return g.miss > 0 || g.hintsUsed > 0 || g.itemsUsed > 0 || Array.prototype.some.call(g.cells, function (v) { return v === SEAT || v === MARK; }); };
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

  return { create: create, unpack: unpack, EMPTY: EMPTY, SEAT: SEAT, MARK: MARK, LOCK: LOCK, WRONG: WRONG, dayNumber: dayNumber, dayKey: dayKey, localKey: localKey, dailyIndex: dailyIndex, streak: streak, bestStreak: bestStreak };
});
