/*
 * 아이템과 상품 목록. 가격은 여기가 아니라 구글 플레이 콘솔에서 정하고, 앱은 구글이 알려 주는 가격을 그대로 보여 준다.
 * krw는 콘솔에 넣을 값이자, 웹의 시험 구매 화면에 보이는 값이다.
 * 상품 id는 콘솔에 한 번 만들면 바꾸거나 다시 쓸 수 없다.
 */
(function (g) {
  var UNIT = 200, PACK = 10, OFF = 10; // 낱개 200원, 10개 묶음은 10% 할인
  var items = ['hint', 'soap', 'invite', 'fan', 'towel'], products = [];
  function one(k, n) { var o = {}; o[k] = n; return o; }
  items.forEach(function (k) { products.push({ id: k + '_1', item: k, gives: one(k, 1), krw: UNIT }); });
  items.forEach(function (k) { products.push({ id: k + '_10', item: k, gives: one(k, PACK), krw: UNIT * PACK * (100 - OFF) / 100 }); });
  // 골고루 꾸러미: 다섯 가지를 둘씩 모두 10개
  products.push({ id: 'mix_10', item: 'mix', gives: { hint: 2, soap: 2, invite: 2, fan: 2, towel: 2 }, krw: UNIT * PACK * (100 - OFF) / 100 });
  g.MT_SHOP = {
    selling: false, // 앱에서 아이템을 팔지. 비공개 테스트가 끝난 뒤 true로 바꾸고 앱을 다시 만든다 (docs/LAUNCH.md 5장).
                    // false면 구글 결제 코드와 권한이 앱에 아예 들어가지 않고, 매점에는 '준비 중'이라고 나온다
    items: items,
    products: products,
    webTrial: false // 웹에서만: 돈이 나가지 않는 시험 구매와 '광고 자리 미리보기' 스위치. 앱에서는 언제나 꺼진다. 웹판을 일반에 공개할 때는 false로
  };
})(typeof self !== 'undefined' ? self : this);
