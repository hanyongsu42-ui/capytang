/* 그림은 모두 직접 그린 벡터(SVG)다. 외부 이미지, 글꼴 아이콘, 생성 이미지를 쓰지 않는다 */
(function (g, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else g.Art = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var INK = '#43281C';

  // 털색: 기본, 밝은 밤색, 진한 고동, 회갈색
  var FUR = [['#BC8050', '#8F5B38'], ['#D29A62', '#A56D40'], ['#96603C', '#6D4129'], ['#AD9077', '#806650']];

  function face(fur, awake) {
    var f = FUR[fur || 0], s = 'stroke="' + INK + '" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"';
    var eyes = awake
      ? '<ellipse cx="17.5" cy="31" rx="2.7" ry="3.2" fill="' + INK + '"/><ellipse cx="46.5" cy="31" rx="2.7" ry="3.2" fill="' + INK + '"/><circle cx="18.4" cy="29.8" r=".9" fill="#fff"/><circle cx="47.4" cy="29.8" r=".9" fill="#fff"/>'
      : '<path d="M13.5 30.5q4 4 8 0M42.5 30.5q4 4 8 0" fill="none" ' + s + '/>';
    return '<ellipse cx="13" cy="19" rx="5" ry="5.5" fill="' + f[1] + '" ' + s + '/><ellipse cx="51" cy="19" rx="5" ry="5.5" fill="' + f[1] + '" ' + s + '/>' +
      '<path d="M8.5 33C8.5 19 18 14.5 32 14.5S55.5 19 55.5 33L56.5 46C56.5 57 46 60.5 32 60.500S7.5 57 7.5 46Z" fill="' + f[0] + '" ' + s + '/>' +
      '<path d="M12.5 25C16 19 23 17.5 32 17.5" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="3" stroke-linecap="round"/>' +
      '<path d="M19 43C19 34.5 24.5 32.5 32 32.500S45 34.5 45 43L45.5 49C45.5 56 40 58.3 32 58.300S18.5 56 18.5 49Z" fill="' + f[1] + '"/>' +
      '<ellipse cx="27" cy="39.5" rx="2" ry="2.7" fill="' + INK + '"/><ellipse cx="37" cy="39.5" rx="2" ry="2.7" fill="' + INK + '"/>' +
      '<path d="M32 45v3.500M26.5 50.500q5.5 4 11 0" fill="none" ' + s + '/>' +
      '<ellipse cx="12.8" cy="41" rx="3.2" ry="2.2" fill="#F08A7C" opacity=".75"/><ellipse cx="51.2" cy="41" rx="3.2" ry="2.2" fill="#F08A7C" opacity=".75"/>' + eyes;
  }

  var st = ' stroke="' + INK + '" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"';
  var yuzu = function (x, y, r) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="#FFB02E"' + st + '/><path d="M' + x + ' ' + (y - r) + 'q4 -5 8 -3q-2 5 -8 3Z" fill="#4E9A4B"' + st + '/>'; };

  // 머리 위 소품. 스테이지 10개마다, 그리고 출석으로 만나는 친구들
  var FRIENDS = [
    { ko: '수건이', en: 'Towelie', fur: 0, a: '<path d="M18 9.500h28q2 0 2 2v6.500H16v-6.500q0-2 2-2Z" fill="#FFFDF6"' + st + '/><path d="M23 9.500v8.500M27 9.500v8.5" stroke="#5BA7D6" stroke-width="2"/>' },
    { ko: '유자', en: 'Yuzu', fur: 1, a: yuzu(32, 9, 6.5) },
    { ko: '바가지', en: 'Dipper', fur: 0, a: '<path d="M16 17C16 7 23 3 32 3s16 4 16 14Z" fill="#E9573F"' + st + '/><path d="M21 13C22 8.5 25 6.5 29 6" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="2.5" stroke-linecap="round"/>' },
    { ko: '새싹', en: 'Sprout', fur: 1, a: '<path d="M32 16V8" fill="none"' + st + '/><path d="M32 9C24 10 20 6 20 1.5 28 1 32 3 32 9ZM32 9c8 1 12-3 12-7.500C36 1 32 3 32 9Z" fill="#7CC46A"' + st + '/>' },
    { ko: '병아리', en: 'Chick', fur: 0, a: '<path d="M23 16C22 7 26 3 32 3s10 4 9 13Z" fill="#FFDD55"' + st + '/><circle cx="29" cy="9" r="1.3" fill="' + INK + '"/><circle cx="35" cy="9" r="1.3" fill="' + INK + '"/><path d="M30.5 11.500h3l-1.5 2Z" fill="#F08A2C"/>' },
    { ko: '단지우유', en: 'Milky', fur: 1, a: '<path d="M25 4h14l-1 3c4 2 4 8 0 10H26c-4-2-4-8 0-10Z" fill="#FFE98A"' + st + '/><path d="M25 4h14v2.500H25Z" fill="#4FA66B"' + st + '/>' },
    { ko: '샤워캡', en: 'Cap', fur: 2, a: '<path d="M9 21C9 8 19 3 32 3s23 5 23 18q-6 3-11.5 0-5.5 3-11.5 0-6 3-11.5 0Q15 24 9 21Z" fill="#8FD0EA"' + st + '/><g fill="#fff"><circle cx="22" cy="11" r="2"/><circle cx="33" cy="8" r="2"/><circle cx="43" cy="12" r="2"/><circle cx="31" cy="15" r="2"/></g>' },
    { ko: '꽃단', en: 'Bloom', fur: 1, a: '<g fill="#F7A3B5"' + st + '><circle cx="44" cy="9" r="4"/><circle cx="51" cy="13" r="4"/><circle cx="48" cy="20" r="4"/><circle cx="40" cy="20" r="4"/><circle cx="37" cy="13" r="4"/></g><circle cx="44" cy="15" r="3.5" fill="#FFD85A"/>' },
    { ko: '선비', en: 'Scholar', fur: 0, a: '<path d="M22 16V4q10-3 20 0v12Z" fill="#33302E"' + st + '/><path d="M4 17.500Q32 9.5 60 17.5 32 24 4 17.500Z" fill="#33302E" fill-opacity=".9"' + st + '/>' },
    { ko: '꿀잠', en: 'Dozer', fur: 2, a: '<path d="M14 18C16 6 30 1 44 4c8 2 12 7 14 13l-7-3c1 3 0 4-1 5Z" fill="#6C8FD6"' + st + '/><circle cx="57" cy="19" r="4" fill="#FFFDF6"' + st + '/>' },
    { ko: '물안경', en: 'Goggles', fur: 1, a: '<path d="M8 25h48" stroke="#2F6F8F" stroke-width="5"/><rect x="11" y="18" width="18" height="12" rx="6" fill="#A6E0F2"' + st + '/><rect x="35" y="18" width="18" height="12" rx="6" fill="#A6E0F2"' + st + '/><path d="M15 23l4-3M39 23l4-3" stroke="#fff" stroke-width="2" stroke-linecap="round"/>' },
    { ko: '오리', en: 'Ducky', fur: 0, a: '<path d="M20 16c-2-6 3-8 7-6 0-7 10-8 11-1l5 1-4 3c2 3 1 5-1 5H24q-3 0-4-2Z" fill="#FFD23F"' + st + '/><circle cx="33" cy="7.5" r="1.3" fill="' + INK + '"/><path d="M38 8l6 1.5-5 2Z" fill="#F0762C"/>' },
    { ko: '조개', en: 'Shelly', fur: 3, a: '<path d="M18 16C18 7 24 2.5 32 2.500S46 7 46 16Z" fill="#F9C7C0"' + st + '/><path d="M32 3v13M25 5l2 11M39 5l-2 11" stroke="' + INK + '" stroke-width="1.5"/>' },
    { ko: '밀짚', en: 'Strawhat', fur: 0, a: '<path d="M4 18q28-7 56 0-28 8-56 0Z" fill="#F0CC73"' + st + '/><path d="M19 16C19 6 24 2.5 32 2.500S45 6 45 16q-13-3-26 0Z" fill="#F0CC73"' + st + '/><path d="M19 15q13-3 26 0v-4q-13-3-26 0Z" fill="#D8432B"/>' },
    { ko: '단풍', en: 'Maple', fur: 1, a: '<path d="M32 2l3 5 6-2-2 6 5 1-6 5H26l-6-5 5-1-2-6 6 2Z" fill="#E2572B"' + st + '/>' },
    { ko: '눈송이', en: 'Snowy', fur: 3, a: '<path d="M13 18C13 6 21 3 32 3s19 3 19 15Z" fill="#D8432B"' + st + '/><rect x="10" y="14.5" width="44" height="7" rx="3.5" fill="#fff"' + st + '/><circle cx="32" cy="3" r="3.5" fill="#fff"' + st + '/>' },
    { ko: '디제이', en: 'Beats', fur: 2, a: '<path d="M9 28C9 10 20 5 32 5s23 5 23 23" fill="none" stroke="' + INK + '" stroke-width="7"/><path d="M9 28C9 10 20 5 32 5s23 5 23 23" fill="none" stroke="#5CC9B4" stroke-width="3.5"/><rect x="3" y="24" width="9" height="14" rx="4" fill="#5CC9B4"' + st + '/><rect x="52" y="24" width="9" height="14" rx="4" fill="#5CC9B4"' + st + '/>' },
    { ko: '수박', en: 'Melon', fur: 0, a: '<path d="M14 17C14 6 22 2.5 32 2.500S50 6 50 17Z" fill="#5BB45F"' + st + '/><path d="M24 4q-4 5-3 13M32 3v14M40 4q4 5 3 13" fill="none" stroke="#2E7A3E" stroke-width="2.5"/>' },
    { ko: '선글라스', en: 'Shades', fur: 1, a: '<path d="M8 27h48" stroke="' + INK + '" stroke-width="3"/><path d="M11 25h18v5q0 6-8 6-10 0-10-6ZM35 25h18v5q0 6-10 6-8 0-8-6Z" fill="#33302E"' + st + '/><path d="M15 28l3 4M39 28l3 4" stroke="#fff" stroke-opacity=".6" stroke-width="2" stroke-linecap="round"/>' },
    { ko: '만두', en: 'Dumpling', fur: 3, a: '<path d="M18 16C18 8 24 6 28 7l4-5 4 5c4-1 10 1 10 9Z" fill="#FFF6E2"' + st + '/><path d="M28 7l2 5M36 7l-2 5M32 5v6" fill="none"' + st + '/>' },
    { ko: '두건', en: 'Bandana', fur: 2, a: '<path d="M9 23C10 9 20 5 32 5s22 4 23 18Q32 15 9 23Z" fill="#3E7CB1"' + st + '/><g fill="#fff"><circle cx="20" cy="13" r="1.7"/><circle cx="28" cy="9.5" r="1.7"/><circle cx="37" cy="13" r="1.7"/><circle cx="45" cy="12" r="1.7"/></g><path d="M54 21l7-3-1 8Z" fill="#3E7CB1"' + st + '/>' },
    { ko: '버섯', en: 'Shroom', fur: 1, a: '<path d="M27 17v-6h10v6Z" fill="#FFF6E2"' + st + '/><path d="M16 12C16 5 23 1.5 32 1.500S48 5 48 12Q32 15 16 12Z" fill="#D8432B"' + st + '/><g fill="#fff"><circle cx="25" cy="7" r="2"/><circle cx="34" cy="5" r="2"/><circle cx="41" cy="9" r="2"/></g>' },
    { ko: '별밤', en: 'Starry', fur: 2, a: '<path d="M32 0l3.5 7 7.5 1-5.5 5 1.5 7.500L32 17l-7 3.500L26.5 13 21 8l7.5-1Z" fill="#FFD85A"' + st + '/>' },
    { ko: '찜질방', en: 'Sauna', fur: 0, a: '<path d="M12 21C12 9 20 5 32 5s20 4 20 16Q32 13 12 21Z" fill="#FFFDF6"' + st + '/><circle cx="10" cy="18" r="7" fill="#FFFDF6"' + st + '/><circle cx="10" cy="18" r="3" fill="none"' + st + '/><circle cx="54" cy="18" r="7" fill="#FFFDF6"' + st + '/><circle cx="54" cy="18" r="3" fill="none"' + st + '/>' },
    { ko: '탕장님', en: 'The Boss', fur: 3, a: '<path d="M15 17l-2-14 9 6 10-8 10 8 9-6-2 14Z" fill="#FFCB3D"' + st + '/><circle cx="32" cy="11" r="2.3" fill="#D8432B"/>' },
    { ko: '아침탕', en: 'Early Bird', fur: 1, a: '<circle cx="32" cy="9" r="6" fill="#FF8A5B"' + st + '/><path d="M32 0v-1M20 8h-3M47 8h-3M23 1l-2-2M41 1l2-2" fill="none"' + st + '/>' },
    { ko: '단골', en: 'Regular', fur: 0, a: '<rect x="19" y="3" width="26" height="14" rx="4" fill="#5CC9B4"' + st + '/><circle cx="25" cy="10" r="2" fill="#fff"/><path d="M31 8h10M31 12h7" stroke="#fff" stroke-width="2" stroke-linecap="round"/>' },
    { ko: '터줏대감', en: 'Legend', fur: 2, a: '<path d="M10 20Q12 4 32 3t22 17q-6-5-11-3-5-5-11-1-6-4-11 1-5-2-11 3Z" fill="#fff"' + st + '/>' + yuzu(32, 6, 4.5) }
  ];
  var STREAKS = [3, 7, 30]; // 마지막 세 친구는 연속 출석 보상

  function capy(i, opt) {
    opt = opt || {};
    var f = FRIENDS[i] || FRIENDS[0];
    return '<svg class="capy' + (opt.cls ? ' ' + opt.cls : '') + '" viewBox="0 -3 64 66" aria-hidden="true">' + face(f.fur, opt.awake) + f.a + '</svg>';
  }

  // 온천물 색. 서로 헷갈리지 않게 밝기와 색상을 함께 벌려 두었다: [바탕, 물, 이름]
  var BATHS = [
    { deep: '#DCCFB4', water: '#F8F0DC', ko: '우유탕', en: 'milk bath', mark: '유' },
    { deep: '#6FA35A', water: '#98CB80', ko: '쑥탕', en: 'mugwort bath', mark: '쑥' },
    { deep: '#3F8FC4', water: '#74BDE8', ko: '바다탕', en: 'sea bath', mark: '바' },
    { deep: '#DE7488', water: '#F7A6B4', ko: '장미탕', en: 'rose bath', mark: '장' },
    { deep: '#D9AE1E', water: '#F7D74E', ko: '유황탕', en: 'sulfur bath', mark: '황' },
    { deep: '#8E75C4', water: '#B8A2E6', ko: '라벤더탕', en: 'lavender bath', mark: '라' },
    { deep: '#5D6A73', water: '#8996A0', ko: '숯탕', en: 'charcoal bath', mark: '숯' },
    { deep: '#CB6A2E', water: '#EE9455', ko: '황토탕', en: 'clay bath', mark: '흙' },
    { deep: '#2A9C89', water: '#58CDB8', ko: '박하탕', en: 'mint bath', mark: '박' },
    { deep: '#9C3B3B', water: '#CB6260', ko: '홍차탕', en: 'black tea bath', mark: '홍' }
  ];

  var icon = {
    back: '<path d="M15 5l-7 7 7 7"/>', gear: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.500v3M12 18.500v3M2.5 12h3M18.5 12h3M5.3 5.300l2.1 2.100M16.6 16.600l2.1 2.100M18.7 5.300l-2.1 2.100M7.4 16.600l-2.1 2.1"/>',
    undo: '<path d="M8 5L4 9l4 4"/><path d="M4 9h10a5 5 0 010 10h-4"/>', map: '<path d="M4 6l5-2 6 2 5-2v14l-5 2-6-2-5 2ZM9 4v14M15 6v14"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>', lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>',
    share: '<path d="M12 15V4M8 7.500L12 3.500l4 4"/><path d="M6 12v7h12v-7"/>', play: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 9l5 3-5 3Z" fill="currentColor"/>',
    cal: '<rect x="4" y="5" width="16" height="15" rx="2.5"/><path d="M4 10h16M8 3v4M16 3v4"/>', wave: '<path d="M3 9q3-3 6 0t6 0 6 0M3 15q3-3 6 0t6 0 6 0"/>'
  };
  function ic(name) { return '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">' + icon[name] + '</svg>'; }

  var towel = '<svg class="towel" viewBox="0 0 34 24" aria-hidden="true"><path d="M4 4h26q2 0 2 2v12q0 2-2 2H4q-2 0-2-2V6q0-2 2-2Z" fill="#FFFDF6" stroke="' + INK + '" stroke-width="2"/><path d="M8 4v16M12.5 4v16" stroke="#5BA7D6" stroke-width="2.4"/></svg>';
  var yuzuIcon = '<svg class="yz" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="18" r="11" fill="#FFB02E" stroke="' + INK + '" stroke-width="2"/><path d="M10 14q2-4 6-4.5" stroke="#fff" stroke-opacity=".7" stroke-width="2.5" fill="none" stroke-linecap="round"/><path d="M16 7q4-6 10-4-2 6-10 4Z" fill="#4E9A4B" stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"/></svg>';
  var milk = '<svg class="ic-milk" viewBox="0 0 32 32" aria-hidden="true"><path d="M9 4h14l-1.5 4c6 3 6 16 0 20H10.500C4.5 24 4.5 11 10.5 8Z" fill="#FFE98A" stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"/><path d="M9 4h14v3.500H9Z" fill="#4FA66B" stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"/><path d="M10 14q-1 5 .5 9" stroke="#fff" stroke-width="2.5" fill="none" stroke-linecap="round"/></svg>';
  var steamPuff = '<svg viewBox="0 0 32 24" aria-hidden="true"><path d="M8 20a5.5 5.5 0 01-.6-11A7 7 0 0120.5 6.5 6 6 0 0126 20Z" fill="#fff" stroke="#8FB6AE" stroke-width="1.8"/></svg>';

  return { face: face, capy: capy, FRIENDS: FRIENDS, STREAKS: STREAKS, BATHS: BATHS, ic: ic, towel: towel, yuzu: yuzuIcon, milk: milk, steam: steamPuff, INK: INK };
});
