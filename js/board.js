/* 퍼즐판의 움직이지 않는 부분(탕, 바위, 유자, 대나무)을 SVG 한 장으로 그린다 */
(function (g, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./art.js'), require('./engine.js'));
  else g.Board = factory(g.Art, g.CapyEngine);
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

  function svg(lv, opt) {
    opt = opt || {};
    var n = lv.n, z = lv.z, col = colors(lv), o = '', top = '', i;
    var yz = {}; (lv.y || []).forEach(function (y) { yz[y[0]] = y[1]; });
    var firstOf = {};
    for (i = 0; i < n * n; i++) {
      var r = (i / n) | 0, c = i % n, x = c * 100, y = r * 100, ch = z[i];
      if (ch === '#') {
        o += '<path d="M' + (x + 14) + ' ' + (y + 74) + 'q-4-26 14-38 14-22 36-14 22 4 24 26 6 16-2 28-36 10-72-2Z" fill="#7C8780" stroke="#3F4A46" stroke-width="5" stroke-linejoin="round"/><path d="M' + (x + 32) + ' ' + (y + 42) + 'q10-12 24-8" stroke="#fff" stroke-opacity=".5" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M' + (x + 60) + ' ' + (y + 60) + 'q8 2 12-4" stroke="#3F4A46" stroke-width="4" fill="none" stroke-linecap="round"/>';
        continue;
      }
      var b = Art.BATHS[col[ch]];
      var u = r > 0 && z[i - n] === ch, d = r < n - 1 && z[i + n] === ch, l = c > 0 && z[i - 1] === ch, q = c < n - 1 && z[i + 1] === ch;
      var x0 = x + (l ? -1 : 4), x1 = x + 100 + (q ? 1 : -4), y0 = y + (u ? -1 : 4), y1 = y + 100 + (d ? 1 : -4), R = 24;
      var a = !u && !l ? R : 0, e = !u && !q ? R : 0, f = !d && !q ? R : 0, h = !d && !l ? R : 0;
      o += '<path fill="' + b.deep + '" d="M' + (x0 + a) + ' ' + y0 + 'H' + (x1 - e) + 'q' + e + ' 0 ' + e + ' ' + e + 'V' + (y1 - f) + 'q0 ' + f + ' ' + -f + ' ' + f + 'H' + (x0 + h) + 'q' + -h + ' 0 ' + -h + ' ' + -h + 'V' + (y0 + a) + 'q0 ' + -a + ' ' + a + ' ' + -a + 'Z"/>';
      // 안쪽으로 꺾이는 모서리도 둥글게 메운다
      [[u, l, -1, -1], [u, q, -1, 1], [d, l, 1, -1], [d, q, 1, 1]].forEach(function (k) {
        if (!k[0] || !k[1] || z[i + k[2] * n + k[3]] === ch) return;
        var fx = x + 50 + 46 * k[3], fy = y + 50 + 46 * k[2];
        o += '<path fill="' + b.deep + '" d="M' + fx + ' ' + fy + 'h' + 20 * k[3] + 'q' + -20 * k[3] + ' 0 ' + -20 * k[3] + ' ' + 20 * k[2] + 'Z"/>';
      });
      top += '<rect x="' + (x + 9) + '" y="' + (y + 9) + '" width="82" height="82" rx="18" fill="' + b.water + '"/><path d="M' + (x + 24) + ' ' + (y + 19) + 'h34M' + (x + 68) + ' ' + (y + 19) + 'h6" stroke="#fff" stroke-opacity=".55" stroke-width="6" stroke-linecap="round"/>';
      if (opt.pattern) top += '<text x="' + (x + 50) + '" y="' + (y + 66) + '" class="pt">' + b.mark + '</text>';
      if (firstOf[ch] === undefined) firstOf[ch] = i;
    }
    (lv.y || []).forEach(function (v) {
      var x = v[0] % n * 100 + 50, y = ((v[0] / n) | 0) * 100 + 53;
      top += '<circle cx="' + x + '" cy="' + y + '" r="35" fill="#FFB02E" stroke="' + Art.INK + '" stroke-width="5"/><path d="M' + x + ' ' + (y - 34) + 'q10-20 30-12-6 18-30 12Z" fill="#4E9A4B" stroke="' + Art.INK + '" stroke-width="5" stroke-linejoin="round"/><text x="' + x + '" y="' + (y + 18) + '" class="yn">' + v[1] + '</text>';
    });
    (lv.b || []).forEach(function (v) {
      var side = v[1] - v[0] === 1, r = (v[0] / n) | 0, c = v[0] % n;
      top += '<g transform="translate(' + (side ? (c + 1) * 100 : c * 100 + 50) + ' ' + (side ? r * 100 + 50 : (r + 1) * 100) + ')' + (side ? '' : ' rotate(90)') + '"><rect x="-32" y="-12" width="64" height="24" rx="9" fill="#7DB84C" stroke="#2F5A26" stroke-width="5"/><path d="M-11-11v22M11-11v22" stroke="#2F5A26" stroke-width="5"/><path d="M-26-4h9M-5-4h9" stroke="#fff" stroke-opacity=".6" stroke-width="4" stroke-linecap="round"/></g>';
    });
    var badge = '';
    (lv.big || '').split('').forEach(function (ch) {
      var i = firstOf[ch], x = i % n * 100, y = ((i / n) | 0) * 100;
      badge += '<g transform="translate(' + (x + 2) + ' ' + (y + 1) + ')"><rect width="56" height="38" rx="13" fill="' + Art.INK + '" stroke="#FFFDF6" stroke-width="4"/><text x="28" y="29" class="bg">×2</text></g>';
    });
    var att = ' viewBox="0 0 ' + n * 100 + ' ' + n * 100 + '" aria-hidden="true"';
    return { base: '<svg class="tiles"' + att + '>' + o + top + '</svg>', badge: badge ? '<svg class="badges"' + att + '>' + badge + '</svg>' : '', col: col };
  }

  return { svg: svg, colors: colors, dist: dist };
});
