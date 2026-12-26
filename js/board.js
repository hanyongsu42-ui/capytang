/* 퍼즐판의 움직이지 않는 부분(탕, 바위, 유자, 대나무)을 SVG 한 장으로 그린다 */
(function (g, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./art.js'), require('./engine.js'));
  else g.Board = factory(g.Art, g.MongleEngine);
})(typeof self !== 'undefined' ? self : this, function (Art, E) {
  'use strict';
  function rgb(h) { return [1, 3, 5].map(function (i) { return parseInt(h.substr(i, 2), 16); }); }
  function dist(a, b) { // 사람 눈에 가까운 색 거리(redmean)
    a = rgb(a); b = rgb(b); var m = (a[0] + b[0]) / 2, r = a[0] - b[0], gg = a[1] - b[1], bb = a[2] - b[2];
    return Math.sqrt((2 + m / 256) * r * r + 4 * gg * gg + (2 + (255 - m) / 256) * bb * bb);
  }

  /* 탕마다 다른 색을 주되, 맞닿은 탕끼리 되도록 멀리 떨어진 색을 고른다 */
  function colors(lv) {
    var n = lv.n, near = {}, order = [], pick = {}, used = {};
    for (var i = 0; i < n * n; i++) {
      var ch = lv.z[i]; if (ch === '#') continue;
      if (!near[ch]) { near[ch] = {}; order.push(ch); }
      [i % n < n - 1 ? i + 1 : -1, i + n].forEach(function (q) {
        var o = lv.z[q]; if (q < 0 || !o || o === '#' || o === ch) return;
        near[ch][o] = 1; (near[o] = near[o] || (order.push(o), {}))[ch] = 1;
      });
    }
    order.sort(function (a, b) { return Object.keys(near[b]).length - Object.keys(near[a]).length || (a < b ? -1 : 1); });
    order.forEach(function (ch, k) {
      var best = -1, bs = -1;
      Art.BATHS.forEach(function (c, ci) {
        if (used[ci]) return;
        var d = 999;
        Object.keys(near[ch]).forEach(function (o) { if (pick[o] !== undefined) d = Math.min(d, dist(c.water, Art.BATHS[pick[o]].water)); });
        d += ((ci * 7 + lv.s[0] * 3 + k) % 10) * 4; // 판마다 색 조합이 달라지게
        if (d > bs) { bs = d; best = ci; }
      });
      pick[ch] = best; used[best] = 1;
    });
    return pick;
  }

  /* 같은 탕의 칸을 하나로 이어진 물웅덩이로 그린다.
   * 바깥선을 시계 방향으로 따라가며 안쪽으로 gap만큼 들이고 모서리를 r만큼 둥글린다 */
  function pool(cells, n, s, gap, r) {
    var has = {}, edges = {}, d = '', left = 0;
    cells.forEach(function (q) { has[q] = 1; });
    function inside(x, y) { return x >= 0 && y >= 0 && x < n && y < n && has[y * n + x]; }
    function add(x, y, dx, dy) { var k = x + ',' + y; (edges[k] = edges[k] || []).push([dx, dy]); left++; }
    cells.forEach(function (q) {
      var x = q % n, y = (q / n) | 0;
      if (!inside(x, y - 1)) add(x, y, 1, 0);
      if (!inside(x + 1, y)) add(x + 1, y, 0, 1);
      if (!inside(x, y + 1)) add(x + 1, y + 1, -1, 0);
      if (!inside(x - 1, y)) add(x, y + 1, 0, -1);
    });
    while (left) {
      var start = Object.keys(edges).filter(function (k) { return edges[k].length; })[0].split(',').map(Number);
      var x = start[0], y = start[1], dir = null, path = [];
      while ((edges[x + ',' + y] || []).length) {
        var out = edges[x + ',' + y], pick = 0;
        // 한 점에서 두 길이 만나면(대각선으로만 닿은 칸) 오른쪽으로 꺾어 서로 다른 덩어리로 남긴다
        if (out.length > 1 && dir) out.forEach(function (o, i) { if (o[0] === -dir[1] && o[1] === dir[0]) pick = i; });
        dir = out.splice(pick, 1)[0]; left--;
        path.push([x, y, dir[0], dir[1]]); x += dir[0]; y += dir[1];
      }
      var turns = path.filter(function (p, i) { var o = path[(i + path.length - 1) % path.length]; return o[2] !== p[2] || o[3] !== p[3]; });
      turns.forEach(function (p, i) {
        var o = turns[(i + turns.length - 1) % turns.length], px = p[0] * s + gap * (-o[3] - p[3]), py = p[1] * s + gap * (o[2] + p[2]);
        d += (i ? 'L' : 'M') + (px - o[2] * r) + ' ' + (py - o[3] * r) + 'Q' + px + ' ' + py + ' ' + (px + p[2] * r) + ' ' + (py + p[3] * r);
      });
      d += 'Z';
    }
    return d;
  }

  function rock(x, y) {
    var a = Art.uid();
    return '<g transform="translate(' + x + ' ' + y + ')"><defs>' + Art.grad(a, [[0, '#E3EAEA'], [1, '#8FA3A8']]) + '</defs><ellipse cx="50" cy="80" rx="36" ry="7" fill="#12394A" opacity=".22"/><path d="M12 64C10 42 30 30 52 31C74 31 90 44 88 63C86 77 70 81 49 81C27 81 13 77 12 64Z" fill="url(#' + a + ')"/><path d="M24 54C28 45 37 41 47 41" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none" opacity=".8"/><path d="M62 66q9 1 14-6" stroke="#6C8289" stroke-width="3.500" stroke-linecap="round" fill="none" opacity=".7"/></g>';
  }

  function svg(lv, opt) {
    opt = opt || {};
    var n = lv.n, z = lv.z, col = colors(lv), o = '', i, own = {}, order = [];
    for (i = 0; i < n * n; i++) {
      if (z[i] === '#') { o += rock(i % n * 100, ((i / n) | 0) * 100); continue; }
      if (!own[z[i]]) { own[z[i]] = []; order.push(z[i]); }
      own[z[i]].push(i);
    }
    order.forEach(function (ch) {
      var b = Art.BATHS[col[ch]], a = Art.uid(), c = Art.uid(), d = pool(own[ch], n, 100, 4.5, 25), lines = '';
      own[ch].forEach(function (q) { // 칸 사이는 가는 물결선으로만 나눈다
        var x = q % n, y = (q / n) | 0;
        if (x < n - 1 && z[q + 1] === ch) lines += 'M' + (x + 1) * 100 + ' ' + (y * 100 + 17) + 'v66';
        if (z[q + n] === ch) lines += 'M' + (x * 100 + 17) + ' ' + (y + 1) * 100 + 'h66';
      });
      o += '<defs>' + Art.grad(a, [[0, b.top], [0.5, b.water], [1, b.deep]]) + '<clipPath id="' + c + '"><path d="' + d + '"/></clipPath></defs>' +
        '<path d="' + d + '" fill="#12394A" opacity=".2" transform="translate(0 6)"/><path d="' + d + '" fill="url(#' + a + ')"/><path d="' + lines + '" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".42"/>' +
        '<g clip-path="url(#' + c + ')"><path d="' + d + '" fill="none" stroke="#fff" stroke-width="8" opacity=".5" transform="translate(0 2.500)"/></g>';
      if (opt.pattern) own[ch].forEach(function (q) { o += '<text x="' + (q % n * 100 + 50) + '" y="' + (((q / n) | 0) * 100 + 66) + '" class="pt">' + b.mark + '</text>'; });
    });
    (lv.y || []).forEach(function (v) {
      var x = v[0] % n * 100 + 50, y = ((v[0] / n) | 0) * 100 + 53, a = Art.uid();
      o += '<defs><radialGradient id="' + a + '" cx=".38" cy=".28" r=".85"><stop offset="0" stop-color="#FFF3C4"/><stop offset=".55" stop-color="#FFCB62"/><stop offset="1" stop-color="#F2992F"/></radialGradient></defs><circle cx="' + x + '" cy="' + y + '" r="41" fill="#fff" opacity=".55"/><circle cx="' + x + '" cy="' + y + '" r="35" fill="url(#' + a + ')"/><path d="M' + (x + 2) + ' ' + (y - 32) + 'q9-19 29-14-4 19-29 14Z" fill="#3E9A78" stroke="#fff" stroke-width="3"/><text x="' + x + '" y="' + (y + 17) + '" class="yn">' + v[1] + '</text>';
    });
    (lv.b || []).forEach(function (v) {
      var side = v[1] - v[0] === 1, r = (v[0] / n) | 0, c = v[0] % n, a = Art.uid();
      o += '<g transform="translate(' + (side ? (c + 1) * 100 : c * 100 + 50) + ' ' + (side ? r * 100 + 50 : (r + 1) * 100) + ')' + (side ? '' : ' rotate(90)') + '"><defs>' + Art.grad(a, [[0, '#C4E8A0'], [1, '#64A84F']]) + '</defs><rect x="-33" y="-12" width="66" height="24" rx="12" fill="url(#' + a + ')" stroke="#FFFDF6" stroke-width="5"/><path d="M-11-9v18M11-9v18" stroke="#3F7F38" stroke-width="4" stroke-linecap="round"/></g>';
    });
    var badge = '';
    (lv.big || '').split('').forEach(function (ch) {
      var q = own[ch][0], x = q % n * 100, y = ((q / n) | 0) * 100;
      badge += '<g transform="translate(' + (x - 2) + ' ' + (y - 4) + ')"><rect width="58" height="40" rx="20" fill="#FFFDF6"/><rect x=".5" y=".5" width="57" height="39" rx="19.500" fill="none" stroke="#17424F" stroke-opacity=".25"/><text x="28" y="30" class="bg">×2</text></g>';
    });
    var att = ' viewBox="0 0 ' + n * 100 + ' ' + n * 100 + '" aria-hidden="true"';
    return { base: '<svg class="tiles"' + att + '>' + o + '</svg>', badge: badge ? '<svg class="badges"' + att + '>' + badge + '</svg>' : '', col: col };
  }

  return { svg: svg, colors: colors, dist: dist, pool: pool };
});
