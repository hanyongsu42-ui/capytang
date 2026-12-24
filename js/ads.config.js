/*
 * 광고 설정. AdMob에서 발급받은 "본인" ID를 넣기 전까지는 비워 둔다.
 * 비어 있으면 광고 코드는 아무것도 하지 않고, 보상은 광고 없이 지급된다.
 * 앱 ID(ca-app-pub-…~…)는 여기가 아니라 android.config.json의 admobAppId에 넣는다.
 */
(function (g) {
  g.CAPY_ADS = {
    interstitialId: '',
    rewardedId: '',
    rules: {
      firstStage: 10,          // 10번 판을 깨기 전에는 전면 광고 없음
      minClears: 3,            // 전면 광고 사이에 최소 3판
      minSeconds: 180,         // 전면 광고 사이에 최소 3분
      afterRewardedSeconds: 240, // 보상형 광고를 본 뒤 4분은 전면 광고 없음
      quietMinutes: 30,        // '광고 쉬어가기' 한 번에 30분
      freePerDay: 5            // 광고가 안 뜰 때(오프라인 등) 하루에 그냥 주는 보상 수
    }
  };
})(typeof self !== 'undefined' ? self : this);
