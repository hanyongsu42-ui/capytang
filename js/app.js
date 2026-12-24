/* 화면과 입력. 규칙은 game.js, 저장은 store.js, 광고는 ads.js에 있다 */
(function (g) {
  'use strict';
  var VERSION = '1.0.0';
  var $ = function (id) { return document.getElementById(id); };
  var t = function (k, v) { return I18n.t(k, v); };
  var S = Store.get(), STAGES = g.CAPY_STAGES, N_STAGE = STAGES.length;
  var native = !!(g.Capacitor && g.Capacitor.isNativePlatform && g.Capacitor.isNativePlatform());
  var QA = !native && /[?&]qa=1\b/.test(location.search);
  var screen = 'home', token = 0, run = null, tool = 'mark', sheetClose = null, sheetFrom = null, busy = false, mapScroll = null, resetTapFn = null;
  function resetTap() { if (resetTapFn) resetTapFn(); } // 두 번 톡 판정 초기화(단추를 누르면 '마지막 탭'을 잊는다)

  function plugin(name) { return native && g.capacitorExports && g.Capacitor.isPluginAvailable(name) ? g.capacitorExports.registerPlugin(name) : null; }
  var AppP = plugin('App'), HapticsP = plugin('Haptics'), ShareP = plugin('Share');

  function vibe(ms) {
    if (!S.opt.vibe) return;
    try { if (HapticsP) HapticsP.vibrate({ duration: ms }).catch(function () {}); else if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {}
  }
  function today() { return Game.localKey(new Date(g.CAPY_NOW ? g.CAPY_NOW() : Date.now())); }
  function clock(ms) { var s = Math.floor(ms / 1000), m = Math.floor(s / 60); return m + ':' + ('0' + s % 60).slice(-2); }

  /* ── 진행 상황에서 바로 계산하는 값들. 따로 저장하지 않아 어긋날 수 없다 ── */
  function nextStage() { for (var i = 1; i <= N_STAGE; i++) if (!S.stars[i]) return i; return 0; }
  function canPlay(id) { var nx = nextStage(); return QA || !nx || id <= nx; }
  function hasFriend(i) {
    if (i === 0) return true;
    if (i <= 24) return QA || !!S.stars[i * 10];
    return QA || Game.bestStreak(S.daily) >= Art.STREAKS[i - 25];
  }
  function friendName(i) { return Art.FRIENDS[i][I18n.code()]; }
  function newFriends() { return Art.FRIENDS.map(function (_, i) { return i; }).filter(function (i) { return hasFriend(i) && S.seenFriends.indexOf(i) < 0; }); }

  /* ── 화면 이동 ── */
  function go(name) {
    if (screen === 'play' && name !== 'play') { keep(); run = null; }
    token++; busy = false; closeSheet(true); toast('');
    screen = name;
    ['home', 'map', 'friends', 'daily', 'play'].forEach(function (s) { $(s).hidden = s !== name; });
    ({ home: drawHome, map: drawMap, friends: drawFriends, daily: drawDaily, play: function () {} })[name]();
  }
  function back() {
    if (Ads.busy() || busy) return true;
    if (!$('veil').hidden) { if (sheetClose) closeSheet(); return true; }
    if (screen === 'play') { leavePlay(); return true; }
    if (screen !== 'home') { go('home'); return true; }
    return false;
  }
  function leavePlay() { var d = run && run.kind === 'd'; go(d ? 'daily' : run && run.from === 'map' ? 'map' : 'home'); }

  function toast(msg) {
    clearTimeout(toast.id); $('toast').innerHTML = '';
    if (!msg) return;
    var p = document.createElement('p'); p.textContent = msg; $('toast').appendChild(p);
    toast.id = setTimeout(function () { $('toast').innerHTML = ''; }, 2600);
  }

  /* 안내창. acts: {이름: 함수}. close가 null이면 바깥을 눌러도 닫히지 않는다 */
  function sheet(html, acts, close) {
    resetTap();
    if ($('veil').hidden) sheetFrom = document.activeElement;
    var el = $('sheet'); el.innerHTML = html; el.scrollTop = 0;
    sheetClose = close === null ? null : (close || function () {});
    el.onclick = function (e) {
      var b = e.target.closest('[data-act]'); if (!b || busy) return;
      Sound.sfx('tap'); acts[b.getAttribute('data-act')](b);
    };
    $('veil').hidden = false; el.focus({ preventScroll: true });
  }
  function closeSheet(silent) {
    if ($('veil').hidden) return;
    $('veil').hidden = true; $('sheet').innerHTML = '';
    var f = sheetClose; sheetClose = null;
    if (!silent && f) f();
    if (sheetFrom && sheetFrom.isConnected && sheetFrom.focus) sheetFrom.focus({ preventScroll: true });
    sheetFrom = null;
  }

  /* 보상형 광고 하나. 받게 되면 give()를 부른다 */
  function reward(give) {
    if (busy) return; busy = true; var tk = token;
    Ads.reward().then(function (r) {
      busy = false;
      if (tk !== token) return;
      if (r === 'closed') return toast(t('adClosed'));
      if (r === 'none') return toast(t('adNone'));
      if (r === 'free' && Ads.active()) toast(t('adFree'));
      give();
    });
  }

  /* ── 첫 화면 ── */
  function scene() {
    var pals = [0, 1, 2].concat(Object.keys(Art.FRIENDS).map(Number).filter(hasFriend)).filter(function (i, k, a) { return i !== S.friend && a.indexOf(i) === k; });
    var last = pals.filter(hasFriend).slice(-2); if (last.length < 2) last = pals.slice(0, 2);
    function at(i, x, y, w) { return Art.capy(i, { cls: 'sc' }).replace('<svg ', '<svg x="' + x + '" y="' + y + '" width="' + w + '" height="' + w * 1.03 + '" '); }
    function ring(x, y, w) { return '<path d="M' + (x - w) + ' ' + y + 'q' + w + ' ' + w * 0.42 + ' ' + 2 * w + ' 0v' + w + 'h' + -2 * w + 'Z" fill="#3FA7BE"/><path d="M' + (x - w * 1.12) + ' ' + y + 'q' + w * 1.12 + ' ' + w * 0.5 + ' ' + w * 2.24 + ' 0" fill="none" stroke="#BDEBEF" stroke-width="5" stroke-linecap="round"/>'; }
    function yz(x, y, r) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="#FFB02E" stroke="#43281C" stroke-width="3"/><path d="M' + x + ' ' + (y - r) + 'q6-10 16-7-3 10-16 7Z" fill="#4E9A4B" stroke="#43281C" stroke-width="2.5"/><path d="M' + (x - r - 7) + ' ' + (y + r * 0.45) + 'q' + (r + 7) + ' 12 ' + (2 * r + 14) + ' 0v14h' + -(2 * r + 14) + 'Z" fill="#3FA7BE"/><path d="M' + (x - r - 7) + ' ' + (y + r * 0.45) + 'q' + (r + 7) + ' 12 ' + (2 * r + 14) + ' 0" fill="none" stroke="#BDEBEF" stroke-width="4" stroke-linecap="round"/>'; }
    return '<svg viewBox="0 0 390 844" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs><clipPath id="mu"><rect x="22" y="186" width="346" height="262" rx="16"/></clipPath><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F9C98A"/><stop offset="1" stop-color="#FBE9C6"/></linearGradient></defs>' +
      '<g clip-path="url(#mu)"><rect x="22" y="186" width="346" height="262" fill="url(#sky)"/><circle cx="286" cy="252" r="30" fill="#E9573F"/>' +
      '<path d="M22 372L96 276l36 40 52-82 62 92 40-38 82 84v110H22Z" fill="#7FA9B8"/><path d="M184 234l-24 38 14 8 10-9 12 12 12-10Z" fill="#fff"/><path d="M96 276l-15 20 11 5 8-6 9 5Z" fill="#fff"/>' +
      '<path d="M22 404q60-54 122-28t110-10 114 18v80H22Z" fill="#4E8D7A"/><path d="M22 432q90-34 180-10t166-12v60H22Z" fill="#2F6F62"/>' +
      '<g fill="#1F5148"><path d="M50 440V340h6v100Z"/><path d="M24 366q28-22 58 0-28 8-58 0ZM30 346q24-20 48 0-24 8-48 0ZM36 328q17-16 34 0-17 7-34 0Z"/></g><path d="M306 230h26M298 236h22M116 226h34M108 233h26" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".85"/></g>' +
      '<rect x="22" y="186" width="346" height="262" rx="16" fill="none" stroke="#FFFDF6" stroke-width="9"/>' +
      '<rect x="0" y="452" width="390" height="30" fill="#FFFDF6"/><path d="M0 482h390v362H0Z" fill="#3FA7BE"/><path d="M0 482h390v9H0Z" fill="#2B7F92" opacity=".55"/>' +
      '<g stroke="#7FD0DC" stroke-width="4" stroke-linecap="round" fill="none"><path d="M20 612q14-8 28 0t28 0M306 622q12-7 24 0t24 0M166 652q14-8 28 0t28 0M40 700q14-8 28 0t28 0M290 712q14-8 28 0t28 0M150 760q14-8 28 0t28 0"/></g>' +
      at(last[0], 18, 424, 86) + ring(61, 494, 41) + at(last[1], 292, 432, 78) + ring(331, 496, 37) +
      '<g class="float">' + at(S.friend, 100, 372, 190) + '</g>' + ring(195, 541, 92) + yz(76, 566, 13) + yz(322, 574, 15) + '</svg>';
  }
  function drawHome() {
    var nx = nextStage(), day = today(), k = Game.streak(S.daily, day), nf = newFriends().length;
    $('scene').innerHTML = scene();
    $('btn-play').textContent = !nx ? t('allDone') : t(S.runs['s' + nx] ? 'resume' : 'go', { n: nx });
    $('btn-daily').innerHTML = Art.ic('cal') + '<span><b>' + t('daily') + '</b><small>' + (k ? t('streak', { n: k }) : t('streak0')) + '</small></span><span class="go">' + t(S.daily[day] ? 'dailyDone' : 'dailyGo') + '</span>';
    $('btn-map').innerHTML = Art.ic('map') + t('map');
    $('btn-friends').innerHTML = Art.capy(S.friend) + t('friends') + (nf ? '<i class="dot"></i>' : '');
    $('btn-wave').innerHTML = Art.ic('wave'); $('btn-wave').setAttribute('aria-label', t('set_wave')); $('btn-wave').setAttribute('aria-pressed', S.opt.wave); $('btn-wave').classList.toggle('on', S.opt.wave);
    $('btn-settings').innerHTML = Art.ic('gear'); $('btn-settings').setAttribute('aria-label', t('settings'));
  }

  /* ── 지도 ── */
  function stars(k, no) { var h = ''; for (var i = 0; i < 3; i++) h += i < k ? Art.yuzu : no ? Art.yuzu.replace('class="yz"', 'class="yz no"') : ''; return h; }
  function drawMap() {
    var nx = nextStage(), done = Object.keys(S.stars).length, h = '';
    t('chapters').forEach(function (name, c) {
      var a = c * 20 + 1, open = canPlay(a);
      h += '<section class="bath' + (open ? '' : ' shut') + '"><h3>' + name + '<small>' + (open ? t('chapterRange', { a: a, b: a + 19 }) : t('chapterLocked', { n: a - 1 })) + '</small></h3>';
      if (open) {
        h += '<div class="nums" style="--w:' + ['#BFE3D6', '#FFDFA0', '#DCE8E6', '#CBE5B4', '#F9CDD4', '#FFD8A8', '#D6D3C8', '#CFCBEF', '#F7C9B0', '#C3E1F2', '#E6D9F2', '#FFDE7A'][c] + '">';
        for (var i = a; i < a + 20; i++) {
          var ok = canPlay(i), s = S.stars[i];
          h += '<button class="num' + (i === nx ? ' now' : '') + (s ? ' got' : '') + (ok ? '' : ' off') + (i % 10 ? '' : ' hot') + '" data-id="' + i + '"' + (ok ? '' : ' disabled') + ' aria-label="' + t('stageNo', { n: i }) + (i % 10 ? '' : ', ' + t('hot')) + '">' + i + (s ? '<i>' + stars(s) + '</i>' : '') + '</button>';
        }
        h += '</div>';
      }
      h += '</section>';
    });
    $('map-list').innerHTML = h; $('map-count').textContent = done + '/' + N_STAGE;
    var now = $('map-list').querySelector('.now');
    if (mapScroll !== null) $('map-list').scrollTop = mapScroll; else if (now) now.scrollIntoView({ block: 'center' });
    mapScroll = null;
  }

  /* ── 친구들 ── */
  function drawFriends() {
    var fresh = newFriends(), have = 0;
    $('friend-list').innerHTML = Art.FRIENDS.map(function (f, i) {
      var ok = hasFriend(i); if (ok) have++;
      return '<button class="pal' + (ok ? '' : ' off') + (i === S.friend ? ' on' : '') + '" data-i="' + i + '"' + (ok ? '' : ' disabled') + ' aria-pressed="' + (i === S.friend) + '">' + Art.capy(i, { awake: ok && (fresh.indexOf(i) >= 0 || i === S.friend) }) + '<span>' + (ok ? friendName(i) : i <= 24 ? t('friendLockStage', { n: i * 10 }) : t('friendLockStreak', { n: Art.STREAKS[i - 25] })) + '</span></button>';
    }).join('');
    $('friend-count').textContent = have + '/' + Art.FRIENDS.length;
    if (fresh.length) { S.seenFriends = S.seenFriends.concat(fresh); Store.save(); }
  }

  /* ── 오늘의 탕 ── */
  function drawDaily() {
    var day = today(), d0 = Game.dayNumber(day), a = day.split('-').map(Number), k = Game.streak(S.daily, day), done = S.daily[day];
    var first = Game.dayNumber(day.slice(0, 8) + '01'), len = new Date(Date.UTC(a[0], a[1], 0)).getUTCDate(), h = '';
    t('week').forEach(function (w) { h += '<span>' + w + '</span>'; });
    for (var i = 0; i < (first + 3) % 7; i++) h += '<em></em>';
    for (i = 0; i < len; i++) {
      var num = first + i, key = Game.dayKey(num), can = num <= d0 && num > d0 - 8 && !S.daily[key], cls = (S.daily[key] ? 'done' : '') + (num === d0 ? ' today' : '');
      h += can ? '<button class="' + cls + '" data-day="' + key + '">' + (i + 1) + '</button>' : '<em class="' + cls + '">' + (i + 1) + '</em>';
    }
    $('daily-streak').textContent = k ? t('streak', { n: k }) : '';
    $('daily-body').innerHTML = '<div class="panel"><div class="hero">' + Art.capy(S.friend, { awake: !done }) + '</div><p style="text-align:center">' + t('dailySub') + '</p>' +
      (done ? '<div class="yuzus">' + stars(done, true) + '</div>' : '') +
      '<button class="big-btn" data-day="' + day + '">' + (done ? t('again') : t('dailyGo')) + '</button></div>' +
      '<div class="panel"><h3>' + t('month', { y: a[0], m: a[1] }) + '</h3><div class="cal">' + h + '</div><p class="fine">' + t('dailyPast') + '</p></div>';
  }
  function askDaily(key) {
    if (key === today() || S.runs['d' + key]) return openBoard('d', key);
    sheet('<h2 id="sheet-title">' + t('dailyPastAsk', { d: key }) + '</h2><button class="plain-btn gold-btn" data-act="yes">' + (Ads.active() ? Art.ic('play') + t('dailyPastAd') : t('dailyPastFree')) + '</button><button class="plain-btn" data-act="no">' + t('close') + '</button>',
      { yes: function () { reward(function () { openBoard('d', key); }); }, no: function () { closeSheet(); } });
  }

  /* ── 규칙 카드 ── */
  function mini(lv, capys, marks, tags) {
    lv.s = capys; lv.y = lv.y || []; lv.b = lv.b || []; lv.big = lv.big || '';
    var d = Board.svg(lv), w = lv.n * 100, pad = tags ? 74 : 0;
    var fit = function (s) { return s ? s.replace('<svg ', '<svg width="' + w + '" height="' + w + '" ') : ''; };
    var h = '<svg class="mini" viewBox="' + -pad + ' ' + -pad + ' ' + (w + pad) + ' ' + (w + pad) + '" aria-hidden="true">' + fit(d.base);
    capys.forEach(function (q) { h += Art.capy(0).replace('<svg ', '<svg x="' + (q % lv.n * 100 + 8) + '" y="' + (((q / lv.n) | 0) * 100 + 6) + '" width="84" height="88" '); });
    (marks || []).forEach(function (q) { h += '<circle cx="' + (q % lv.n * 100 + 50) + '" cy="' + (((q / lv.n) | 0) * 100 + 50) + '" r="14" fill="#fff" stroke="#17403B" stroke-opacity=".5" stroke-width="4"/>'; });
    if (tags) tags.forEach(function (v, i) {
      var top = i < lv.n, x = top ? i * 100 + 50 : -38, y = top ? -22 : (i - lv.n) * 100 + 70;
      h += v < 0 ? Art.steam.replace('<svg ', '<svg x="' + (x - 34) + '" y="' + (y - 46) + '" width="68" height="52" ') : '<text x="' + x + '" y="' + y + '" text-anchor="middle" style="font:58px var(--round)" fill="#17403B">' + v + '</text>';
    });
    return h + fit(d.badge) + '</svg>';
  }
  var RULES = {
    bath: function () { return mini({ n: 3, z: 'aabcabccb' }, [0, 6, 8]); },
    gap: function () { return mini({ n: 3, z: 'aabcabccb' }, [4], [0, 1, 2, 3, 5, 6, 7, 8]); },
    line: function () { return mini({ n: 3, z: 'aabcabccb' }, [0, 6, 8], null, [2, 0, 1, 1, 0, 2]); },
    rock: function () { return mini({ n: 2, z: 'a#aa' }, [0]); },
    yuzu: function () { return mini({ n: 3, z: 'aabcabccb', y: [[4, 2]] }, [0, 8]); },
    steam: function () { return mini({ n: 2, z: 'abab' }, [2], null, [1, -1, 0, -1]); },
    bamboo: function () { return mini({ n: 2, z: 'abab', b: [[0, 1]] }, [1]); },
    big: function () { return mini({ n: 3, z: 'aaabaabba', big: 'a' }, [0, 8]); }
  };
  function ruleHtml(k) { var r = t('r_' + k); return '<div class="rule">' + RULES[k]() + '<div><h3>' + r[0] + '</h3><p>' + r[1] + '</p></div></div>'; }
  function showRules(keys, title, then) {
    var note = title === t('ruleTitle') ? '<p class="rule-note">' + t('undoNote') + '</p>' : '';
    sheet('<h2 id="sheet-title">' + title + '</h2>' + keys.map(ruleHtml).join('') + note + '<button class="big-btn" data-act="ok">' + t('ok') + '</button>', { ok: function () { closeSheet(); } }, then);
  }
  function cluesIn(lv) {
    var k = ['bath', 'gap', 'line'];
    if (lv.z.indexOf('#') >= 0) k.push('rock');
    if (lv.y.length) k.push('yuzu');
    if (lv.r.concat(lv.c).indexOf(-1) >= 0) k.push('steam');
    if (lv.b.length) k.push('bamboo');
    if (lv.big) k.push('big');
    return k;
  }

  /* ── 한 판 ── */
  function openBoard(kind, id, from) {
    var lv = Game.unpack(kind === 's' ? STAGES[id - 1] : g.CAPY_DAILY[Game.dailyIndex(id)]);
    if (from === 'map') mapScroll = $('map-list').scrollTop;
    var saved = S.runs[kind + id];
    go('play');
    run = { kind: kind, id: id, key: kind + id, lv: lv, from: from, g: Game.create(lv, saved, S.opt.auto), hint: null, tk: token };
    setTool('mark', true); buildBoard(); paint(); say('');
    var clues = cluesIn(lv), fresh = clues.filter(function (k) { return !S.seen[k]; });
    if (fresh.length) {
      fresh.forEach(function (k) { S.seen[k] = true; }); Store.save();
      showRules(fresh, fresh.length > 2 ? t('ruleTitle') : t('newClue'), coach);
    } else coach();
  }
  function coach() { // 처음 세 판은 옆에서 한마디씩 거든다
    if (!run || run.kind !== 's' || S.stars[run.id] || run.g.phase !== 'play') return;
    if (run.id === 1) {
      var h = run.g.hint(); if (!h) return;
      showHint(h, t(run.g.count() ? 't2' : 't1'), true);
    } else if (run.id === 3 && !run.g.touched()) say(t('t3'));
  }

  function buildBoard() {
    var lv = run.lv, n = lv.n, art = Board.svg(lv, { pattern: S.opt.pattern }), h = '', i;
    run.col = art.col;
    function tag(v, side, k) { return '<div class="tag" data-u="' + side + k + '">' + (v < 0 ? Art.steam : '<b>' + v + '</b>') + '</div>'; }
    for (i = 0; i < n * n; i++) h += '<div class="cell" role="gridcell" data-q="' + i + '" tabindex="' + (i ? -1 : 0) + '"></div>';
    $('board').className = n >= 7 ? 'dense' : '';
    $('play').classList.toggle('dense', n >= 7);
    $('board').innerHTML = '<div class="grid-area" style="--n:' + n + '"><div class="tags top" aria-hidden="true">' + lv.c.map(function (v, k) { return tag(v, 'col', k); }).join('') + '</div><div class="tags side" aria-hidden="true">' + lv.r.map(function (v, k) { return tag(v, 'row', k); }).join('') + '</div>' +
      art.base + '<div id="cells" role="grid" aria-label="' + t('board') + '">' + h + '</div>' + art.badge + '</div>';
    run.els = Array.prototype.slice.call($('cells').children);
    run.tags = {}; $('board').querySelectorAll('.tag').forEach(function (e) { run.tags[e.getAttribute('data-u')] = e; });
    $('play-title').innerHTML = run.kind === 's' ? t('stageNo', { n: run.id }) + '<small>' + (run.id % 10 ? t('chapters')[Math.floor((run.id - 1) / 20)] : t('hot')) + '</small>' : t('daily') + '<small>' + run.id + '</small>';
    fit(); bindBoard();
  }
  function fit() {
    if (!run) return;
    var st = $('stage'), n = run.lv.n, w = st.clientWidth - 18, h = st.clientHeight - 24;
    if (w <= 0 || h <= 0) return;
    var board = $('board'), c, g;
    if (n >= 7) { // 큰 판: 판 안팎 여백을 줄여 칸을 키운다 (#board.dense, #play.dense)
      var side = Math.min(st.clientWidth, st.clientHeight) - 10 - 2;
      for (c = 86; c > 12; c--) {
        g = Math.min(40, Math.max(24, Math.round(c * 0.62)));
        if (g + c * n <= side) break;
      }
    } else {
      c = Math.min(w / (n + 0.72), h / (n + 0.72), 86); c = Math.floor(c);
      g = Math.min(40, Math.max(24, Math.floor(Math.min(w, h) - c * n), Math.floor(c * 0.6)));
    }
    board.style.setProperty('--c', c + 'px');
    board.style.setProperty('--g', g + 'px');
  }

  function cellLabel(q) {
    var n = run.lv.n, r = ((q / n) | 0) + 1, c = q % n + 1, z = run.lv.z[q];
    if (z === '#') return t('cellRock', { r: r, c: c });
    var y = run.lv.y.filter(function (v) { return v[0] === q; })[0];
    if (y) return t('cellYuzu', { r: r, c: c, n: y[1] });
    var v = run.g.cells[q];
    return t('cell', { r: r, c: c, b: bathName(z) }) + ', ' + t(v === Game.CAPY ? 'sCapy' : v === Game.EMPTY ? 'sEmpty' : 'sMark');
  }
  function bathName(ch) { return Art.BATHS[run.col[ch]][I18n.code()]; }

  /* 상태 → 화면. 언제 불러도 같은 결과가 나오게 전부 다시 맞춘다 */
  function paint(entered) {
    var G = run.g, h = run.hint, i;
    run.els.forEach(function (e, q) {
      var v = G.cells[q], cls = 'cell' + (v === Game.CAPY ? ' c' : v === Game.MARK ? ' m' : v === Game.LOCK ? ' k' : v === Game.WRONG ? ' x' : '');
      if (h) { if (h.focus.indexOf(q) >= 0) cls += ' glow'; else if (h.units.some(function (u) { return G.p.units[u].mask[q]; })) cls += ' lit'; }
      if (entered && entered.indexOf(q) >= 0) cls += ' in';
      if (e.className !== cls) e.className = cls;
      if (v === Game.CAPY) { if (!e.firstChild) e.innerHTML = Art.capy(S.friend); } else if (e.firstChild) e.innerHTML = '';
      e.setAttribute('aria-label', cellLabel(q));
    });
    G.p.units.forEach(function (u, ui) {
      if (u.type !== 'row' && u.type !== 'col') return;
      var e = run.tags[u.type + u.key];
      e.classList.toggle('done', G.placedIn(u) === u.need);
      e.classList.toggle('lit', !!h && h.units.indexOf(ui) >= 0);
    });
    var tw = ''; for (i = 0; i < 3; i++) tw += i < G.towels ? Art.towel : Art.towel.replace('class="towel"', 'class="towel gone"');
    $('towels').innerHTML = tw; $('towels').setAttribute('aria-label', G.towels + '/3');
    $('left').textContent = t('left', { a: G.count(), b: G.total });
    $('btn-undo').disabled = !G.canUndo() || G.phase !== 'play';
    $('btn-hint').disabled = G.phase !== 'play';
    $('btn-hint').querySelector('.cnt').textContent = S.hints || '+';
    tick();
  }
  function tick() { if (run) $('clock').textContent = S.opt.timer || run.kind === 'd' ? clock(run.g.ms) : ''; }

  function say(msg, btn, act) {
    var b = $('say-do');
    $('say').classList.toggle('on', !!msg);
    $('say-text').textContent = msg || t(tool === 'mark' ? 'howMark' : 'howCapy');
    b.hidden = !btn; b.textContent = btn || ''; b.onclick = act || null;
  }
  function setTool(x, quiet) {
    resetTap(); tool = x;
    $('tool-mark').setAttribute('aria-pressed', x === 'mark'); $('tool-capy').setAttribute('aria-pressed', x === 'capy');
    if (!quiet && run && !run.hint) say('');
  }

  function keep() { // 풀던 판 저장
    if (!run) return;
    if (run.g.phase === 'play' && run.g.touched()) S.runs[run.key] = run.g.serialize(Date.now()); else delete S.runs[run.key];
    Store.save();
  }
  function clearHint() { if (run.hint) { run.hint = null; say(''); } }
  function nudge(q, msg) { var e = run.els[q]; e.classList.remove('no'); void e.offsetWidth; e.classList.add('no'); if (msg) say(msg); }

  function mark(cells, on, same) {
    var ch = run.g.setMarks(cells, on, same);
    if (!ch.length) return;
    clearHint(); say(''); Sound.sfx(on ? 'mark' : 'unmark'); paint(); keep();
  }

  function enter(q) {
    var G = run.g, r = G.place(q);
    if (r.type === 'noop') return;
    if (r.type === 'fixed') return nudge(q, t(run.lv.z[q] === '#' ? 'rockCell' : 'yuzuCell'));
    if (r.type === 'locked') return nudge(q, t('lockedCell'));
    clearHint();
    if (r.type === 'ok') {
      Sound.sfx('enter', G.count() - 1); vibe(14); say(''); paint([q]); keep();
      if (r.won) win(); else coach();
      return;
    }
    Sound.sfx('wrong'); vibe(60); paint(); nudge(q);
    say(r.near ? t('wrongNear') : r.unit ? t('wrongFull', { u: unitName(r.unit) }) : t('wrongPlain'));
    keep();
    if (r.lost) { var tk = token; setTimeout(function () { if (tk === token && run && run.g.phase === 'lost') lose(); }, 700); }
  }

  /* ── 입력: 손가락 하나만 따라간다. 한 번 누르기, 두 번 누르기, 쓸기 ── */
  function bindBoard() {
    var el = $('cells'), n = run.lv.n, act = null, last = null, R = run;
    function at(e) {
      var b = el.getBoundingClientRect(), x = Math.floor((e.clientX - b.left) / b.width * n), y = Math.floor((e.clientY - b.top) / b.height * n);
      return x < 0 || y < 0 || x >= n || y >= n ? -1 : y * n + x;
    }
    function live() { return run === R && R.g.phase === 'play' && !busy && $('veil').hidden && !Ads.busy(); }
    el.addEventListener('pointerdown', function (e) {
      if (act || !live() || (e.pointerType === 'mouse' && e.button !== 0)) return;
      var q = at(e); if (q < 0) return;
      act = { id: e.pointerId, q: q, x: e.clientX, y: e.clientY, moved: false, on: null, stroke: false };
      try { el.setPointerCapture(e.pointerId); } catch (x) {}
    });
    el.addEventListener('pointermove', function (e) {
      if (!act || e.pointerId !== act.id) return;
      if (!live()) { act = null; return; }
      var steps = Math.max(1, Math.ceil(Math.max(Math.abs(e.clientX - act.x), Math.abs(e.clientY - act.y)) / 8)), cells = [];
      for (var i = 1; i <= steps; i++) { // 빠르게 쓸어도 칸을 건너뛰지 않게 사이를 채운다
        var q = at({ clientX: act.x + (e.clientX - act.x) * i / steps, clientY: act.y + (e.clientY - act.y) * i / steps });
        if (q >= 0 && cells.indexOf(q) < 0) cells.push(q);
      }
      act.x = e.clientX; act.y = e.clientY;
      if (!act.moved && cells.some(function (q) { return q !== act.q; })) {
        act.moved = true; last = null;
        var v = R.g.cells[act.q]; act.on = tool === 'mark' ? v !== Game.MARK : null;
        cells.unshift(act.q);
      }
      if (act.moved && act.on !== null) { var had = R.g.canUndo() && act.stroke; var before = R.g.serialize().cells; mark(cells, act.on, had); if (R.g.serialize().cells !== before) act.stroke = true; }
    });
    function up(e) {
      if (!act || e.pointerId !== act.id) return;
      var a = act; act = null;
      if (e.type !== 'pointerup' || a.moved || !live()) return;
      tap(a.q, e.timeStamp);
    }
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('lostpointercapture', up);
    el.addEventListener('contextmenu', function (e) { e.preventDefault(); });

    function tap(q, time) {
      focusCell(q);
      var v = R.g.cells[q];
      if (v === Game.CAPY) { last = null; return; }
      if (tool === 'capy' || R.g.p.fixed[q] || v === Game.LOCK || v === Game.WRONG) { last = null; return enter(q); }
      if (last && last.q === q && time - last.time < 360) {
        R.g.setMarks([q], false); R.g.dropLast(); if (last.was === Game.EMPTY) R.g.dropLast(); // 첫 번째 누름의 거품을 없던 일로
        last = null; return enter(q);
      }
      last = { q: q, time: time, was: v };
      mark([q], v === Game.EMPTY);
    }
    resetTapFn = function () { last = null; }; // 단추·안내창을 누르면 두 번 톡 판정을 처음부터
    function focusCell(q) { R.els.forEach(function (c, i) { c.tabIndex = i === q ? 0 : -1; }); }
    el.addEventListener('keydown', function (e) {
      var q = R.els.indexOf(document.activeElement); if (q < 0) return;
      var mv = { ArrowUp: q >= n ? -n : 0, ArrowDown: q < n * n - n ? n : 0, ArrowLeft: q % n ? -1 : 0, ArrowRight: q % n < n - 1 ? 1 : 0 }[e.key];
      if (mv !== undefined) { focusCell(q + mv); R.els[q + mv].focus(); e.preventDefault(); return; }
      if (!live() || e.repeat) return;
      if (e.key === ' ') { e.preventDefault(); if (R.g.cells[q] === Game.EMPTY || R.g.cells[q] === Game.MARK) mark([q], R.g.cells[q] === Game.EMPTY); }
      if (e.key === 'Enter') { e.preventDefault(); enter(q); }
    });
  }

  /* ── 힌트 ── */
  function unitName(u) {
    if (u.type === 'bath') return t('u_bath', { c: bathName(u.key) });
    if (u.type === 'row' || u.type === 'col') return t('u_' + u.type, { n: u.key + 1 });
    return u.type === 'yuzu' ? t('u_yuzu', { n: u.need }) : t('u_bamboo');
  }
  function hintText(h) {
    var U = h.units.map(function (i) { return unitName(run.g.p.units[i]); }), v = { u: U[0], a: U[0], b: U[1] };
    if (h.tech === 'pack') return t(h.place.length ? 'h_packP' : 'h_packB', v);
    if (h.tech === 'subset') return t(h.place.length ? 'h_subsetP' : 'h_subsetB', v);
    return t('h_' + h.tech.replace(/[23]$/, ''), v);
  }
  function showHint(h, text, free) {
    run.hint = h; paint();
    say(text || hintText(h), free ? '' : t('apply'), function () {
      if (!run || run.g.phase !== 'play' || run.hint !== h) return;
      var r = run.g.applyHint(h); clearHint();
      if (r.placed.length) { Sound.sfx('enter', run.g.count() - 1); vibe(14); } else Sound.sfx('mark');
      paint(r.placed); keep();
      if (r.won) win();
    });
  }
  function hint() {
    if (!run || run.g.phase !== 'play' || busy) return;
    var sig = run.g.serialize().cells;
    if (run.paid && run.paid.sig === sig) return showHint(run.paid.h); // 같은 상황에서 다시 누르면 공짜
    if (S.hints <= 0) return noHints();
    var h = run.g.hint(); if (!h) return;
    S.hints--; run.g.hintsUsed++; run.paid = { sig: sig, h: h };
    Sound.sfx('hint'); showHint(h); keep();
  }
  function noHints() {
    var ad = Ads.active();
    sheet('<div class="hero">' + Art.milk.replace('class="ic-milk"', '') + '</div><h2 id="sheet-title">' + t('hintEmpty') + '</h2><p>' + t(ad ? 'hintEmptyBody' : 'hintEmptyBodyFree') + '</p><button class="plain-btn gold-btn" data-act="get">' + (ad ? Art.ic('play') + t('hintAd') : t('hintFree')) + '</button><button class="plain-btn" data-act="no">' + t('close') + '</button>',
      { get: function () { reward(function () { S.hints = Math.min(99, S.hints + 2); Store.save(); closeSheet(); if (run) paint(); }); }, no: function () { closeSheet(); } });
  }

  /* ── 끝났을 때 ── */
  function win() {
    var R = run, G = R.g, tk = token, k = 0;
    // 보상과 기록은 연출보다 먼저 저장한다. 도중에 앱이 꺼져도 잃지 않는다
    var gain = [], had = S.hints, sec = Math.floor(G.ms / 1000), before = newFriends().length, best = false, first;
    if (R.kind === 's') {
      first = !S.stars[R.id];
      best = !first && S.times[R.id] !== undefined && sec < S.times[R.id];
      S.stars[R.id] = Math.max(S.stars[R.id] || 0, G.towels);
      S.times[R.id] = S.times[R.id] === undefined ? sec : Math.min(S.times[R.id], sec);
      if (first && R.id % 5 === 0) S.hints = Math.min(99, S.hints + 1);
    } else {
      first = !S.daily[R.id];
      S.daily[R.id] = Math.max(S.daily[R.id] || 0, G.towels);
      if (first) S.hints = Math.min(99, S.hints + 1);
    }
    delete S.runs[R.key]; Store.save();
    var nf = newFriends(), pal = nf.length > before ? nf[nf.length - 1] : -1;
    if (S.hints > had) gain.push(t('gotHint', { n: S.hints - had }));

    var order = G.cells.reduce(function (a, v, q) { if (v === Game.CAPY) a.push(q); return a; }, []);
    R.els.forEach(function (e, q) { e.style.setProperty('--k', order.indexOf(q) >= 0 ? order.indexOf(q) : ((q / G.n) | 0) + q % G.n); });
    say(''); $('say-text').textContent = '';
    after(350, function () {
      $('board').classList.add('won');
      order.forEach(function (_, i) { after(i * 90, function () { Sound.sfx('note', i); }); });
      for (; k < 7; k++) { var s = document.createElement('i'); s.className = 'steam'; s.style.left = 6 + k * 12 + '%'; s.style.animationDelay = k % 3 * 0.18 + 's'; $('board').appendChild(s); }
      after(order.length * 90 + 500, function () { Sound.sfx('win'); vibe(30); });
      after(order.length * 90 + 1300, function () {
        Ads.afterClear(R.kind === 's' ? R.id : null).then(function () { if (tk === token) result(R, { first: first, best: best, gain: gain, pal: pal, sec: sec }); });
      });
    });
    function after(ms, f) { setTimeout(function () { if (tk === token) f(); }, ms); }
  }

  function result(R, x) {
    var G = R.g, nx = R.kind === 's' ? (R.id < N_STAGE ? R.id + 1 : 0) : 0, titles = t('winTitles');
    var quiet = Ads.active() ? (Ads.quietLeft() ? '<p class="quiet-note">' + t('quietOn', { n: Ads.quietLeft() }) + '</p>' : '<button class="plain-btn" data-act="quiet">' + Art.ic('play') + t('quiet') + '</button>') : '';
    sheet('<div class="yuzus">' + stars(G.towels, true) + '</div><h2 id="sheet-title">' + titles[(R.kind === 's' ? R.id : Game.dayNumber(R.id)) % titles.length] + '</h2>' +
      '<div class="facts"><span>' + t('winTime', { t: clock(G.ms) }) + '</span>' + (x.best ? '<span class="new">' + t('best') + '</span>' : '') + (G.miss ? '' : '<span>' + t('perfect') + '</span>') + x.gain.map(function (s) { return '<span class="new">' + s + '</span>'; }).join('') + '</div>' +
      (x.pal >= 0 ? '<div class="hero">' + Art.capy(x.pal, { awake: true }) + '</div><p><b>' + t('newFriend', { n: friendName(x.pal) }) + '</b></p>' : '') +
      (nx ? '<button class="big-btn" data-act="next">' + t('next') + '</button>' : '') +
      (R.kind === 'd' ? '<button class="big-btn" data-act="share">' + Art.ic('share') + t('share') + '</button>' : '') + quiet +
      '<button class="plain-btn" data-act="out">' + t(R.kind === 'd' ? 'close' : 'toMap') + '</button>', {
        next: function () { openBoard('s', nx, R.from); },
        out: function () { go(R.kind === 'd' ? 'daily' : 'map'); },
        share: function () { share(R); },
        quiet: function (b) { reward(function () { Ads.quiet(); var p = document.createElement('p'); p.className = 'quiet-note'; p.textContent = t('quietOn', { n: Ads.quietLeft() }); b.replaceWith(p); }); }
      }, null);
  }

  function lose() {
    var G = run.g, can = !G.revived; Sound.sfx('lose');
    sheet('<div class="hero">' + Art.capy(S.friend, { awake: true }) + '</div><h2 id="sheet-title">' + t('loseTitle') + '</h2><p>' + t(can ? 'loseBody' : 'loseBody2') + '</p>' +
      (can ? '<button class="plain-btn gold-btn" data-act="revive">' + (Ads.active() ? Art.ic('play') + t('revive') : t('reviveFree')) + '</button>' : '') +
      '<button class="big-btn" data-act="again">' + t('again') + '</button><button class="plain-btn" data-act="out">' + t(run.kind === 'd' ? 'close' : 'toMap') + '</button>', {
        revive: function () { reward(function () { if (run && run.g.revive()) { closeSheet(); paint(); say(t('revived')); keep(); } }); },
        again: function () { restart(); },
        out: function () { go(run.kind === 'd' ? 'daily' : 'map'); }
      }, null);
  }
  function restart() { var r = run; run = null; delete S.runs[r.key]; Store.save(); openBoard(r.kind, r.id, r.from); }

  function share(R) {
    var yz = ''; for (var i = 0; i < 3; i++) yz += i < R.g.towels ? '🟡' : '⚪';
    var text = t('sharePlay', { d: R.id }) + '\n' + yz + ' ' + clock(R.g.ms) + (/^https/.test(location.protocol) && !native && !/claude/.test(location.hostname) ? '\n' + location.origin + location.pathname : '');
    var copy = function () { (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(function () { toast(t('copied')); }, function () { toast(t('copyFail')); }); };
    if (ShareP) return ShareP.share({ text: text }).catch(function () {});
    if (navigator.share) return navigator.share({ text: text }).catch(function (e) { if (!e || e.name !== 'AbortError') copy(); });
    copy();
  }

  /* ── 설정 ── */
  function settings() {
    var o = S.opt, row = function (k) { return '<button class="opt" role="switch" aria-checked="' + o[k] + '" data-act="opt" data-k="' + k + '">' + t('set_' + k) + '<i></i></button>'; };
    sheet('<h2 id="sheet-title">' + t('settings') + '</h2>' + (Store.working() ? '' : '<p class="danger">' + t('noSave') + '</p>') +
      '<div class="opts">' + ['sfx', 'wave', 'vibe', 'auto', 'pattern', 'timer'].map(row).join('') + '</div>' +
      '<div class="langs" role="group" aria-label="' + t('set_lang') + '"><button class="plain-btn" data-act="lang" data-l="ko" aria-pressed="' + (I18n.code() === 'ko') + '">한국어</button><button class="plain-btn" data-act="lang" data-l="en" aria-pressed="' + (I18n.code() === 'en') + '">English</button></div>' +
      (Ads.active() ? (Ads.quietLeft() ? '<p class="quiet-note">' + t('quietOn', { n: Ads.quietLeft() }) + '</p>' : '<button class="plain-btn gold-btn" data-act="quiet">' + Art.ic('play') + t('quiet') + '</button><p class="fine">' + t('quietSub') + '</p>') : '') +
      '<div class="langs"><button class="plain-btn" data-act="rules">' + t('rules') + '</button><button class="plain-btn" data-act="policy">' + t('policy') + '</button></div>' +
      (Ads.provider() === 'native' ? '<button class="plain-btn" data-act="privacy">' + t('privacy') + '</button>' : '') +
      '<button class="plain-btn danger" data-act="reset">' + t('reset') + '</button><p class="fine">' + t('version', { v: VERSION }) + '</p><button class="big-btn" data-act="ok">' + t('close') + '</button>', {
        opt: function (b) {
          var k = b.getAttribute('data-k'); o[k] = !o[k]; b.setAttribute('aria-checked', o[k]); Store.save();
          Sound.setSfx(o.sfx); if (k === 'wave') Sound.setWave(o.wave); if (k === 'vibe') vibe(30);
          if (screen === 'home') drawHome();
        },
        lang: function (b) { o.lang = b.getAttribute('data-l'); Store.save(); language(); drawHome(); settings(); },
        quiet: function () { reward(function () { Ads.quiet(); settings(); }); },
        rules: function () { showRules(Object.keys(RULES), t('ruleTitle')); },
        privacy: function () { Ads.privacyOptions().catch(function () {}); },
        policy: function () { sheet('<h2 id="sheet-title">' + t('policy') + '</h2><p>' + t('policyBody') + '</p><p>' + t('policyAds') + '</p><p class="fine">' + t('policyFont') + '</p><button class="big-btn" data-act="ok">' + t('close') + '</button>', { ok: settings }); },
        reset: function () {
          sheet('<h2 id="sheet-title">' + t('reset') + '</h2><p>' + t('resetAsk') + '</p><button class="big-btn" data-act="yes">' + t('resetYes') + '</button><button class="plain-btn" data-act="no">' + t('cancel') + '</button>',
            { yes: function () { S = Store.reset(); Ads.init(S.ads, Store.save, adHooks); apply(); go('home'); }, no: function () { closeSheet(); } });
        },
        ok: function () { closeSheet(); }
      });
  }
  function language() {
    I18n.set(S.opt.lang); document.documentElement.lang = I18n.code(); document.title = t('title');
    document.querySelectorAll('[data-t]').forEach(function (e) { e.textContent = t(e.getAttribute('data-t')); });
    document.querySelectorAll('[data-go], #btn-leave').forEach(function (e) { e.innerHTML = Art.ic('back'); e.setAttribute('aria-label', t('back')); });
    $('btn-rules').setAttribute('aria-label', t('rules'));
    $('btn-undo').innerHTML = Art.ic('undo') + t('undo');
    $('btn-hint').innerHTML = Art.milk + t('hint') + '<span class="cnt"></span>';
    $('tool-mark').innerHTML = '<span class="foam"></span>' + t('toolMark');
    $('tool-capy').innerHTML = Art.capy(0) + t('toolCapy');
  }
  function apply() { language(); Sound.setSfx(S.opt.sfx); Sound.setWave(S.opt.wave); }
  var adHooks = { pause: function () { Sound.hold(true); keep(); }, resume: function () { Sound.hold(document.hidden); } };

  /* ── 시작 ── */
  function click(id, f) { $(id).addEventListener('click', function (e) { if (busy) return; Sound.sfx('tap'); f(e); }); }
  function pick(id, sel, f) { $(id).addEventListener('click', function (e) { var b = e.target.closest(sel); if (!b || b.disabled || busy) return; Sound.sfx('tap'); f(b); }); }
  click('btn-play', function () { var nx = nextStage(); if (nx) openBoard('s', nx, 'home'); else go('map'); });
  click('btn-daily', function () { go('daily'); }); click('btn-map', function () { go('map'); }); click('btn-friends', function () { go('friends'); });
  click('btn-settings', settings);
  click('btn-wave', function () { S.opt.wave = !S.opt.wave; Sound.setWave(S.opt.wave); Store.save(); drawHome(); });
  click('btn-leave', leavePlay); click('btn-rules', function () { if (run) showRules(cluesIn(run.lv), t('ruleTitle')); });
  click('btn-undo', function () { resetTap(); if (run && run.g.undo().length) { clearHint(); say(''); paint(); keep(); } });
  click('btn-hint', function () { resetTap(); hint(); }); click('tool-mark', function () { setTool('mark'); }); click('tool-capy', function () { setTool('capy'); });
  document.querySelectorAll('[data-go]').forEach(function (b) { b.addEventListener('click', function () { if (busy) return; Sound.sfx('tap'); go(b.getAttribute('data-go')); }); });
  pick('map-list', '[data-id]', function (b) { openBoard('s', +b.getAttribute('data-id'), 'map'); });
  pick('friend-list', '[data-i]', function (b) { S.friend = +b.getAttribute('data-i'); Store.save(); drawFriends(); toast(t('friendPick', { n: friendName(S.friend) })); });
  pick('daily-body', '[data-day]', function (b) { askDaily(b.getAttribute('data-day')); });
  $('veil').addEventListener('click', function (e) { if (e.target === $('veil') && sheetClose && !busy) closeSheet(); });
  document.addEventListener('pointerdown', function (e) { Sound.unlock(); }, { capture: true });
  function onButtonPress(e) { // 판 밖의 어떤 단추를 눌러도 두 번 톡 판정을 잊는다
    var b = e.target && e.target.closest && e.target.closest('button');
    if (b && !b.closest('#cells')) resetTap();
  }
  document.addEventListener('pointerdown', onButtonPress, { capture: true });
  document.addEventListener('click', onButtonPress, { capture: true });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { back(); return; }
    if (e.key === 'Tab' && !$('veil').hidden) { // 안내창 안에서만 초점이 돈다
      var f = $('sheet').querySelectorAll('button'); if (!f.length) return;
      var a = document.activeElement, first = f[0], last = f[f.length - 1];
      if (e.shiftKey && (a === first || a === $('sheet'))) { last.focus(); e.preventDefault(); } else if (!e.shiftKey && a === last) { first.focus(); e.preventDefault(); }
    }
    if (screen !== 'play' || !$('veil').hidden || busy || e.ctrlKey || e.metaKey) return;
    if (e.key === 'z') $('btn-undo').click(); if (e.key === 'h') $('btn-hint').click(); if (e.key === 'c') setTool(tool === 'mark' ? 'capy' : 'mark');
  });

  var lastTick = Date.now();
  setInterval(function () { // 화면이 켜져 있고 실제로 푸는 동안만 시간을 잰다
    var now = Date.now(), d = Math.min(now - lastTick, 1500); lastTick = now;
    if (run && run.g.phase === 'play' && !document.hidden && $('veil').hidden && !Ads.busy()) { run.g.ms += d; tick(); }
  }, 500);
  document.addEventListener('visibilitychange', function () {
    Sound.hold(document.hidden || Ads.busy());
    if (document.hidden) { keep(); return; }
    var other = [Store.KEY, Store.BAK].some(function (k) { try { return JSON.parse(localStorage.getItem(k)).seq > S.seq; } catch (e) { return false; } });
    if (other && !Ads.busy()) return location.reload(); // 다른 탭에서 더 진행했으면 그쪽을 따른다
    if (screen === 'home') drawHome(); else if (screen === 'daily' && $('veil').hidden) drawDaily();
  });
  g.addEventListener('pagehide', keep);
  g.addEventListener('resize', fit);
  if (g.ResizeObserver) new ResizeObserver(fit).observe($('stage'));
  if (AppP) AppP.addListener('backButton', function () { if (!back()) AppP.exitApp(); });

  apply(); Ads.init(S.ads, Store.save, adHooks);
  go('home');
  if (Store.recovered) toast(t('recovered')); else { Store.save(); if (!Store.working()) toast(t('noSave')); }
  if (QA) g.CapyQA = { state: function () { return S; }, run: function () { return run; }, open: openBoard, screen: function () { return screen; } };
  if (!native && 'serviceWorker' in navigator && (location.protocol === 'https:' || /^(localhost|127\.0\.0\.1)$/.test(location.hostname))) {
    try { navigator.serviceWorker.register('sw.js').catch(function () {}); } catch (e) {}
  }
})(self);
