/*
 * 결제 브리지. 게임은 Shop.buy()만 부르고, 아이템은 grant() 한 곳에서만 늘어난다.
 *   native  앱 안. 구글 플레이 결제(app/java/BillingPlugin.java)로 산다
 *   trial   웹에서 webTrial이 켜져 있을 때. 돈이 나가지 않는 시험 구매
 *   none    그 밖의 모든 경우. 살 수 없다. shop.config.js의 selling이 false면 앱에서는 늘 이 상태다
 *
 * 서버가 없으므로 순서가 중요하다: 구매 확인 → 장부와 아이템을 함께 저장 → 구글에 '소비' 알림.
 * 저장 전에 꺼지면 다음에 켤 때 구글이 같은 구매를 다시 알려 주고, 저장 뒤에 꺼지면 장부가 두 번 넣는 것을 막는다.
 */
(function (g, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory;
  else g.Shop = factory(g);
})(typeof self !== 'undefined' ? self : this, function (g) {
  'use strict';
  var cfg = g.MT_SHOP, byId = {}, provider = 'none', plugin = null, prices = {}, buying = null, granted = function () {};
  var Store = null, KEEP = 60; // 소비까지 끝난 구매는 최근 60개만 장부에 남긴다
  cfg.products.forEach(function (p) { byId[p.id] = p; });
  var ids = cfg.products.map(function (p) { return p.id; });

  function isNative() { return !!(g.Capacitor && g.Capacitor.isNativePlatform && g.Capacitor.isNativePlatform()); }

  /* onGrant({hint: 10}): 아이템이 들어온 직후에 부른다 */
  function init(store, onGrant) {
    Store = store; granted = onGrant || granted;
    if (isNative()) {
      if (!cfg.selling || !g.Capacitor.isPluginAvailable('Billing')) return Promise.resolve();
      plugin = (g.capacitorExports || g.Capacitor).registerPlugin('Billing'); provider = 'native';
      plugin.addListener('purchases', function (r) { settle(r.purchases); }); // 나중에 확인된 결제(대기 결제, 다른 기기 등)
      return refresh();
    }
    if (cfg.webTrial) { provider = 'trial'; cfg.products.forEach(function (p) { prices[p.id] = { text: won(p.krw), micros: p.krw * 1e6 }; }); }
    return Promise.resolve();
  }
  function won(v) { return ('' + v).replace(/\B(?=(\d{3})+$)/g, ',') + '원'; }

  /* 가격을 받아 오고, 끝맺지 못한 구매를 마무리한다. 앱을 켤 때, 상점을 열 때, 앱으로 돌아올 때 부른다 */
  function refresh() {
    if (provider !== 'native') return Promise.resolve();
    return Promise.all([
      plugin.products({ ids: ids }).then(function (r) { prices = {}; (r.products || []).forEach(function (p) { if (byId[p.id]) prices[p.id] = { text: p.price, micros: p.micros }; }); }, function () {}),
      restore()
    ]);
  }
  function restore() { return provider === 'native' ? plugin.purchases().then(function (r) { settle(r.purchases); }, function () {}) : Promise.resolve(); }

  function entry(token) { return Store.get().bought.filter(function (x) { return x[0] === token; })[0]; }

  /* 구글이 알려 준 구매를 하나씩 처리한다. 몇 번을 불러도 아이템은 한 번만 들어온다. 새로 넣은 것이 있으면 true */
  function settle(list) {
    var any = false;
    (list || []).forEach(function (p) {
      if (p.state !== 'purchased' || !p.token) return; // 대기 중인 결제는 아직 주지 않는다
      var known = (p.ids || []).filter(function (id) { return byId[id]; });
      if (!known.length) return;
      if (!entry(p.token)) {
        var got = {}, S = Store.get(), qty = Math.max(1, Math.min(10, p.quantity || 1));
        known.forEach(function (id) { var w = byId[id].gives; Object.keys(w).forEach(function (k) { got[k] = (got[k] || 0) + w[k] * qty; }); });
        S.bought.push([p.token, false]); add(got);
        var spent = S.bought.filter(function (x) { return x[1]; });
        if (spent.length > KEEP) S.bought.splice(S.bought.indexOf(spent[0]), 1);
        any = true;
        // 저장이 막혀 있으면 소비하지 않는다. 구글이 구매를 간직하므로 다음에 다시 받을 수 있고, 사흘이 지나면 환불된다
        if (!Store.saveBoth()) { granted(got); return; }
        granted(got);
      } else if (!Store.working()) return;
      if (provider === 'native') plugin.consume({ token: p.token }).then(function () { var e = entry(p.token); if (e) { e[1] = true; Store.save(); } }, function () {}); // 실패하면 다음 refresh에서 다시 한다
    });
    return any;
  }
  function add(got) {
    var S = Store.get();
    Object.keys(got).forEach(function (k) { if (k === 'hint') S.hints = Math.min(Store.MAX_ITEM, S.hints + got[k]); else S.items[k] = Math.min(Store.MAX_ITEM, S.items[k] + got[k]); });
  }

  /* 돌려주는 값: 'bought' | 'pending' 결제 대기 | 'canceled' 그만둠 | 'error' | 'unavailable' 지금은 살 수 없음 */
  function buy(id) {
    if (buying || !prices[id]) return Promise.resolve('unavailable');
    if (provider === 'trial') return trial(byId[id]);
    return new Promise(function (resolve) {
      var over = false, d = g.document;
      function end(r) { if (over) return; over = true; buying = null; if (d) d.removeEventListener('visibilitychange', seen); resolve(r); }
      // 결제 창이 닫혔는데 답이 오지 않으면 구매 목록을 직접 확인하고 끝낸다. 멈춰 있지 않게 하기 위해서다
      function seen() { if (!d.hidden) g.setTimeout(function () { if (!over) restore().then(function () { end('canceled'); }); }, 5000); }
      buying = end; if (d) d.addEventListener('visibilitychange', seen);
      plugin.buy({ id: id }).then(function (r) {
        if (r.status === 'ok') { settle(r.purchases); end((r.purchases || []).some(function (p) { return p.state === 'pending'; }) ? 'pending' : 'bought'); }
        else if (r.status === 'owned') restore().then(function () { end('bought'); }); // 지난번에 소비하지 못한 같은 상품이 남아 있던 경우
        else end(r.status === 'canceled' ? 'canceled' : 'error');
      }, function () { end('error'); });
    });
  }

  function trial(p) {
    return new Promise(function (resolve) {
      var d = g.document, el = d.createElement('div'); buying = resolve;
      el.className = 'pay-mock'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
      el.innerHTML = '<div><p>시험 구매</p><small>확인용 화면이에요. 실제로 결제되지 않아요.<br>앱에서는 이 자리에 구글 플레이 결제 창이 떠요.</small><b>' + p.id + ' · ' + prices[p.id].text + '</b><button data-r="bought">구매하기</button><button data-r="canceled">그만두기</button></div>';
      el.addEventListener('click', function (e) {
        var r = e.target.getAttribute('data-r'); if (!r || !buying) return;
        el.remove(); buying = null;
        if (r === 'bought') { add(p.gives); Store.saveBoth(); granted(p.gives); }
        resolve(r);
      });
      d.body.appendChild(el); el.querySelector('button').focus();
    });
  }

  /* 묶음이 낱개보다 몇 % 싼지. 구글이 알려 준 실제 가격으로 계산한다 */
  function saving(item) {
    var a = prices[(item === 'mix' ? 'hint' : item) + '_1'], b = prices[item + '_10'];
    return a && b && a.micros ? Math.max(0, Math.round(100 - b.micros / (a.micros * 10) * 100)) : 0;
  }

  return {
    init: init, refresh: refresh, restore: restore, settle: settle, buy: buy, add: add, saving: saving,
    price: function (id) { return prices[id] ? prices[id].text : ''; },
    active: function () { return ids.some(function (id) { return prices[id]; }); }, // 지금 살 수 있는 것이 하나라도 있는지
    provider: function () { return provider; }, busy: function () { return !!buying; }
  };
});
