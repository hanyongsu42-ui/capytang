/*
 * 카피탕 논리 엔진 — 브라우저(힌트)와 Node(생성·검증)가 같은 파일을 쓴다.
 *
 * 스테이지 형식
 *   n    한 변의 칸 수
 *   z    n*n 글자. 'a'~ = 탕, '#' = 바위
 *   big  카피바라가 두 마리 들어가는 큰 탕의 글자들
 *   r,c  줄마다 카피바라 수. -1 = 김에 가려진 숫자
 *   y    [[칸, 수], …] 유자: 둘레 8칸의 카피바라 수. 유자 칸에는 못 들어간다
 *   b    [[칸, 칸], …] 대나무: 이어진 두 칸 중 정확히 한 칸에만 들어간다
 *   s    정답 칸 목록(오름차순)
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CapyEngine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var UNKNOWN = 0, CAPY = 1, BLOCK = 2;

  // 풀이 기술: tier는 스테이지 허용 한도, w는 난이도 점수
  var TECH = {
    touch:   { tier: 1, w: 0.3 },
    full:    { tier: 1, w: 0.3 },
    only:    { tier: 1, w: 1 },
    cover:   { tier: 2, w: 2.5 },
    pack:    { tier: 2, w: 3 },
    subset:  { tier: 3, w: 4 },
    overlap: { tier: 4, w: 6 },
    group2:  { tier: 4, w: 7 },
    whatif:  { tier: 5, w: 9 },
    group3:  { tier: 5, w: 10 }
  };

  function neighbors(n) {
    var out = [];
    for (var i = 0; i < n * n; i++) {
      var r = (i / n) | 0, c = i % n, a = [];
      for (var dr = -1; dr <= 1; dr++) for (var dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        var rr = r + dr, cc = c + dc;
        if (rr >= 0 && rr < n && cc >= 0 && cc < n) a.push(rr * n + cc);
      }
      out.push(a);
    }
    return out;
  }

  function build(lv) {
    var n = lv.n, N = n * n, i, k;
    var nbr = neighbors(n);
    var touch = [];
    for (i = 0; i < N; i++) {
      var t = new Uint8Array(N);
      nbr[i].forEach(function (j) { t[j] = 1; });
      touch.push(t);
    }
    var fixed = new Uint8Array(N);
    for (i = 0; i < N; i++) if (lv.z[i] === '#') fixed[i] = 1;
    (lv.y || []).forEach(function (y) { fixed[y[0]] = 1; });

    var units = [], bathUnits = {}, letters = [];
    for (i = 0; i < N; i++) {
      var ch = lv.z[i];
      if (ch === '#') continue;
      if (!bathUnits[ch]) {
        bathUnits[ch] = { type: 'bath', key: ch, need: (lv.big || '').indexOf(ch) >= 0 ? 2 : 1, cells: [] };
        letters.push(ch);
      }
      if (!fixed[i]) bathUnits[ch].cells.push(i);
    }
    letters.sort().forEach(function (ch) { units.push(bathUnits[ch]); });
    for (k = 0; k < n; k++) {
      var rc = [], cc = [];
      for (i = 0; i < n; i++) {
        if (!fixed[k * n + i]) rc.push(k * n + i);
        if (!fixed[i * n + k]) cc.push(i * n + k);
      }
      if (lv.r[k] >= 0) units.push({ type: 'row', key: k, need: lv.r[k], cells: rc });
      if (lv.c[k] >= 0) units.push({ type: 'col', key: k, need: lv.c[k], cells: cc });
    }
    (lv.y || []).forEach(function (y) {
      units.push({ type: 'yuzu', key: y[0], need: y[1], cells: nbr[y[0]].filter(function (j) { return !fixed[j]; }) });
    });
    (lv.b || []).forEach(function (b, idx) {
      units.push({ type: 'bamboo', key: idx, need: 1, cells: b.slice().sort(function (p, q) { return p - q; }) });
    });
    var unitsOf = [];
    for (i = 0; i < N; i++) unitsOf.push([]);
    units.forEach(function (u, ui) {
      u.mask = new Uint8Array(N);
      u.cells.forEach(function (c) { u.mask[c] = 1; unitsOf[c].push(ui); });
    });
    return { n: n, N: N, nbr: nbr, touch: touch, fixed: fixed, units: units, unitsOf: unitsOf };
  }

  function freshState(p) {
    var st = new Uint8Array(p.N);
    for (var i = 0; i < p.N; i++) st[i] = p.fixed[i] ? BLOCK : UNKNOWN;
    return st;
  }

  function status(p, st, u) {
    var open = [], placed = 0;
    for (var i = 0; i < u.cells.length; i++) {
      var s = st[u.cells[i]];
      if (s === CAPY) placed++;
      else if (s === UNKNOWN) open.push(u.cells[i]);
    }
    return { open: open, rem: u.need - placed };
  }

  // 서로 닿지 않는 rem개 조합을 모두 나열한다. 너무 많으면 null
  function placements(p, open, rem, cap) {
    var out = [], cur = [];
    var over = false;
    (function go(from) {
      if (over) return;
      if (cur.length === rem) { out.push(cur.slice()); if (out.length > cap) over = true; return; }
      for (var i = from; i <= open.length - (rem - cur.length); i++) {
        var c = open[i], ok = true;
        for (var k = 0; k < cur.length; k++) if (p.touch[c][cur[k]]) { ok = false; break; }
        if (!ok) continue;
        cur.push(c); go(i + 1); cur.pop();
      }
    })(0);
    return over ? null : out;
  }

  function step(tech, place, block, units, focus) {
    return { tech: tech, tier: TECH[tech].tier, w: TECH[tech].w, place: place, block: block, units: units, focus: focus || [] };
  }

  /* 지금 상태에서 할 수 있는 가장 쉬운 추론 하나. 없으면 null, 모순이면 {bad:true} */
  function nextStep(p, st, maxTier) {
    maxTier = maxTier || 5;
    var U = p.units, i, j, k, c, S = [];

    for (i = 0; i < p.N; i++) if (st[i] === CAPY) {
      var tb = p.nbr[i].filter(function (q) { return st[q] === UNKNOWN; });
      if (tb.length) return step('touch', [], tb, [], [i]);
    }
    for (i = 0; i < U.length; i++) {
      S[i] = status(p, st, U[i]);
      if (S[i].rem < 0 || S[i].open.length < S[i].rem) return { bad: true, unit: i };
    }
    for (i = 0; i < U.length; i++) if (S[i].rem === 0 && S[i].open.length) return step('full', [], S[i].open, [i]);
    for (i = 0; i < U.length; i++) if (S[i].rem > 0 && S[i].open.length === S[i].rem) return step('only', S[i].open.slice(), [], [i]);
    if (maxTier < 2) return null;

    // 한 묶음의 가능한 배치를 모두 따져 본다
    var packs = [], packHit = null;
    for (i = 0; i < U.length; i++) {
      packs[i] = null;
      if (S[i].rem < 1 || S[i].rem > 3) continue;
      var ps = placements(p, S[i].open, S[i].rem, 60);
      if (!ps) continue;
      if (!ps.length) return { bad: true, unit: i };
      packs[i] = ps;
      if (S[i].rem === 1) {
        if (S[i].open.length > 6) continue;
        var common = p.nbr[S[i].open[0]].filter(function (q) {
          return st[q] === UNKNOWN && !U[i].mask[q] && S[i].open.every(function (o) { return p.touch[o][q]; });
        });
        if (common.length) return step('cover', [], common, [i]);
      }
    }
    for (i = 0; i < U.length && !packHit; i++) {
      if (!packs[i] || S[i].rem < 2) continue;
      var cnt = {}, near = new Uint16Array(p.N);
      packs[i].forEach(function (set) {
        var seen = new Uint8Array(p.N);
        set.forEach(function (q) {
          cnt[q] = (cnt[q] || 0) + 1;
          p.nbr[q].forEach(function (m) { seen[m] = 1; });
        });
        for (var m = 0; m < p.N; m++) near[m] += seen[m];
      });
      var all = [], none = [], total = packs[i].length;
      S[i].open.forEach(function (q) { if (cnt[q] === total) all.push(q); else if (!cnt[q]) none.push(q); });
      if (all.length || none.length) { packHit = step('pack', all, none, [i]); break; }
      var out = [];
      for (c = 0; c < p.N; c++) if (st[c] === UNKNOWN && !U[i].mask[c] && near[c] === total) out.push(c);
      if (out.length) packHit = step('pack', [], out, [i]);
    }
    if (packHit) return packHit;
    if (maxTier < 3) return null;

    // 두 묶음 비교
    var over = null;
    for (i = 0; i < U.length; i++) {
      if (S[i].rem < 1) continue;
      for (j = 0; j < U.length; j++) {
        if (i === j || S[j].rem < 1) continue;
        var aOnly = [], both = 0;
        for (k = 0; k < S[i].open.length; k++) { c = S[i].open[k]; if (U[j].mask[c]) both++; else aOnly.push(c); }
        if (!both) continue;
        var lo = S[i].rem - aOnly.length;
        if (lo > S[j].rem) return { bad: true, unit: j };
        if (lo !== S[j].rem) continue;
        var bOnly = S[j].open.filter(function (q) { return !U[i].mask[q]; });
        if (!aOnly.length && bOnly.length) return step('subset', [], bOnly, [i, j]);
        if (aOnly.length && !over) over = step('overlap', aOnly, bOnly, [i, j]);
      }
    }
    for (i = 0; i < U.length; i++) {
      if (S[i].rem < 1) continue;
      for (j = 0; j < U.length; j++) {
        if (i === j || S[j].rem <= S[i].rem) continue;
        // i가 j 안에 완전히 들어가고, 남는 칸 수가 남는 마리 수와 같다
        if (!S[i].open.every(function (q) { return U[j].mask[q]; })) continue;
        var rest = S[j].open.filter(function (q) { return !U[i].mask[q]; });
        if (rest.length === S[j].rem - S[i].rem) return step('subset', rest, [], [i, j]);
      }
    }
    if (maxTier < 4) return null;
    if (over) return over;
    var g = group(p, st, S, 2);
    if (g) return g;
    if (maxTier < 5) return null;

    // 여기에 들어가면 다른 곳에 자리가 없어지는 칸
    for (c = 0; c < p.N; c++) {
      if (st[c] !== UNKNOWN) continue;
      var bad = tryCell(p, st, S, c);
      if (bad >= 0) return step('whatif', [], [c], [bad], [c]);
    }
    return group(p, st, S, 3);
  }

  function tryCell(p, st, S, c) {
    var gone = new Uint8Array(p.N), i, k;
    gone[c] = 1;
    p.nbr[c].forEach(function (q) { gone[q] = 1; });
    var mine = p.unitsOf[c];
    for (i = 0; i < mine.length; i++) if (S[mine[i]].rem === 1) p.units[mine[i]].cells.forEach(function (q) { gone[q] = 1; });
    for (i = 0; i < p.units.length; i++) {
      var need = S[i].rem - (p.units[i].mask[c] ? 1 : 0);
      if (need <= 0) continue;
      var left = 0;
      for (k = 0; k < S[i].open.length; k++) if (!gone[S[i].open[k]]) left++;
      if (left < need) return i;
    }
    return -1;
  }

  // k개 탕과 k개 안팎의 줄이 서로를 가두는 경우
  function group(p, st, S, size) {
    var U = p.units, types = ['row', 'col'], baths = [];
    for (var i = 0; i < U.length; i++) if (U[i].type === 'bath' && S[i].rem > 0) baths.push(i);
    for (var t = 0; t < 2; t++) {
      var lines = [];
      for (i = 0; i < U.length; i++) if (U[i].type === types[t] && S[i].rem > 0) lines.push(i);
      var hit = combos(lines, size, function (L) {
        var need = 0, inL = new Uint8Array(p.N);
        L.forEach(function (u) { need += S[u].rem; S[u].open.forEach(function (q) { inL[q] = 1; }); });
        // 탕들이 이 줄들 안에 갇힘
        var inside = baths.filter(function (b) { return S[b].open.every(function (q) { return inL[q]; }); });
        var sum = 0; inside.forEach(function (b) { sum += S[b].rem; });
        if (inside.length && sum === need) {
          var out = [];
          L.forEach(function (u) { S[u].open.forEach(function (q) { if (!inside.some(function (b) { return U[b].mask[q]; })) out.push(q); }); });
          if (out.length) return step(size === 2 ? 'group2' : 'group3', [], out, inside.concat(L));
        }
        // 이 줄들의 빈칸이 모두 몇 개 탕에만 속함
        var hitB = baths.filter(function (b) { return S[b].open.some(function (q) { return inL[q]; }); });
        sum = 0; hitB.forEach(function (b) { sum += S[b].rem; });
        if (hitB.length && sum === need) {
          var out2 = [];
          hitB.forEach(function (b) { S[b].open.forEach(function (q) { if (!inL[q]) out2.push(q); }); });
          if (out2.length) return step(size === 2 ? 'group2' : 'group3', [], out2, hitB.concat(L));
        }
        return null;
      });
      if (hit) return hit;
    }
    return null;
  }

  function combos(arr, k, fn) {
    var pick = [];
    return (function go(from) {
      if (pick.length === k) return fn(pick.slice());
      for (var i = from; i <= arr.length - (k - pick.length); i++) {
        pick.push(arr[i]);
        var r = go(i + 1);
        if (r) return r;
        pick.pop();
      }
      return null;
    })(0);
  }

  function apply(st, s) {
    var i;
    for (i = 0; i < s.place.length; i++) st[s.place[i]] = CAPY;
    for (i = 0; i < s.block.length; i++) if (st[s.block[i]] === UNKNOWN) st[s.block[i]] = BLOCK;
  }

  /* 추측 없이 논리만으로 푼다 */
  function solve(p, maxTier, keepSteps) {
    var st = freshState(p), score = 0, tier = 0, counts = {}, steps = [], open, i, guard = 0;
    for (;;) {
      if (++guard > 2000) throw new Error('solver did not finish');
      var s = nextStep(p, st, maxTier);
      if (!s) break;
      if (s.bad) return { solved: false, bad: true, state: st, score: score, tier: tier, counts: counts, steps: steps };
      score += s.w; counts[s.tech] = (counts[s.tech] || 0) + 1;
      if (s.tier > tier) tier = s.tier;
      if (keepSteps) steps.push(s);
      apply(st, s);
    }
    open = 0;
    for (i = 0; i < p.N; i++) if (st[i] === UNKNOWN) open++;
    return { solved: open === 0 && isComplete(p, st), open: open, state: st, score: score, tier: tier, counts: counts, steps: steps };
  }

  function isComplete(p, st) {
    for (var i = 0; i < p.N; i++) if (st[i] === CAPY && p.nbr[i].some(function (q) { return st[q] === CAPY; })) return false;
    return p.units.every(function (u) {
      var k = 0; u.cells.forEach(function (c) { if (st[c] === CAPY) k++; });
      return k === u.need;
    });
  }

  /* 위 추론과 무관한 완전 탐색. 해의 개수를 limit까지만 센다 */
  function countSolutions(p, limit) {
    var found = 0, first = null;
    limit = limit || 2;
    (function dfs(st) {
      var i, q, changed = true, best = -1, bestLen = 99, bestOpen = null;
      while (changed) {
        changed = false; best = -1; bestLen = 99;
        for (i = 0; i < p.units.length; i++) {
          var s = status(p, st, p.units[i]);
          if (s.rem < 0 || s.open.length < s.rem) return;
          if (s.rem === 0) { if (s.open.length) { s.open.forEach(function (c) { st[c] = BLOCK; }); changed = true; } continue; }
          if (s.open.length === s.rem) {
            for (q = 0; q < s.open.length; q++) if (!put(st, s.open[q])) return;
            changed = true; continue;
          }
          if (s.open.length < bestLen) { bestLen = s.open.length; best = i; bestOpen = s.open; }
        }
      }
      if (best < 0) {
        if (isComplete(p, st)) { found++; if (!first) first = Array.prototype.slice.call(st); }
        return;
      }
      for (q = 0; q < bestOpen.length && found < limit; q++) {
        var nx = st.slice(), ok = true;
        for (i = 0; i < q; i++) nx[bestOpen[i]] = BLOCK;
        ok = put(nx, bestOpen[q]);
        if (ok) dfs(nx);
      }
    })(freshState(p));
    return { count: found, first: first };

    function put(st, c) {
      if (st[c] === CAPY) return true;
      if (st[c] !== UNKNOWN) return false;
      st[c] = CAPY;
      for (var i = 0; i < p.nbr[c].length; i++) {
        if (st[p.nbr[c][i]] === CAPY) return false;
        st[p.nbr[c][i]] = BLOCK;
      }
      return true;
    }
  }

  return {
    UNKNOWN: UNKNOWN, CAPY: CAPY, BLOCK: BLOCK, TECH: TECH,
    build: build, freshState: freshState, status: status, nextStep: nextStep, apply: apply,
    solve: solve, countSolutions: countSolutions, isComplete: isComplete, neighbors: neighbors
  };
});
