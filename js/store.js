/*
 * 저장. 모든 진행 상황은 이 기기의 localStorage에만 있다.
 * 같은 내용을 두 칸(주 저장, 예비 저장)에 번갈아 써서 하나가 깨져도 되살린다.
 */
(function (g, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory;
  else g.Store = factory(g);
})(typeof self !== 'undefined' ? self : this, function (g) {
  'use strict';
  var KEY = 'mongletang.save', BAK = 'mongletang.save.bak', VERSION = 1, MAX_RUNS = 6;
  var OLD = ['capytang.save', 'capytang.save.bak']; // 이름을 바꾸기 전(카피탕) 시안에서 하던 기록을 이어받는다
  var STAGES = 240, ITEMS = ['soap', 'invite', 'fan', 'towel'], MAX_ITEM = 999;

  function blank() {
    return {
      v: VERSION, seq: 0,
      stars: {},        // 스테이지 번호 → 남긴 수건 수(1~3)
      times: {},        // 스테이지 번호 → 최고 기록(초)
      daily: {},        // 'YYYY-MM-DD' → 남긴 수건 수
      hints: 5, friend: 0, seenFriends: [0],
      items: { soap: 2, invite: 2, fan: 2, towel: 2 }, // 힌트를 뺀 아이템. 처음에 맛보기로 둘씩
      bought: [],       // 이미 넣어 준 구매 [구매 토큰, 소비까지 끝났는지]. 같은 구매를 두 번 넣지 않기 위한 장부
      seen: {},         // 본 안내
      runs: {},         // 풀다 만 판
      opt: { sfx: true, wave: false, vibe: true, auto: true, pattern: false, timer: false, preview: false, lang: '' },
      ads: { clears: 0, best: 0, lastFull: 0, lastReward: 0, quietUntil: 0, freeDay: '', freeUsed: 0 }
    };
  }

  function num(v, lo, hi, d) { return typeof v === 'number' && isFinite(v) && v >= lo && v <= hi ? v : d; }

  // 손상되거나 손댄 값은 버리고 쓸 수 있는 값만 남긴다
  function sane(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw) || raw.v !== VERSION) return null;
    var b = blank(), k;
    b.seq = num(raw.seq, 0, 1e15, 0);
    for (k in (raw.stars || {})) if (+k >= 1 && +k <= STAGES && num(raw.stars[k], 1, 3, 0)) b.stars[+k] = Math.floor(raw.stars[k]);
    for (k in (raw.times || {})) if (b.stars[k] && num(raw.times[k], 0, 864000, -1) >= 0) b.times[k] = Math.floor(raw.times[k]);
    for (k in (raw.daily || {})) if (/^\d{4}-\d\d-\d\d$/.test(k) && num(raw.daily[k], 1, 3, 0)) b.daily[k] = Math.floor(raw.daily[k]);
    b.hints = Math.floor(num(raw.hints, 0, MAX_ITEM, 5));
    ITEMS.forEach(function (k) { if (raw.items) b.items[k] = Math.floor(num(raw.items[k], 0, MAX_ITEM, b.items[k])); });
    if (Array.isArray(raw.bought)) b.bought = raw.bought.filter(function (x) { return Array.isArray(x) && typeof x[0] === 'string' && x[0]; }).map(function (x) { return [x[0], !!x[1]]; });
    b.friend = Math.floor(num(raw.friend, 0, 99, 0));
    if (Array.isArray(raw.seenFriends)) b.seenFriends = raw.seenFriends.filter(function (x) { return num(x, 0, 99, -1) >= 0; });
    for (k in (raw.seen || {})) if (raw.seen[k] === true) b.seen[k] = true;
    for (k in b.opt) if (raw.opt && typeof raw.opt[k] === typeof b.opt[k]) b.opt[k] = raw.opt[k];
    if (['', 'ko', 'en'].indexOf(b.opt.lang) < 0) b.opt.lang = '';
    for (k in b.ads) if (raw.ads && typeof raw.ads[k] === typeof b.ads[k]) b.ads[k] = raw.ads[k];
    for (k in (raw.runs || {})) {
      var r = raw.runs[k];
      if (r && typeof r.cells === 'string' && /^[0-4]+$/.test(r.cells) && num(r.towels, 0, 3, -1) >= 0) {
        b.runs[k] = { cells: r.cells, towels: Math.floor(r.towels), revived: !!r.revived, ms: num(r.ms, 0, 864e5, 0), miss: Math.floor(num(r.miss, 0, 99, 0)), hints: Math.floor(num(r.hints, 0, 99, 0)), items: Math.floor(num(r.items, 0, 999, 0)), fan: Array.isArray(r.fan) ? r.fan.filter(function (x) { return num(x, 0, 19, -1) >= 0 && x % 1 === 0; }) : [], at: num(r.at, 0, 1e15, 0) };
      }
    }
    return b;
  }

  function read(key) { try { return sane(JSON.parse(g.localStorage.getItem(key))); } catch (e) { return null; } }

  function newer(a, b) { return a && b ? (b.seq > a.seq ? b : a) : a || b; }
  function drop(keys) { keys.forEach(function (k) { g.localStorage.removeItem(k); }); }
  var a = read(KEY), b = read(BAK), data, ok = true, old = !a && !b;
  data = newer(a, b) || newer(read(OLD[0]), read(OLD[1])) || blank();
  var recovered = !a && !!b;

  function save() {
    data.seq++;
    var keys = Object.keys(data.runs);
    if (keys.length > MAX_RUNS) keys.sort(function (x, y) { return data.runs[x].at - data.runs[y].at; }).slice(0, keys.length - MAX_RUNS).forEach(function (k) { delete data.runs[k]; });
    try { g.localStorage.setItem(data.seq % 2 ? KEY : BAK, JSON.stringify(data)); ok = true; if (old) { old = false; drop(OLD); } } catch (e) { ok = false; }
  }

  // 두 칸에 모두 쓴다. 산 물건은 한쪽 저장이 깨져도 남아야 한다
  function saveBoth() { save(); if (ok) save(); return ok; }

  // 진행 상황만 지운다. 돈을 주고 산 것일 수 있으므로 아이템과 구매 장부는 남긴다
  function reset() {
    var old = data; data = blank();
    data.seq = old.seq; data.items = old.items; data.bought = old.bought; data.hints = Math.max(data.hints, old.hints);
    saveBoth(); // 지우고 새로 쓰면 그 사이에 꺼졌을 때 산 물건을 잃는다. 두 칸을 곧바로 덮어쓴다
    try { drop(OLD); } catch (e) { ok = false; }
    return data;
  }

  return { get: function () { return data; }, save: save, saveBoth: saveBoth, reset: reset, ITEMS: ITEMS, MAX_ITEM: MAX_ITEM, working: function () { return ok; }, recovered: recovered, sane: sane, blank: blank, KEY: KEY, BAK: BAK };
});
