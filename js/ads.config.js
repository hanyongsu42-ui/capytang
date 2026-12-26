/*
 * 광고 설정. AdMob에서 발급받은 "본인" ID를 넣기 전까지는 비워 둔다.
 * 비어 있으면 광고 코드는 아무것도 하지 않고, 보상은 광고 없이 지급된다.
 * 앱 ID(ca-app-pub-…~…)는 여기가 아니라 android.config.json의 admobAppId에 넣는다.
 */
(function (g) {
  g.MT_ADS = {
    interstitialId: '',
    rewardedId: '',
    rules: {
      firstStage: 6,           // 5번 판까지는 전면 광고 없음(규칙을 익히는 동안). 첫 광고는 6번 판
      minClears: 3,            // 전면 광고는 3판에 한 번: 6번, 9번, 12번…  더 뜸하게 하려면 이 숫자를 키운다
      minSeconds: 60,          // 아주 빨리 깨더라도 광고 사이에 최소 1분
      afterRewardedSeconds: 120, // 보상형 광고를 본 뒤 2분은 전면 광고 없음
      quietMinutes: 30,        // '광고 쉬어가기' 한 번에 30분
      freePerDay: 5            // 광고가 안 뜰 때(오프라인 등) 하루에 그냥 주는 보상 수. 상점이 열려 있고 광고가 없을 때도 이만큼만
    }
  };
})(typeof self !== 'undefined' ? self : this);
