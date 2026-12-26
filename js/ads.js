/*
 * 광고 브리지. 게임은 Ads.afterClear()와 Ads.reward()만 부른다.
 *   native  앱 안에서 AdMob 플러그인이 있고 광고 ID가 채워져 있을 때
 *   mock    웹에서 ?ads=mock 으로 열었거나 설정의 '광고 자리 미리보기'를 켰을 때.
 *           광고 자리와 빈도만 확인하는 화면이며 광고 요청은 없다
 *   none    그 밖의 모든 경우
 */
(function (g, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory;
  else g.Ads = factory(g);
})(typeof self !== 'undefined' ? self : this, function (g) {
  'use strict';
  var cfg = g.MT_ADS, rules = cfg.rules;
  var now = function () { return g.MT_NOW ? g.MT_NOW() : Date.now(); };
  var S = null, save = function () {};       // 저장되는 광고 상태
  var provider = 'none', plugin = null, showing = false;
  var loaded = { interstitial: false, rewarded: false };
  var hooks = { pause: function () {}, resume: function () {} };

  function isNative() { return !!(g.Capacitor && g.Capacitor.isNativePlatform && g.Capacitor.isNativePlatform()); }

  function init(state, saver, h) {
    S = state; save = saver; hooks = h || hooks;
    if (isNative()) {
      if (cfg.interstitialId && cfg.rewardedId && g.Capacitor.isPluginAvailable('AdMob')) {
        plugin = (g.capacitorExports || g.Capacitor).registerPlugin('AdMob');
        provider = 'native';
        return startNative().catch(function () { provider = 'none'; });
      }
    } else if (g.location && /[?&]ads=mock\b/.test(g.location.search)) provider = 'mock';
    return Promise.resolve();
  }

  /* 웹에서만: 광고 자리 미리보기를 켜고 끈다 */
  function preview(on) { if (!isNative()) provider = on || /[?&]ads=mock\b/.test((g.location || {}).search || '') ? 'mock' : 'none'; }

  // 동의(UMP) 확인 → 초기화 → 미리 불러오기
  function startNative() {
    return plugin.requestConsentInfo().then(function (info) {
      if (info.isConsentFormAvailable && info.status === 'REQUIRED') return plugin.showConsentForm();
      return info;
    }).then(function (info) {
      if (info && info.canRequestAds === false) { provider = 'none'; return; }
      return plugin.initialize({ initializeForTesting: false }).then(function () { load('interstitial'); load('rewarded'); });
    });
  }

  function load(kind) {
    loaded[kind] = false;
    var p = kind === 'interstitial'
      ? plugin.prepareInterstitial({ adId: cfg.interstitialId, immersiveMode: true })
      : plugin.prepareRewardVideoAd({ adId: cfg.rewardedId, immersiveMode: true });
    return p.then(function () { loaded[kind] = true; }, function () { g.setTimeout(function () { if (provider === 'native') load(kind); }, 60000); });
  }

  // 전체 화면 광고 하나를 띄우고 닫힐 때까지 기다린다. 어떤 경우에도 반드시 끝난다
  function showNative(kind) {
    var ev = kind === 'interstitial'
      ? { done: 'interstitialAdDismissed', fail: 'interstitialAdFailedToShow' }
      : { done: 'onRewardedVideoAdDismissed', fail: 'onRewardedVideoAdFailedToShow', earn: 'onRewardedVideoAdReward' };
    return new Promise(function (resolve) {
      var subs = [], earned = false, over = false;
      function end(r) {
        if (over) return; over = true;
        subs.forEach(function (s) { Promise.resolve(s).then(function (x) { x.remove(); }); });
        load(kind); resolve(r);
      }
      subs.push(plugin.addListener(ev.done, function () { end(kind === 'interstitial' || earned ? 'shown' : 'closed'); }));
      subs.push(plugin.addListener(ev.fail, function () { end('unavailable'); }));
      if (ev.earn) subs.push(plugin.addListener(ev.earn, function () { earned = true; }));
      // 닫힘 신호가 오지 않은 채 게임 화면이 다시 눌린다면 광고는 이미 사라진 것이다. 그대로 멈춰 있지 않게 마무리한다.
      // 누른 것 자체는 삼킨다. 곧 나올 결과 화면의 단추가 함께 눌리지 않게 하기 위해서다
      var since = now(), d = g.document;
      if (d && d.addEventListener) d.addEventListener('click', function tap(e) {
        if (over) return d.removeEventListener('click', tap, true);
        if (now() - since < 5000) return;
        e.stopPropagation(); e.preventDefault();
        d.removeEventListener('click', tap, true); end(kind === 'interstitial' || earned ? 'shown' : 'closed');
      }, true);
      (kind === 'interstitial' ? plugin.showInterstitial() : plugin.showRewardVideoAd()).catch(function () { end('unavailable'); });
    });
  }

  function showMock(kind) {
    return new Promise(function (resolve) {
      var d = g.document, el = d.createElement('div');
      el.className = 'ad-mock'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
      el.innerHTML = '<p>' + (kind === 'interstitial' ? '전면 광고 자리' : '보상형 광고 자리') + '</p><small>확인용 화면이에요. 실제 광고는 요청하지 않아요.</small>' +
        '<button data-r="shown">' + (kind === 'interstitial' ? '닫기' : '끝까지 봤어요') + '</button>' + (kind === 'interstitial' ? '' : '<button data-r="closed">중간에 닫기</button>');
      el.addEventListener('click', function (e) { var r = e.target.getAttribute('data-r'); if (r) { el.remove(); resolve(r); } });
      d.body.appendChild(el); el.querySelector('button').focus();
    });
  }

  function show(kind) {
    if (showing) return Promise.resolve('unavailable');
    if (provider === 'none' || (provider === 'native' && !loaded[kind])) return Promise.resolve('unavailable');
    showing = true; hooks.pause();
    return (provider === 'mock' ? showMock(kind) : showNative(kind)).then(function (r) { showing = false; hooks.resume(); return r; });
  }

  /* 전면 광고를 지금 띄워도 되는지. 이유를 함께 돌려줘 테스트할 수 있다 */
  function gate(stage) {
    var t = now();
    if (stage !== null && stage < rules.firstStage) return 'early-stage';
    if (stage === null && S.best < rules.firstStage) return 'early-stage';
    if (t < S.quietUntil) return 'quiet-pass';
    if (S.clears < rules.minClears) return 'too-few-clears';
    if (t - S.lastFull < rules.minSeconds * 1000 && t >= S.lastFull) return 'too-soon';
    if (t - S.lastReward < rules.afterRewardedSeconds * 1000 && t >= S.lastReward) return 'after-rewarded';
    return 'ok';
  }

  /* 판을 깬 직후, 결과 화면이 나오기 전에 부른다. stage가 null이면 데일리 */
  function afterClear(stage) {
    S.clears++;
    if (stage !== null && stage > S.best) S.best = stage;
    save();
    if (provider === 'none' || gate(stage) !== 'ok') return Promise.resolve(false);
    return show('interstitial').then(function (r) {
      if (r !== 'shown') return false;
      S.clears = 0; S.lastFull = now(); save();
      return true;
    });
  }

  /* 보상형. 돌려주는 값: 'earned' 보상 지급, 'free' 광고 없이 지급, 'closed' 중간에 닫음, 'none' 지금은 줄 수 없음.
   * limited: 같은 것을 상점에서 팔고 있으면 true. 광고가 없는 동안에도 하루 몫까지만 그냥 준다 */
  function reward(limited) {
    return show('rewarded').then(function (r) {
      if (r === 'shown') { S.lastReward = now(); save(); return 'earned'; }
      if (r === 'closed') return 'closed';
      if (provider === 'none' && !limited) return 'free';
      var d = new Date(now()), day = d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
      if (S.freeDay !== day) { S.freeDay = day; S.freeUsed = 0; }
      if (S.freeUsed >= rules.freePerDay) return 'none';
      S.freeUsed++; save(); return 'free';
    });
  }

  function quiet() { S.quietUntil = now() + rules.quietMinutes * 60000; save(); }
  function quietLeft() { return Math.max(0, Math.ceil((S.quietUntil - now()) / 60000)); }

  return {
    init: init, preview: preview, afterClear: afterClear, reward: reward, gate: gate, quiet: quiet, quietLeft: quietLeft,
    active: function () { return provider !== 'none'; }, provider: function () { return provider; }, busy: function () { return showing; },
    privacyOptions: function () { return provider === 'native' ? plugin.showPrivacyOptionsForm() : Promise.resolve(); }
  };
});
