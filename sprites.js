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

  /* ── v2.2: 포만감 하트 (8x7) — 채워진 칸 / 빈 칸(어두운 도트 윤곽선) ── */
  var FULL_HEART_ON = [
    '.DD..DD.',
    'DLLDDPPD',
    'DLLPPPPD',
    'DLPPPPPD',
    '.DPPPPD.',
    '..DPPD..',
    '...DD...'
  ];

  var FULL_HEART_OFF = [
    '.DD..DD.',
    'D..DD..D',
    'D......D',
    'D......D',
    '.D....D.',
    '..D..D..',
    '...DD...'
  ];

  /* ── v2.2: 상점 아이템 아이콘 (14x14) ──────── */
  /* 마법의 게임 배속 — 비밀의 회중시계 */
  var SHOP_SPEED14 = [
    '.....DDDD.....',
    '....DccccD....',
    '...DDCCCCDD...',
    '..DCCLLLLCCD..',
    '.DCCLLoLLLCCD.',
    '.DCCLLoLLLCCD.',
    '.DCCLLoLLLCCD.',
    '.DCCLLoooLCCD.',
    '.DCCLLLLLLCCD.',
    '..DCCLLLLCCD..',
    '...DCCCCCCD...',
    '....DccccD....',
    '.....DDDD.....',
    '..............'
  ];

  /* 다 보여 지도 — 붉은 X 표시가 있는 양피지 */
  var SHOP_MAP14 = [
    '..DDDDDDDDDD..',
    '.DSSSSSSSSSSD.',
    '.DssssssssssD.',
    '.DssssssssssD.',
    '.DsssssseessD.',
    '.DssssssesssD.',
    '.DsssssseessD.',
    '.DsossssssssD.',
    '.DssssossssoD.',
    '.DssssssssssD.',
    '.DSSSSSSSSSSD.',
    '..DDDDDDDDDD..',
    '..............',
    '..............'
  ];

  /* ── v2.2: 바하4 상인 패러디 — 턱시도 고양이 상인 (32x40) ──
     어두운 후드 코트 + 귀 달린 두건 + 보라색 스카프 + 큰 배낭,
     코트를 젖혀 안쪽에 회중시계·지도·사료 통·주머니를 주렁주렁,
     검은 털에 흰 주둥이·턱, 노란 눈. */
  var NPC_MERCHANT = [
    '...........oggo....oggo.........',
    '..........ogddgo..ogddgo........',
    '..........oGdddoooodddGo........',
    '.........oGggggggggGgggo........',
    '.ooooooooooogggggggggoo.........',
    'obbbrbbbrbbgggGGGGGgggo.........',
    'obBbbbrbbbggGGkkkkkGGggo........',
    'obBbbbrnnnggGkkkkkkkGggo........',
    'obBbbbrnnggGGyykkkyyGGdgo.......',
    'obbbbbrnngGGkyakkkaykGdgo.......',
    'obnnnnrnngGGkkwzzwwkkGdgo.......',
    'obnnnnrnnGGGkwwwkwwwkGdgo.......',
    'obnnnnrnngGWWkWwwwWkWWgdo.......',
    'ommmbbrnnnPPppkwwwkppppdooooo...',
    'omMmmoggggppPpppppppppqdgggggo..',
    'mmMmmogGGPpppqpppppcqqgGGGgwWwo.',
    'ommmmggggrPpgggggggcgllggggWwWo.',
    'ommmoGggdprpdggggglcllFFFFggwo..',
    '.ooooGggdprpdggdllccclffffdggo..',
    '....oGggdqpmdggdlccoCcfCCfdggo..',
    '....oGggdqgqrggdlccoocfCffdggGo.',
    '....oGggdGggmggdlcCCCcffffdggGo.',
    '....oGggdGggdrgdllcccclllldggGo.',
    '....oGggdGggdrgdlllllSSSSSdggGo.',
    '....oGggdGdgdgrdlMMMMsosesdggGo.',
    '....oGgggGdgdggdlmmmmsoeesdggGo.',
    '...ogggggGdgdggdlffffSsssSdggGo.',
    '...oggggGgddgggdlmCCmllRlldggGo.',
    '...ogwWwGgddgggdlmmmmlleeldgggGo',
    '...ogWwWGgddgggdlllllllelldgggGo',
    '..ooggwgGgddgggdlBBBBBBBBldgggGo',
    '.okkggGgGdgdgggdlBBBBBBBBldgggGo',
    'okkkgGggGdgdgggdlbbbcbbbbldgggGo',
    'okkggGggGdgdgggdlbbbcbbbbldgggGo',
    'kkkggGgGdgdgggdlbbbbbbbnldgggGo',
    'wwkggGggGdXxxxgdlXxxxllllldgggGo',
    'wwwdgGdggdxxxXgdgxxxXooooogggggo',
    'ooooooooooxxxxoooxxxxo....ooooo.',
    '........ooXxxxo.oXxxxoo.........',
    '.......oxxxxxxo.oxxxxxxo........'
  ];

  /* ── v2.3.1: 상인 화난 표정 (10번 넘게 연타하면 하악질) ──
     NPC_MERCHANT를 바탕으로 눈썹이 사납게 치켜올라가고(V자),
     눈매가 매서워지며(찢어진 눈), 입을 벌려 하얀 송곳니가 드러난다. */
  var NPC_MERCHANT_ANGRY = [
    '...........oggo....oggo.........',
    '..........ogddgo..ogddgo........',
    '..........oGdddoooodddGo........',
    '.........oGggggggggGgggo........',
    '.ooooooooooogggggggggoo.........',
    'obbbrbbbrbbgggGGGGGgggo.........',
    'obBbbbrbbbggGGwkkkwGGggo........',
    'obBbbbrnnnggGwwkkkwwGggo........',
    'obBbbbrnnggGGyywkwyyGGdgo.......',
    'obbbbbrnngGGkkakkkakkGdgo.......',
    'obnnnnrnngGGkkwzzwwkkGdgo.......',
    'obnnnnrnnGGGkwwooowwkGdgo.......',
    'obnnnnrnngGWWkwooowkWWgdo.......',
    'ommmbbrnnnPPppkwowkppppdooooo...',
    'omMmmoggggppPpppppppppqdgggggo..',
    'mmMmmogGGPpppqpppppcqqgGGGgwWwo.',
    'ommmmggggrPpgggggggcgllggggWwWo.',
    'ommmoGggdprpdggggglcllFFFFggwo..',
    '.ooooGggdprpdggdllccclffffdggo..',
    '....oGggdqpmdggdlccoCcfCCfdggo..',
    '....oGggdqgqrggdlccoocfCffdggGo.',
    '....oGggdGggmggdlcCCCcffffdggGo.',
    '....oGggdGggdrgdllcccclllldggGo.',
    '....oGggdGggdrgdlllllSSSSSdggGo.',
    '....oGggdGdgdgrdlMMMMsosesdggGo.',
    '....oGgggGdgdggdlmmmmsoeesdggGo.',
    '...ogggggGdgdggdlffffSsssSdggGo.',
    '...oggggGgddgggdlmCCmllRlldggGo.',
    '...ogwWwGgddgggdlmmmmlleeldgggGo',
    '...ogWwWGgddgggdlllllllelldgggGo',
    '..ooggwgGgddgggdlBBBBBBBBldgggGo',
    '.okkggGgGdgdgggdlBBBBBBBBldgggGo',
    'okkkgGggGdgdgggdlbbbcbbbbldgggGo',
    'okkggGggGdgdgggdlbbbcbbbbldgggGo',
    'kkkggGgGdgdgggdlbbbbbbbnldgggGo',
    'wwkggGggGdXxxxgdlXxxxllllldgggGo',
    'wwwdgGdggdxxxXgdgxxxXooooogggggo',
    'ooooooooooxxxxoooxxxxo....ooooo.',
    '........ooXxxxo.oXxxxoo.........',
    '.......oxxxxxxo.oxxxxxxo........'
  ];

  var NPC_PAL = {
    o: '#1a141f', k: '#2e2633', K: '#473c50', w: '#f5f0f4', W: '#c9bcc9',
    y: '#ffe14d', a: '#e0a51f', z: '#ff9ec4',
    g: '#4a4552', G: '#666072', d: '#36323e', l: '#221d29',
    p: '#7b50a6', P: '#a27ad0', q: '#59367e',
    b: '#a98b5e', B: '#cdb083', n: '#7c6543',
    r: '#7a4a2b', R: '#a3673d',
    m: '#9aa3ad', M: '#d7dde3',
    c: '#f2c24a', C: '#ffe9a8',
    s: '#e6cf95', S: '#b89e63',
    f: '#c9772e', F: '#f0a050', e: '#9a3f30',
    x: '#33261f', X: '#55412f'
  };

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

  /* v2.2 — 도트 포만감 게이지(하트) · 상점 아이템 · 턱시도 고양이 상인 */
  SPR.full_on = makeSprite(FULL_HEART_ON, { D: '#5a3240', L: '#fff3b0', P: '#ffcf5c' });
  SPR.full_off = makeSprite(FULL_HEART_OFF, { D: '#7d6a76' });
  SPR.shop_speed = makeSprite(SHOP_SPEED14, { D: '#5a3240', C: '#ffd257', c: '#e0a02c', L: '#fff3b0', o: '#7a4a2b' });
  SPR.shop_map = makeSprite(SHOP_MAP14, { D: '#5a3a2a', S: '#c9ae72', s: '#f2dfa8', e: '#e0455f', o: '#a9713f' });
  SPR.npc_merchant = makeSprite(NPC_MERCHANT, NPC_PAL);
  SPR.npc_merchant_angry = makeSprite(NPC_MERCHANT_ANGRY, NPC_PAL);

  /* ── v2.3: 시스템 이모지를 대신하는 UI 도트 아이콘 ──
     자물쇠 · 음표 · 종 · 스피커(켜짐/꺼짐) · 지도 · 일시정지 · 경고 · 플레이 · 다시하기 · 발바닥 · 카트 · 빨리감기 · 하트 */
  var UI_PAL = {
    D: '#3a2233', W: '#fff4dd', L: '#fff3b0', G: '#ffd257', g: '#e0a02c',
    P: '#ff8fb0', p: '#ff5f8d', B: '#7cc4f0', b: '#a9dcff',
    N: '#9a86e8', n: '#cfc4ff', R: '#e0455f', S: '#f2dfa8', s: '#c9ae72',
    C: '#ffd0de', c: '#ff9ec4'
  };

  var ICO_LOCK = [
    '..DDDD..',
    '.DWWWWD.',
    '.DW..WD.',
    '.DW..WD.',
    'DDDDDDDD',
    'DGGGGGGD',
    'DGGLLGGD',
    'DGGDDGGD',
    'DGGGGGGD',
    'DDDDDDDD'
  ];

  var ICO_NOTE = [
    '......DD',
    '.....DND',
    '.....DND',
    '.....DND',
    '.....DND',
    '..DD.DND',
    '.DNNDDND',
    'DNNNNDD.',
    'DNNNDD..',
    '.DDD....'
  ];

  var ICO_BELL = [
    '...DD...',
    '..DGGD..',
    '.DGGGGD.',
    '.DGLLGD.',
    '.DGLLGD.',
    'DGGLLGGD',
    'DGGGGGGD',
    'DDDDDDDD',
    '...DD...'
  ];

  var ICO_SPEAKER_ON = [
    '...DD....',
    '..DCCD.p.',
    '.DCCCD..p',
    'DCCCCD.pp',
    'DCCCCD.pp',
    'DCCCCD.pp',
    '.DCCCD..p',
    '..DCCD.p.',
    '...DD....'
  ];

  var ICO_SPEAKER_OFF = [
    '...DD.....',
    '..DCCD....',
    '.DCCCD.R.R',
    'DCCCCD..R.',
    'DCCCCD.R.R',
    'DCCCCD..R.',
    '.DCCCD.R.R',
    '..DCCD....',
    '...DD.....'
  ];

  var ICO_MAP = [
    '.DDDDDDD.',
    'DSSSSSSSD',
    'DSsssssSD',
    'DSsR.RsSD',
    'DSssRssSD',
    'DSsR.RsSD',
    'DSsssssSD',
    'DSSSSSSSD',
    '.DDDDDDD.'
  ];

  var ICO_PAUSE = [
    'DD...DD',
    'DPD.DPD',
    'DPD.DPD',
    'DPD.DPD',
    'DPD.DPD',
    'DPD.DPD',
    'DPD.DPD',
    'DD...DD'
  ];

  var ICO_WARN = [
    '....D....',
    '...DGD...',
    '...DGD...',
    '..DGLGD..',
    '..DG.GD..',
    '.DGGLGGD.',
    '.DGGDGGD.',
    'DGGGDGGGD',
    'DGGGGGGGD',
    'DDDDDDDDD'
  ];

  var ICO_PLAY = [
    'DDD.....',
    'DGGD....',
    'DGGGD...',
    'DGGGGD..',
    'DGGGGGD.',
    'DGGGGD..',
    'DGGGD...',
    'DGGD....',
    'DDD.....'
  ];

  var ICO_RETRY = [
    '..DDDD..D',
    '.DBBBBDDD',
    'DBB..DB.D',
    'DBB...D..',
    'DBB......',
    'DBB.....D',
    'DBB...DBD',
    '.DBBBBDD.',
    '..DDDD...'
  ];

  var ICO_PAW = [
    '.DD.DD.DD.',
    'DbBDbBDbBD',
    '.DD.DD.DD.',
    '..DDDDDD..',
    '.DbbBLLbD.',
    'DbbbbbbbbD',
    'DbbbbbbbbD',
    '.DbbbbbbD.',
    '..DDDDDD..'
  ];

  var ICO_CART = [
    'DD........',
    'DCD.......',
    'DCDDDDDDD.',
    '.DCCCCCCCD',
    '.DCCCCCCCD',
    '..DCCCCCD.',
    '..DCCCCD..',
    '...DDDD...',
    '..DD..DD..',
    '..DD..DD..'
  ];

  var ICO_FF = [
    'DD...DD....',
    'DGD.DGD....',
    'DGGDDGGD...',
    'DGGGGGGGD..',
    'DGGGGGGGGD.',
    'DGGGGGGGD..',
    'DGGDDGGD...',
    'DGD.DGD....',
    'DD...DD....'
  ];

  var ICO_HEART = [
    '.DD.DD.',
    'DppPppD',
    'DpLpppD',
    '.DpppD.',
    '..DpD..',
    '...D...'
  ];

  SPR.ico_lock = makeSprite(ICO_LOCK, UI_PAL);
  SPR.ico_note = makeSprite(ICO_NOTE, UI_PAL);
  SPR.ico_bell = makeSprite(ICO_BELL, UI_PAL);
  SPR.ico_speaker_on = makeSprite(ICO_SPEAKER_ON, UI_PAL);
  SPR.ico_speaker_off = makeSprite(ICO_SPEAKER_OFF, UI_PAL);
  SPR.ico_map = makeSprite(ICO_MAP, UI_PAL);
  SPR.ico_pause = makeSprite(ICO_PAUSE, UI_PAL);
  SPR.ico_warn = makeSprite(ICO_WARN, UI_PAL);
  SPR.ico_play = makeSprite(ICO_PLAY, UI_PAL);
  SPR.ico_play_w = makeSprite(ICO_PLAY, { D: UI_PAL.D, G: '#fff4dd' });
  SPR.ico_retry = makeSprite(ICO_RETRY, UI_PAL);
  SPR.ico_paw = makeSprite(ICO_PAW, UI_PAL);
  SPR.ico_cart = makeSprite(ICO_CART, UI_PAL);
  SPR.ico_ff = makeSprite(ICO_FF, UI_PAL);
  SPR.ico_heart = makeSprite(ICO_HEART, UI_PAL);

  /* ── v2.4: 30분 완주 클리어 엔딩 컷신용 도트 스프라이트 ──
     빈 간식 바구니 · 쌍알람 자명종 · 파란 간식 포대(산더미 연출용) */
  var BASKET10 = [
    '..DDDDDD..',
    '.DLLLLLLD.',
    '.DL....LD.',
    'DDDDDDDDDD',
    'DWLLWLLWLD',
    'DLLWLLWLLD',
    'DWLLWLLWLD',
    'DLLWLLWLLD',
    '.DLLLLLLD.',
    '..DDDDDD..'
  ];

  var ALARM12 = [
    '..DD....DD..',
    '.DGGD..DGGD.',
    '.DGLD..DLGD.',
    '.DDDDDDDDDD.',
    'DRRRRRRRRRRD',
    'DRWWWWWWWWRD',
    'DRWWWKWWWWRD',
    'DRWWWKWWWWRD',
    'DRWWWKKWWWRD',
    'DRWWWWWWWWRD',
    '.DRRRRRRRRD.',
    '..DD....DD..'
  ];

  SPR.icon_pouch_alt = makeSprite(POUCH10, { D: '#3f4a6b', Y: '#9fc4f0', L: '#e8f3ff', R: '#ffd257' });
  SPR.basket = makeSprite(BASKET10, { D: '#6a3d1e', L: '#d99a52', W: '#f2c078' });
  SPR.alarm_clock = makeSprite(ALARM12, { D: '#3a2233', R: '#e0455f', G: '#ffd257', L: '#fff4bd', W: '#fff4dd', K: '#4a2f22' });

  window.SPR = SPR;
  window.SPRITE_MAKE = makeSprite;
})();
