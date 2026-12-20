/* ─────────────────────────────────────────────
   간식 서바이버즈 — 도트 스프라이트 정의
   모든 그림은 픽셀 문자열로 직접 그립니다.
   '.' = 투명, 그 외 글자는 팔레트 색.
   ───────────────────────────────────────────── */
(function () {
  'use strict';

  /* ── 팔레트 ───────────────────────────────── */
  var PAL = {
    catP:   { D: '#6b4a33', B: '#f7b96b', C: '#fff4dd', K: '#3a2233', P: '#ff9ec4' },
    dogP:   { D: '#7a4a2b', B: '#e9a25c', C: '#fff4dd', K: '#3a2233', P: '#ff9ec4', E: '#c9814a', N: '#4a2f22' },
    cheese: { D: '#6b4a33', B: '#f2ae62', C: '#fff4dd', K: '#3a2233', P: '#ff8fae' },
    black:  { D: '#2c2231', B: '#544a5e', C: '#9185a0', K: '#ffe066', P: '#ff8fae' },
    grey:   { D: '#4a4753', B: '#a5a3b0', C: '#eceaf3', K: '#3a2233', P: '#ff8fae' },
    shiba:  { D: '#7a4a2b', B: '#e09a55', C: '#fff4dd', K: '#3a2233', P: '#ff8fae', E: '#b9723a', N: '#4a2f22' },
    maltese:{ D: '#a79cae', B: '#fcfaff', C: '#ffffff', K: '#3a2233', P: '#ff8fae', E: '#e8e3ee', N: '#6b6274' },
    balloonCat: { D: '#a8536f', B: '#ffb3c7', C: '#ffe3ec', K: '#7a2c46', P: '#ff7096' },
    balloonDog: { D: '#8a6a3a', B: '#ffd08a', C: '#fff1d6', K: '#7a4a1a', P: '#ff9ec4' },
    chubbyCat: { D: '#b57a3c', B: '#ffcf94', C: '#fff0d2', K: '#6b4a33', P: '#ff9ec4', W: '#e8b06a', N: '#8a4f6a' },
    chubbyDog: { D: '#a8763e', B: '#f7c57e', C: '#fff3de', K: '#7a4a2b', P: '#ff9ec4', E: '#d99a5a', N: '#4a2f22' }
  };

  /* ── 모양 ─────────────────────────────────── */

  /* 플레이어 고양이 (14x14) */
  var CAT14 = [
    '...D......D...',
    '..DBD....DBD..',
    '..DBBD..DBBD..',
    '.DBBBBBBBBBBD.',
    'DBBBBBBBBBBBBD',
    'DBKKBBBBBBKKBD',
    'DBBBBBPPBBBBBD',
    'DBPPBBBBBBPPBD',
    '.DBBBBBBBBBBD.',
    '..DBBBBBBBBD..',
    '..DBCCCCCCBD..',
    '..DBCCCCCCBD..',
    '..DBCCCCCCBD..',
    '..DDDD..DDDD..'
  ];

  /* 플레이어 강아지 시바 (14x14) */
  var DOG14 = [
    '..DBBBBBBBBD..',
    '.DBBBBBBBBBBD.',
    'DEBBBBBBBBBBED',
    'DBBBBBBBBBBBBD',
    'DBKKBBBBBBKKBD',
    'DBBBBCCCCBBBBD',
    'DBBBCCNNCCBBBD',
    'DBBBBCCCCBBBBD',
    '.DBBBBBBBBBBD.',
    '..DBBBBBBBBD..',
    '..DBCCCCCCBD..',
    '..DBCCCCCCBD..',
    '..DBCCCCCCBD..',
    '..DDDD..DDDD..'
  ];

  /* 잡몹 고양이 (12x12) */
  var CAT12 = [
    '..D......D..',
    '.DBD....DBD.',
    '.DBBD..DBBD.',
    'DBBBBBBBBBBD',
    'DBKKBBBBKKBD',
    'DBBBBBBBBBBD',
    'DBBBBPPBBBBD',
    'DBBBBBBBBBBD',
    '.DBBBBBBBBD.',
    '.DBBBBBBBBD.',
    '..DBBBBBBD..',
    '..DD.DD.DD..'
  ];

  /* 잡몹 강아지 (12x12) */
  var DOG12 = [
    '............',
    '.DBBBBBBBBD.',
    'DEBBBBBBBBED',
    'DBBBBBBBBBBD',
    'DBKKBBBBKKBD',
    'DBBBCCCCBBBD',
    'DBBBCCNNCCBD',
    'DBBBCCCCBBBD',
    '.DBBBBBBBBD.',
    '..DBBBBBBD..',
    '..DDDDDDDD..',
    '............'
  ];

  /* 식빵 굽는 자세 (12x9) */
  var LOAF12 = [
    '............',
    '..D......D..',
    '.DBD....DBD.',
    '.DBBBBBBBBD.',
    'DBBBBBBBBBBD',
    'DBDDBBBBDDBD',
    'DBBBBBBBBBBD',
    '.DBBBBBBBBD.',
    '.DDDDDDDDDD.'
  ];

  /* 배 까고 자는 자세 (12x9) */
  var SLEEP12 = [
    '..D......D..',
    '..D......D..',
    '.DBBBBBBBBD.',
    'DBDDBBBBDDBD',
    'DBBBBBBBBBBD',
    '.DBCCCCCCBD.',
    '.DBCCCCCCBD.',
    '..DBBBBBBD..',
    '...DDDDDD...'
  ];

  /* 동글동글 풍선 (16x14) — 귀가 달린 냥/멍 풍선 */
  var BALLOON16 = [
    '..DD.DDDDDD.DD..',
    '..DBDDBBBBDDBD..',
    '..DBBBBBBBBBBD..',
    '.DBBBBBBBBBBBBD.',
    'DBBBBBBBBBBBBBBD',
    'DBBKKBBBBBBKKBBD',
    'DBBBBBBBBBBBBBBD',
    'DBBPPBBBBBBPPBBD',
    'DBBBBBBPPBBBBBBD',
    'DBBBBBBBBBBBBBBD',
    '.DBBBBBBBBBBBBD.',
    '..DDBBBBBBBBDD..',
    '...DDDDDDDDDD...',
    '...DBD....DBD...'
  ];

  /* 돼냥이 (18x16) — 통통하게 부푼 고양이 */
  var CHUBBY_CAT = [
    '..D............D..',
    '.DBD..........DBD.',
    '.DBBD........DBBD.',
    '.DBBBD......DBBBD.',
    'DBBBBBBBBBBBBBBBBD',
    'DBBKKBBBBBBBBKKBBD',
    'DBBKKBBBBBBBBKKBBD',
    'DBBBBBBBPPBBBBBBBD',
    'DBPBBBBBBBBBBBBPBD',
    'DPBBBBBBBBBBBBBBPD',
    '.DBBBBBBBBBBBBBBD.',
    '.DBBBBBBBBBBBBBBD.',
    'DBBBBBBBBBBBBBBBBD',
    'DBBBBBBBBBBBBBBBBD',
    '.DDBBDDDDDDDDBBDD.',
    '..DDD..DDDD..DDD..'
  ];

  /* 돼멍이 (18x16) — 통통하게 부푼 시바견 */
  var CHUBBY_DOG = [
    '..DD..........DD..',
    '..DED........DED..',
    '..DEED......DEED..',
    '.DBBBBBBBBBBBBBBD.',
    'DBBBBBBBBBBBBBBBBD',
    'DBKKBBBBBBBBBBKKBD',
    'DBKKBBBBBBBBBBKKBD',
    'DBPBBBBBBBBBBBBPBD',
    'DBBBBBBCCCCBBBBBBD',
    'DBBBBBBCNNCBBBBBBD',
    'DBBBBBBCCCCBBBBBBD',
    '.DBBBBBBBBBBBBBBD.',
    '.DBBBBBBBBBBBBBBD.',
    'DBBBBBBBBBBBBBBBBD',
    '.DDBBDDDDDDDDBBDD.',
    '..DDD..DDDD..DDD..'
  ];

  /* 황금 간식 상자 (13x12) */
  var CHEST13 = [
    '..DDDDDDDDD..',
    '.DGGGGGGGGGD.',
    'DGGLLGGLLGGGD',
    'DGGGGGGGGGGGD',
    'DGYYYYYYYYYGD',
    'DGGGGGGGGGGGD',
    'DGYYYYYYYYYGD',
    'DGGGGGGGGGGGD',
    'DGYYYYYYYYYGD',
    'DGGGGGGGGGGGD',
    '.DGGGGGGGGGD.',
    '..DDDDDDDDD..'
  ];

  /* 왕 경험치 하트 (9x8) */
  var HEART9 = [
    '.DD...DD.',
    'DGGD.DGGD',
    'DGGGDGGGD',
    'DGLLGGGGD',
    '.DGGGGGD.',
    '..DGGGD..',
    '...DGD...',
    '....D....'
  ];

  /* 왕관 (12x4) */
  var CROWN12 = [
    '.D...D...D..',
    'DGD.DGD.DGD.',
    'DGYYYYYYYYGD',
    '.DDDDDDDDDD.'
  ];

  /* 하트 (7x6) */
  var HEART7 = [
    '.DD.DD.',
    'DQQQQQD',
    'DQPQQQD',
    '.DQQQD.',
    '..DQD..',
    '...D...'
  ];

  /* 츄르 (10x4) */
  var CHURU10 = [
    '..DDDDDDD.',
    '.DWWWWWWPD',
    '.DWWWWWWPD',
    '..DDDDDDD.'
  ];

  /* 개껌 뼈다귀 (10x6) */
  var GUM10 = [
    '.DD....DD.',
    'DWWD..DWWD',
    'DWWWDDWWWD',
    'DWWWWWWWWD',
    '.DWWWWWWD.',
    '..DDDDDD..'
  ];

  /* 연어 쿠키 (8x8) */
  var COOKIE8 = [
    '..DDDD..',
    '.DLLLLD.',
    'DLLSLLLD',
    'DLSSLLLD',
    'DLLLSSLD',
    'DLLSLLLD',
    '.DLLLLD.',
    '..DDDD..'
  ];

  /* 고구마 말랭이 (10x6) */
  var POTATO10 = [
    '...DDDDD..',
    '.DGGGGGGD.',
    'DGGLLGGGGD',
    'DGGGGLGGGD',
    '.DGGGGGGD.',
    '..DDDDDD..'
  ];

  /* 참치캔 (8x7) */
  var TUNA8 = [
    '.DDDDDD.',
    'DCCCCCCD',
    'DRRRRRRD',
    'DRRWWRRD',
    'DRRRRRRD',
    'DCCCCCCD',
    '.DDDDDD.'
  ];

  /* 패시브 전용 아이콘 */
  /* 간식 주머니 (10x9) */
  var POUCH10 = [
    '..DD..DD..',
    '.DLLDDLLD.',
    '..DRRRRD..',
    '.DYYYYYYD.',
    'DYLLLLLLYD',
    'DYYRRRRYYD',
    'DYYYRRYYYD',
    'DYYYYYYYYD',
    '.DDDDDDDD.'
  ];

  /* 자석 목줄 (10x9) */
  var COLLAR10 = [
    '..DDDDDD..',
    '.DPRRRRPD.',
    'DPRDDDDPRD',
    'DRD....DRD',
    'DRD.DD.DRD',
    '.DRDGGDRD.',
    '..DGLLGD..',
    '..DGGGGD..',
    '...DDDD...'
  ];

  /* 발바닥 젤리 (10x9) */
  var PAW10 = [
    '.DD.DD.DD.',
    'DPLDPPDLPD',
    '.DD.DD.DD.',
    '..DDDDDD..',
    '.DPPLLLPD.',
    'DPPPPPPPPD',
    'DPPPPPPPPD',
    '.DPPPPPPD.',
    '..DDDDDD..'
  ];

  /* 커다란 밥그릇 (10x8) */
  var BOWL10 = [
    '..DD..DD..',
    '.DKLDDKLD.',
    'DKLKLKLKLD',
    'DDDDDDDDDD',
    'DMMMMLLMMD',
    'DMMMMMMMMD',
    '.DMMMMMMD.',
    '..DDDDDD..'
  ];

  /* 발바닥 코인 (12x12) — 노란 동전에 동물 발바닥 무늬 */
  var PAW_COIN12 = [
    '..DDDDDDDD..',
    '.DGGGGGGGGD.',
    'DGGLLGGGGGGD',
    'DGGPPGPPGPPD',
    'DGGPPGPPGPPD',
    'DGGGGGGGGGGD',
    'DGGGGPPPPGGD',
    'DGGGPPPPPPGD',
    'DGGGPPPPPPGD',
    'DGGGGPPPPGGD',
    '.DGGGGGGGGD.',
    '..DDDDDDDD..'
  ];

  /* ── 생성기 ───────────────────────────────── */
  function makeSprite(rows, pal) {
    var w = 0, i;
    for (i = 0; i < rows.length; i++) {
      if (rows[i].length > w) w = rows[i].length;
    }
    var h = rows.length;
    var c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    var g = c.getContext('2d');
    if (g) {
      g.imageSmoothingEnabled = false;
      for (var y = 0; y < h; y++) {
        var row = rows[y];
        for (var x = 0; x < row.length; x++) {
          var ch = row.charAt(x);
          if (ch === '.' || ch === ' ') continue;
          var col = pal[ch];
          if (!col) continue;
          g.fillStyle = col;
          g.fillRect(x, y, 1, 1);
        }
      }
    }
    return { canvas: c, w: w, h: h };
  }

  var SPR = {};

  /* 플레이어 */
  SPR.player_cat = makeSprite(CAT14, PAL.catP);
  SPR.player_dog = makeSprite(DOG14, PAL.dogP);

  /* 잡몹 + 자세 변형 */
  var MOBS = {
    cat_cheese: ['cat', CAT12, PAL.cheese],
    cat_black:  ['cat', CAT12, PAL.black],
    cat_grey:   ['cat', CAT12, PAL.grey],
    dog_shiba:  ['dog', DOG12, PAL.shiba],
    dog_maltese:['dog', DOG12, PAL.maltese]
  };

  Object.keys(MOBS).forEach(function (key) {
    var def = MOBS[key];
    SPR[key] = makeSprite(def[1], def[2]);
    SPR[key + '_loaf'] = makeSprite(LOAF12, def[2]);
    SPR[key + '_sleep'] = makeSprite(SLEEP12, def[2]);
  });

  /* 보스용 큰 몸 (플레이어 도트를 확대해 사용) */
  SPR.boss_cat = SPR.player_cat;
  SPR.boss_dog = SPR.player_dog;

  /* 풍선 (보스용 · 분홍) */
  SPR.balloon_cat = makeSprite(BALLOON16, PAL.balloonCat);
  SPR.balloon_dog = makeSprite(BALLOON16, PAL.balloonDog);
  /* 돼냥이 · 돼멍이 (플레이어용 — 통통 전용 도트) */
  SPR.chubby_cat = makeSprite(CHUBBY_CAT, PAL.chubbyCat);
  SPR.chubby_dog = makeSprite(CHUBBY_DOG, PAL.chubbyDog);
  SPR.balloon_p_cat = SPR.chubby_cat;
  SPR.balloon_p_dog = SPR.chubby_dog;

  /* 보스 처치 보상 */
  SPR.chest = makeSprite(CHEST13, { D: '#8a5a1e', G: '#f4b64a', L: '#ffe9a8', Y: '#c8822a' });
  SPR.heart_gold = makeSprite(HEART9, { D: '#8a5a1e', G: '#ffcf5c', L: '#fff4cf' });

  /* 소품 */
  SPR.crown = makeSprite(CROWN12, { D: '#8a5a1e', G: '#ffcf5c', Y: '#fff0b8' });
  SPR.heart = makeSprite(HEART7, { D: '#7a2c46', Q: '#ff6f9c', P: '#ffd0de' });
  SPR.churu = makeSprite(CHURU10, { D: '#7a5a4a', W: '#fff6ec', P: '#ff8fb0' });
  SPR.gum = makeSprite(GUM10, { D: '#8a7a5a', W: '#fffaf0' });
  SPR.cookie = makeSprite(COOKIE8, { D: '#a9713f', L: '#f2c98a', S: '#ff8f9e' });
  SPR.potato = makeSprite(POTATO10, { D: '#7a4415', G: '#c9772e', L: '#e8a95c' });
  SPR.tuna = makeSprite(TUNA8, { D: '#4a4a58', C: '#d8dee9', R: '#6c9bd2', W: '#ffffff' });

  /* 패시브 전용 아이콘 */
  SPR.icon_pouch = makeSprite(POUCH10, { D: '#7a4415', Y: '#f2c078', L: '#ffe9b8', R: '#ff7fa6' });
  SPR.icon_collar = makeSprite(COLLAR10, { D: '#5a3240', R: '#58b4e8', P: '#9cd8f8', G: '#ffcf5c', L: '#fff4cf' });
  SPR.icon_jelly = makeSprite(PAW10, { D: '#7a2c46', P: '#ff8fb0', L: '#ffd8e4' });
  SPR.icon_bowl = makeSprite(BOWL10, { D: '#4a2f22', K: '#b97a45', L: '#ffe9b8', M: '#67c8a3' });

  /* 메타 재화 — 발바닥 코인 */
  SPR.paw_coin = makeSprite(PAW_COIN12, { D: '#8a5a1e', G: '#ffd257', L: '#fff3b0', P: '#9a5a1a' });

  window.SPR = SPR;
  window.SPRITE_MAKE = makeSprite;
})();
