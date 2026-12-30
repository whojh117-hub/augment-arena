// 자동 생성 파일입니다. 직접 고치지 말고 index.html을 고친 뒤 `node tools/build.mjs`를 실행하세요.
// ===== ENGINE START =====
let W = 960, H = 540; const R = 20;      // 맵 크기(서바이벌은 더 큼). 기본은 960×540
const setWorld = (w, h) => { W = w; H = h; };
const WIN = 3, COUNT_TIME = 3, ROUNDEND_TIME = 2.8, OT_START = 40;   // 전투 40초가 지나면 서든데스: 모든 피해 2배
const OT_DMG_MUL = 2;
const DASH = { cd: 5, time: 0.28, speed: 640 };   // 대시: 사용 중 무적, 쿨타임 5초
const STL_MUL = 1.2;                               // 은신 중 이동속도 배수
const ATK_BUFFER = 0.3;                            // 공격 버튼을 톡 눌렀을 때, 쿨타임이 끝날 때까지 기다려 주는 시간
// ─────────────────────────────────────────────────────────────
// 맵. walls: 벽 목록, fx: 라운드 시작 전에 보여 줄 추가 효과 설명. 1칸 = 70px 기준.
//  speedMul(이동속도 배수) / bolt(번개) / heat(고정 피해) / ess(정수) 가 있으면 그 효과가 켜짐
// ─────────────────────────────────────────────────────────────
const MAPS = {
  basic: { id: 'basic', name: '기본', icon: '🏟️', fx: '추가 효과 없음', bg: '#131923', grid: '#1b2331', wall: '#2b3447', line: '#4a5a78',
    walls: [{ x: 450, y: 200, w: 60, h: 140 }, { x: 250, y: 90, w: 50, h: 50 }, { x: 250, y: 400, w: 50, h: 50 }, { x: 660, y: 90, w: 50, h: 50 }, { x: 660, y: 400, w: 50, h: 50 }] },
  waste: { id: 'waste', name: '황무지', icon: '🏜️', fx: '날아오는 모래로 모든 플레이어 이동속도 20% 감소', speedMul: 0.8, bg: '#2a2218', grid: '#352b1d', wall: '#6b5638', line: '#9b7f52',
    walls: [{ x: 260, y: 110, w: 60, h: 60 }, { x: 640, y: 370, w: 60, h: 60 }, { x: 420, y: 330, w: 60, h: 60 }, { x: 480, y: 150, w: 60, h: 60 }] },      // 180도 돌려도 같은 모양(대각선 대칭)
  temple: { id: 'temple', name: '신전', icon: '🏛️', fx: '5초마다 번개가 떨어져요 (빨간 원 경고 1초 뒤 30 피해)', bolt: { first: 4, every: 5, warn: 1, r: 70, dmg: 30 }, bg: '#1a1a22', grid: '#242430', wall: '#4a4660', line: '#8f86b8',
    walls: [{ x: 375, y: 165, w: 70, h: 24 }, { x: 375, y: 165, w: 24, h: 70 }, { x: 515, y: 165, w: 70, h: 24 }, { x: 561, y: 165, w: 24, h: 70 },
            { x: 375, y: 351, w: 70, h: 24 }, { x: 375, y: 305, w: 24, h: 70 }, { x: 515, y: 351, w: 70, h: 24 }, { x: 561, y: 305, w: 24, h: 70 }] },      // 가운데 3x3칸 사각형의 네 모서리만 ㄱ·ㄴ자 벽(상하좌우 가운데는 열려 있음)
  hell: { id: 'hell', name: '지옥', icon: '🔥', fx: '뜨거운 공기로 1초마다 체력 1 고정 피해 · 가운데 정수: 체력 +10(25초마다 재생성)', heat: { every: 1, dmg: 1 }, ess: { first: 5, respawn: 25, heal: 10, r: 16 }, bg: '#220f0f', grid: '#2e1515', wall: '#5a2a24', line: '#c0553a',
    walls: [{ x: 170, y: 165, w: 70, h: 210 }, { x: 720, y: 165, w: 70, h: 210 }, { x: 400, y: 80, w: 50, h: 50 }, { x: 510, y: 80, w: 50, h: 50 }, { x: 400, y: 410, w: 50, h: 50 }, { x: 510, y: 410, w: 50, h: 50 }] },
};
const MAP_ORDER = ['basic', 'waste', 'temple', 'hell'];
const pickMap = () => MAP_ORDER[Math.floor(Math.random() * MAP_ORDER.length)];
let WALLS = MAPS.basic.walls;      // 지금 계산 중인 게임의 벽 (Game.update가 시작할 때 자기 맵으로 바꿈)
const SPAWN = [{ x: 90, y: 270 }, { x: 870, y: 270 }];
const SPAWN4 = [{ x: 90, y: 180 }, { x: 90, y: 360 }, { x: 870, y: 180 }, { x: 870, y: 360 }];      // 2대2: 0·1번 왼쪽 팀, 2·3번 오른쪽 팀
const SURV_SIZE = 2300, SURV_C = SURV_SIZE / 2, SURV_R = 850;      // 서바이벌 맵: 한 변 2300 (원형 구역은 2단계에서)
// 서바이벌 맵 (맵 편집기에서 '내보내기'한 코드를 여기에 붙여 넣으면 바뀝니다): walls=벽(rock 바위·tree 나무), grass=풀(들어가면 은신), pond=웅덩이(둔화), starts=시작 위치 8곳
const SURV_MAP = {"v":1,"walls":[{"x":1301,"y":512,"w":90,"h":110,"k":"rock"},{"x":1384,"y":378,"w":116,"h":92,"k":"rock"},{"x":648,"y":788,"w":68,"h":93,"k":"rock"},{"x":758,"y":793,"w":96,"h":76,"k":"rock"},{"x":1254,"y":1593,"w":86,"h":96,"k":"rock"},{"x":1361,"y":1677,"w":64,"h":88,"k":"rock"},{"x":1200,"y":635,"w":70,"h":98,"k":"rock"},{"x":1161,"y":541,"w":70,"h":64,"k":"rock"},{"x":263,"y":1577,"w":73,"h":75,"k":"rock"},{"x":283,"y":1451,"w":126,"h":112,"k":"rock"},{"x":832,"y":163,"w":70,"h":109,"k":"rock"},{"x":880,"y":294,"w":74,"h":88,"k":"rock"},{"x":1487,"y":1291,"w":66,"h":70,"k":"rock"},{"x":1625,"y":1169,"w":80,"h":80,"k":"rock"},{"x":1348,"y":134,"w":91,"h":81,"k":"rock"},{"x":1386,"y":229,"w":87,"h":97,"k":"rock"},{"x":1997,"y":817,"w":76,"h":119,"k":"rock"},{"x":2103,"y":899,"w":76,"h":87,"k":"rock"},{"x":525,"y":738,"w":66,"h":67,"k":"rock"},{"x":513,"y":854,"w":78,"h":71,"k":"rock"},{"x":353,"y":806,"w":118,"h":64,"k":"rock"},{"x":913,"y":1924,"w":52,"h":52,"k":"tree"},{"x":819,"y":1849,"w":60,"h":60,"k":"tree"},{"x":762,"y":1765,"w":55,"h":55,"k":"tree"},{"x":821,"y":1960,"w":51,"h":51,"k":"tree"},{"x":768,"y":451,"w":62,"h":62,"k":"tree"},{"x":793,"y":671,"w":61,"h":61,"k":"tree"},{"x":745,"y":599,"w":64,"h":64,"k":"tree"},{"x":877,"y":660,"w":60,"h":60,"k":"tree"},{"x":738,"y":524,"w":57,"h":57,"k":"tree"},{"x":1677,"y":1416,"w":50,"h":50,"k":"tree"},{"x":1783,"y":1507,"w":57,"h":57,"k":"tree"},{"x":1686,"y":1486,"w":54,"h":54,"k":"tree"},{"x":1727,"y":1331,"w":63,"h":63,"k":"tree"},{"x":1099,"y":1503,"w":61,"h":61,"k":"tree"},{"x":1053,"y":1701,"w":52,"h":52,"k":"tree"},{"x":1123,"y":1637,"w":60,"h":60,"k":"tree"},{"x":976,"y":1690,"w":64,"h":64,"k":"tree"},{"x":330,"y":887,"w":57,"h":57,"k":"tree"},{"x":396,"y":892,"w":60,"h":60,"k":"tree"},{"x":264,"y":708,"w":58,"h":58,"k":"tree"},{"x":202,"y":714,"w":50,"h":50,"k":"tree"},{"x":1655,"y":281,"w":57,"h":57,"k":"tree"},{"x":1554,"y":225,"w":60,"h":60,"k":"tree"},{"x":1466,"y":156,"w":52,"h":52,"k":"tree"},{"x":1508,"y":353,"w":64,"h":64,"k":"tree"},{"x":2004,"y":752,"w":51,"h":51,"k":"tree"},{"x":1899,"y":645,"w":52,"h":52,"k":"tree"},{"x":1899,"y":706,"w":56,"h":56,"k":"tree"},{"x":1989,"y":624,"w":58,"h":58,"k":"tree"},{"x":1982,"y":1559,"w":61,"h":61,"k":"tree"},{"x":1982,"y":1670,"w":63,"h":63,"k":"tree"},{"x":1896,"y":1508,"w":55,"h":55,"k":"tree"},{"x":1969,"y":1475,"w":50,"h":50,"k":"tree"}],"grass":[{"x":675,"y":889,"r":106},{"x":1691,"y":1227,"r":116},{"x":896,"y":245,"r":143},{"x":1431,"y":386,"r":124},{"x":296,"y":1444,"r":139},{"x":356,"y":923,"r":102},{"x":1919,"y":744,"r":120},{"x":841,"y":1824,"r":97},{"x":1264,"y":642,"r":98}],"pond":[{"x":1898,"y":1384,"r":106},{"x":1217,"y":1448,"r":126},{"x":1500,"y":1538,"r":134},{"x":1019,"y":862,"r":136},{"x":1004,"y":551,"r":139}],"starts":[{"x":2000,"y":1150},{"x":1751,"y":1751},{"x":1150,"y":2000},{"x":549,"y":1751},{"x":300,"y":1150},{"x":549,"y":549},{"x":1150,"y":300},{"x":1751,"y":549}]};
const svIn = (L, x, y, pad = 0) => { for (const q of L) if ((x - q.x) * (x - q.x) + (y - q.y) * (y - q.y) < (q.r + pad) * (q.r + pad)) return true; return false; };
const SPAWN8 = SURV_MAP.starts && SURV_MAP.starts.length === 8 ? SURV_MAP.starts : Array.from({ length: 8 }, (_, i) => ({ x: SURV_C + SURV_R * Math.cos(i * Math.PI / 4), y: SURV_C + SURV_R * Math.sin(i * Math.PI / 4) }));      // 8명: 원형으로 둘러싸기
// 서바이벌 몬스터·보스·구역 (미리보기 값 그대로, 좌표는 2300 맵 기준으로 옮김)
const SV_TAU = Math.PI * 2, SV_EO = t => 1 - (1 - t) ** 3;
const SV_ZS = [[40, 950], [60, 770], [80, 600], [100, 440], [120, 290], [140, 120]];      // 안전 구역 축소: [시작 시각, 반지름], 20초마다 (보스가 살아 있는 동안 멈춤)
const SV_HPUP = { stat: 10, skill: 15, ult: 25 };      // 증강 하나를 얻을 때마다 늘어나는 최대체력
const SV_BOSS_T = 80;      // 보스 등장 1분 20초
const SV_STAT = { slime: { hp: 200, r: 26, le: 240, respawn: 30 }, flower: { hp: 160, r: 26, le: 220, respawn: 40 }, golem: { hp: 320, r: 38, le: 280, respawn: 60 }, boss: { hp: 600, r: 66, le: 1e9, respawn: 0 } };      // le: 자리에서 이만큼까지만 쫓아옴
const SV_MONS = [
  ...[[790, 1070], [1490, 1070], [910, 1530], [1810, 970], [1350, 1930], [393, 742], [435, 1378], [702, 345], [1255, 850], [1665, 1318], [528, 1079]].map(p => ({ k: 'slime', x: p[0], y: p[1] })),
  ...[[670, 1250], [1730, 1790], [1138, 1106], [1446, 537]].map(p => ({ k: 'flower', x: p[0], y: p[1] })),
  ...[[750, 1590], [1550, 710], [1150, 130], [1150, 2170], [1314, 1261]].map(p => ({ k: 'golem', x: p[0], y: p[1] }))];      // 슬라임 11 · 포자꽃 4 · 골렘 5
const SV_ESS0 = [{ x: 890, y: 1310 }, { x: 1370, y: 930 }];      // 시작할 때 있는 정수 2개

// ─────────────────────────────────────────────────────────────
// 캐릭터 정의. 체력/속도/기본공격/스킬은 이 표만 고치면 돼요. (전사는 확정값, 나머지는 임시값)
//  atk  : 기본공격. melee(근접) 또는 ranged(원거리). 공격 버튼을 누르면 나가고, 꾹 누르면 사거리 안에서 자동 반복
//  keep : AI가 유지하려는 거리
//  skills[].fx : 효과 목록. 종류 → proj(투사체) aoe(주변 범위) cone(부채꼴) line(직선 범위) shield(보호막) blink(순간이동) charge(돌진) buff(가속/체력)
//  skills[].ai : AI 사용 힌트. attack / defend / escape / block / gapclose
// ─────────────────────────────────────────────────────────────
const CHARS = {
  tank: { id: 'tank', name: '탱커', icon: '🛡️', atkIcon: '👊', color: '#5b8def', role: '근접 · 단단한 방어', hp: 150, speed: 190, keep: 64,
    atk: { type: 'melee', dmg: 8, cd: 0.8, range: 68, arc: 2.4, fist: true },
    rageAt: 70, passive: '합계 70 피해를 받으면(보호막 포함) 다음 대지 강타가 분노의 강타로 변해 피해 25 · 쓰면 원래대로(라운드마다 초기화)',
    skills: [
      { name: '방패', icon: '🛡️', desc: '3초간 내구도 40의 방패(체력 아래 파란 바) · 쿨타임은 방패가 끝난 뒤부터 8초', cd: 8, ai: { use: 'defend' }, fx: [{ t: 'shield', amount: 40, dur: 3 }] },
      { name: '돌진', icon: '🐗', desc: '돌진하다 벽에 닿거나 사거리 끝에 이르면 그 자리에 원형 범위가 터져 10 피해(1회) + 기절 0.8초', cd: 9, ai: { use: 'attack', maxD: 300, minD: 90 }, fx: [{ t: 'charge', dist: 260, speed: 640, w: 64, dmg: 10, endR: 100, endStun: 0.8, col: '#5b8def' }] },
      { name: '대지 강타', icon: '💥', desc: '주변 15 피해 + 2초간 50% 둔화 (분노 상태면 분노의 강타: 25 피해)', cd: 6, ai: { use: 'attack', maxD: 100 }, fx: [{ t: 'aoe', radius: 90, dmg: 15, rageDmg: 25, slowT: 2, slowMul: 0.5, col: '#ffb347' }] },
    ] },
  warrior: { id: 'warrior', name: '전사', icon: '⚔️', atkIcon: '⚔️', color: '#ff8a4a', role: '근접 · 높은 공격력', hp: 110, speed: 220, keep: 64,
    atk: { type: 'melee', dmg: 13, cd: 0.6, range: 108, arc: 2.2 },      // 2026-12: 사거리 1.5배(72→108), 피해 13
    skills: [
      { name: '강타', icon: '🗡️', desc: '직선 범위가 보이고 0.25초 뒤 25 피해', cd: 5, ai: { use: 'attack', maxD: 195 }, fx: [{ t: 'line', len: 215, w: 68, dmg: 25, delay: 0.25, col: '#ff8a4a' }] },
      { name: '전사의 함성', icon: '📣', desc: '3초간 받는 피해 30% 감소, 최대 체력 +10(그 라운드 동안)', cd: 15, ai: { use: 'attack', maxD: 200 }, fx: [{ t: 'buff', dr: 0.3, dur: 3, maxHp: 10, col: '#ffd24a' }] },
      { name: '가로베기', icon: '🌙', desc: '0.6초간 120° 부채꼴로 투사체를 막고, 끝나면 범위 안의 적에게 15 피해', cd: 10, ai: { use: 'block', maxD: 125 }, fx: [{ t: 'cone', range: 128, arc: 2.094, dmg: 15, guard: 0.6, col: '#ff8a4a' }] },
    ] },
  archer: { id: 'archer', name: '궁수', icon: '🏹', atkIcon: '🏹', color: '#6be08a', role: '원거리 · 빠른 연사', hp: 90, speed: 230, keep: 300,
    atk: { type: 'ranged', dmg: 8, cd: 0.4, range: 560, speed: 620, r: 5 },
    skills: [
      { name: '삼연사', icon: '🎯', desc: '화살 3발 부채꼴 발사', cd: 6, proj: 1, ai: { use: 'attack', maxD: 450 }, fx: [{ t: 'proj', n: 3, spread: 0.22, dmg: 9, speed: 640, r: 5 }] },
      { name: '후퇴 사격', icon: '↩️', desc: '뒤로 물러나며 큰 화살 발사, 맞으면 1초간 속박: 이동·대시 불가, 공격은 가능', cd: 10, proj: 1, ai: { use: 'escape', minD: 150 }, fx: [{ t: 'blink', dist: 150, dir: 'away' }, { t: 'proj', dmg: 10, speed: 520, r: 14, slowT: 1, slowMul: 0 }] },
      { name: '관통 화살', icon: '➳', desc: '적과 벽을 꿰뚫는 강한 화살', cd: 7, proj: 1, ai: { use: 'attack', maxD: 520 }, fx: [{ t: 'proj', dmg: 20, speed: 950, r: 8, pierce: true, life: 1.0, col: '#4cff7a' }] },
    ] },
  mage: { id: 'mage', name: '마법사', icon: '🔮', atkIcon: '🔮', color: '#c36bff', role: '원거리 · 범위 마법', hp: 95, speed: 225, keep: 280,
    atk: { type: 'ranged', dmg: 11, cd: 0.7, range: 520, speed: 540, r: 8 },
    skills: [
      { name: '화염구', icon: '🔥', desc: '직격 25 피해, 직격하지 못하고 터지면 범위 15 피해', cd: 5, proj: 1, ai: { use: 'attack', maxD: 480 }, fx: [{ t: 'proj', dmg: 25, aoeDmg: 15, speed: 540, r: 14, aoe: 96, life: 1.4, col: '#ff8a4a' }] },
      { name: '빙결', icon: '❄️', desc: '맞으면 2초간 둔화', cd: 8, proj: 1, ai: { use: 'attack', maxD: 480 }, fx: [{ t: 'proj', dmg: 10, speed: 720, r: 15, life: 1.1, slowT: 2, slowMul: 0.5, col: '#8fd8ff' }] },
      { name: '순간이동', icon: '✨', desc: '드래그한 방향(탭하면 이동 방향, 없으면 뒤)으로 순간이동', cd: 10, ai: { use: 'escape', minD: 130 }, fx: [{ t: 'blink', dist: 147, dir: 'move', thru: true }] },
    ] },
};
CHARS.assassin = { id: 'assassin', name: '암살자', icon: '🗡️', atkIcon: '🗡️', color: '#ff3b3b', role: '근접 · 암살', hp: 90, speed: 220, keep: 40,
  dashN: 2, dashCd: 6, empAtk: 5,
  passive: '대시 2회(둘 다 써야 6초 쿨타임이 돎) · 스킬을 쓰면 다음 기본공격 피해 +5(중첩 없음) + 상대 쪽으로 짧게 파고들며 벰',
  atk: { type: 'melee', dmg: 15, cd: 0.5, range: 56, arc: 2.4, lunge: 30 },
  skills: [
    { name: '단검투척', icon: '🗡️', desc: '단검을 던져 적중하면 10 피해 + 그 적의 바로 뒤로 순간이동', cd: 6, proj: 1, ai: { use: 'attack', maxD: 360 }, fx: [{ t: 'proj', dmg: 10, speed: 760, r: 8, life: 0.5, tp: true, col: '#ff6b6b' }] },
    { name: '반격', icon: '🤺', desc: '0.5초간 모든 공격을 막고(제자리), 끝나면 범위 안의 적에게 피해: 막았으면 20 / 못 막았으면 10', cd: 10, ai: { use: 'block', maxD: 130 }, fx: [{ t: 'counter', len: 140, w: 70, block: 0.5, hit: 20, miss: 10, col: '#ff6b6b' }] },
    { name: '은신', icon: '🫥', desc: '3.5초간 은신: 이동속도 1.2배, 상대에게 보이지 않고 기본공격 투사체에 맞지 않음. 공격·스킬을 쓰면 풀림(피해를 받아도 유지). 쿨타임 9초는 은신이 끝난 뒤부터', cd: 9, ai: { use: 'gapclose', minD: 220, maxD: 9999 }, fx: [{ t: 'stealth', dur: 3.5, speed: STL_MUL }] },
  ] };
CHARS.summoner = { id: 'summoner', name: '소환사', icon: '🪄', atkIcon: '🪄', color: '#ffd24a', role: '원거리 · 소환', hp: 100, speed: 215, keep: 240,
  passive: '기본 공격을 5번 적중시키면 다음 기본 공격이 \'강림\'(용 소환)으로 바뀜(게이지는 내 몸 둘레에 표시). 터치하면 내 자리에, 드래그하면 그 방향 앞에 소환. 용은 10초 뒤 사라지고, 살아 있으면 강림을 쓸 수 없음',
  advent: { hits: 5, dist: 118, burst: { r: 110, dmg: 10, slowT: 1, slowMul: 0.5 }, dragon: { life: 10, hp: 50, speed: 90, r: 26, range: 110, arc: 1.9, dmg: 5, every: 0.3 } },
  atk: { type: 'ranged', dmg: 10, cd: 1.5, range: 210, speed: 300, r: 9, hom: 4, life: 0.95, pass: true, rangeCircle: true },
  skills: [
    { name: '추적 구슬', icon: '🔮', desc: '내 자리에 체력 10의 구슬 2개 소환(0.5초 뒤부터 움직임). 속도 230으로 쫓다가 4초 뒤 저절로 터짐. 쿨타임은 구슬이 모두 터진 뒤부터. 상대를 쫓아가 닿거나 죽으면 반지름 1칸 폭발(각 10 피해)', cd: 10, ai: { use: 'attack', maxD: 420 }, fx: [{ t: 'orbs', n: 2, hp: 10, speed: 230, r: 14, burst: 70, dmg: 10, life: 4 }] },
    { name: '벽 소환', icon: '🧱', desc: '드래그한 방향 앞(70)에 1×2칸 벽을 5초간 설치(탭하면 상대 쪽). 다른 벽 위에도 설치 가능(맵 가장자리는 안쪽으로 밀려 설치). 내 기본 공격은 소환 벽만 통과하고 원래 벽은 통과 못 함. 쿨타임 10초는 벽이 사라진 뒤부터', cd: 10, ai: { use: 'wall', minD: 110, maxD: 330 }, fx: [{ t: 'pwall', w: 70, h: 140, dur: 5, dist: 70 }] },
    { name: '용의 힘', icon: '🐉', desc: '강림 게이지를 1칸 채움(용이 없고 게이지가 가득이면 쓸 수 없음). 내 용이 살아 있으면 \'위치 교환\'으로 바뀌어 용과 위치를 맞바꿈(게이지는 안 참, 화면이 흔들림)', cd: 12, ai: { use: 'power' }, fx: [{ t: 'dpower' }] },
  ] };
CHARS.tide = { id: 'tide', name: '조류술사', icon: '🌊', atkIcon: '💧', color: '#3d3fd1', role: '중거리 · 위치 컨트롤', hp: 110, speed: 220, keep: 300,
  atk: { type: 'ranged', dmg: 9, cd: 0.55, range: 400, speed: 600, r: 8 },
  skills: [
    { name: '썰물', icon: '🌀', desc: '수류 채찍을 쏘아 맞은 적을 내 쪽으로 250 끌어당기고 15 피해. 쓰고 7초 뒤 이 버튼이 \'밀물\'로 바뀜', cd: 7, proj: 1, ai: { use: 'attack', minD: 130, maxD: 340 }, fx: [{ t: 'proj', dmg: 15, speed: 520, r: 21, life: 0.65, pull: 250, col: '#7fd3ff' }],
      alt: { name: '밀물', icon: '🌊', desc: '벽을 넘는 넓은 해일을 쏘아 느리게 밀려오는 파도: 맞은 적은 10 피해를 받고 파도 끝까지 함께 밀려남(관통). 도중에 벽에 부딪히면 멈추며 10 피해 + 1초 기절. 쓰고 7초 뒤 다시 \'썰물\'로 바뀜', cd: 7, proj: 1, aimed: true, ai: { use: 'attack', maxD: 300 }, fx: [{ t: 'proj', dmg: 10, speed: 300, r: 68, life: 1.0, push: 200, carry: true, wallDmg: 10, wallStun: 1, wp: true, col: '#4aa8ff' }] } },
    { name: '웅덩이', icon: '🫧', desc: '내 자리에 반경 90의 웅덩이를 3초간 만들고 안의 적에게 8 피해. 안에 들어온 적은 20% 느려지고, 안에 있는 나는 20%, 같은 팀은 10% 빨라짐', cd: 10, ai: { use: 'pool' }, fx: [{ t: 'pool', dist: 0, r: 90, dur: 3, slow: 0.8, haste: 1.2, allyHaste: 1.1, dmg: 8, col: '#3aa8ff' }] },
    { name: '용오름', icon: '🌪️', desc: '소용돌이가 직선으로 날아가 끝나는 곳에 작은 원(반경 55)이 생기고 0.5초 뒤(직선에 맞췄으면 0.2초 뒤) 토네이도가 솟아 20 피해 + 0.5초간 붙잡음. 직선에 맞은 상대는 원 중심으로 빨려 들어감. 탭하면 상대 쪽, 드래그하면 그 방향으로 사거리 231 끝에 원이 고정됨', cd: 9, ai: { use: 'tornado', minD: 90, maxD: 231 }, fx: [{ t: 'tornado', dist: 231, min: 231, max: 231, r: 55, delay: 0.5, dmg: 20, hold: 0.5, hitDelay: 0.2, speed: 640, pr: 16, col: '#9fe8ff' }] },
  ] };
const GAVEL = '<svg viewBox="0 0 32 32" width="1em" height="1em" style="vertical-align:-0.12em;display:inline-block"><g transform="translate(22.5 9.5) rotate(-45)"><path d="M-5 0H-27" stroke="#7a3f17" stroke-width="4.2" stroke-linecap="round"/><path d="M-21 -2.4V2.4M-25 -2.4V2.4" stroke="#e8c04a" stroke-width="2"/><rect x="-5.2" y="-11" width="10.4" height="5" rx="2" fill="#b8591f" stroke="#5a2c0e" stroke-width="0.8"/><rect x="-5.2" y="6" width="10.4" height="5" rx="2" fill="#b8591f" stroke="#5a2c0e" stroke-width="0.8"/><rect x="-5.2" y="-6.4" width="10.4" height="12.8" fill="#f6e7a1" stroke="#c9a83c" stroke-width="0.8"/></g></svg>';      // 심판의 재판 망치 아이콘
CHARS.angel = { id: 'angel', name: '천사', icon: '😇', atkIcon: '✨', color: '#fdfdff', role: '원거리 · 회복 지원', hp: 100, speed: 225, keep: 300, stackMax: 10, noIcon: true,
  passive: '평타를 적중할 때마다 구원 스택이 1 쌓임(최대 10, 체력 아래 노란 바). 스택 1마다 구원의 회복 +3, 피해 +2',
  atk: { type: 'ranged', dmg: 6, cd: 0.6, range: 320, speed: 560, r: 7, col: '#ffffff' },
  hammer: { dur: 5, stack: 2, atk: { type: 'melee', dmg: 12, cd: 0.8, range: 70, arc: 2.2, col: '#ffd24a' } },
  skills: [
    { name: '구원', icon: '✨', desc: '내 주변 큰 원(반경 150): 나와 팀원은 10 + 3×스택 회복, 적은 10 + 2×스택 피해. 쓰면 스택을 모두 잃음', cd: 10, ai: { use: 'salv' }, fx: [{ t: 'salv', radius: 150, base: 10, healPer: 3, dmgPer: 2, col: '#ffe58a' }] },
    { name: '법률', icon: '⚖️', desc: '내 자리에 반경 130의 판결 구역을 3초간 펼침. 안에 있는 적은 40% 느려지고 스킬을 쓸 수 없음(평타·대시는 가능). 우리 팀은 구역 안에서 받는 피해 0.8배. 쿨타임은 구역이 끝난 뒤부터', cd: 13, ai: { use: 'pool' }, fx: [{ t: 'pool', dist: 0, r: 130, dur: 3, slow: 0.6, sil: true, col: '#ffd24a' }] },
    { name: '심판', icon: GAVEL, desc: '5초간 금 망치를 듦: 평타가 근접(피해 12, 0.8초, 사거리 70)으로 바뀌고, 적중하면 스택 +2. 쿨타임은 쓴 때부터 12초', cd: 12, ai: { use: 'gapclose', minD: 0, maxD: 150 }, fx: [{ t: 'hammer', dur: 5 }] },
  ] };
const KUNAI = '<svg viewBox="0 0 32 32" width="1em" height="1em" style="vertical-align:-0.12em;display:inline-block"><g transform="translate(16 16) rotate(45)"><path d="M0 -14 L4.2 -1 L0 4 L-4.2 -1 Z" fill="#c9d0de" stroke="#3a4052" stroke-width="1"/><path d="M0 -13 L0 3" stroke="#8c95aa" stroke-width="0.9"/><rect x="-2.2" y="4" width="4.4" height="9" rx="1.2" fill="#2a2d36" stroke="#0e0f13" stroke-width="0.8"/><path d="M-2.2 7H2.2M-2.2 10H2.2" stroke="#6b7388" stroke-width="0.9"/><circle cx="0" cy="15.2" r="2.6" fill="none" stroke="#8c95aa" stroke-width="1.4"/></g></svg>';      // 닌자 선택 카드 쿠나이 아이콘
CHARS.ninja = { id: 'ninja', name: '닌자', icon: '🥷', atkIcon: KUNAI, color: '#23262e', role: '중거리 · 스피드 · 덫', hp: 90, speed: 255, keep: 250, noIcon: true,
  ninjutsu: { max: 4, decay: 3, spd: 0.03, atk: 0.07 }, passive: '스킬, 대쉬 사용시 인술스택이 쌓이며 인술 스택이 쌓일수록 ‘참’피해, 평타 속도와 이동속도가 증가함. 4스택 시 평타 하나가 추가로 더 나가고 ‘참’의 피해가 30으로 증가함',
  atk: { type: 'ranged', dmg: 5, cd: 0.45, range: 300, speed: 620, r: 6, col: '#cfd3dc' },
  skills: [
    { name: '덫', icon: '🪤', desc: '드래그한 방향 앞쪽 150 지점에 덫을 설치(0.6초 뒤부터 발동, 최대 3개, 12초 유지). 밟은 적은 6 피해 + 1초 속박(이동·대시 불가). 상대에겐 희미하게 보임', cd: 6, ai: { use: 'trap' }, fx: [{ t: 'trap', dist: 150, r: 34, life: 12, maxN: 3, arm: 0.6, dmg: 6, root: 1, col: '#9aa4b8' }] },
    { name: '질풍', icon: '🌪️', desc: '3초간 이동속도 +45%. 덫으로 묶은 적을 쫓거나 거리를 벌릴 때 사용', cd: 10, ai: { use: 'attack', maxD: 330 }, fx: [{ t: 'buff', haste: 1.45, dur: 3, col: '#b9c4d8' }] },
    { name: '참', icon: '🗡️', desc: '드래그한 방향(탭하면 상대 쪽) 직선으로 240을 빠르게 질주하며 지나가는 적을 벰(적마다 1회): 피해 12 + 쓰기 전 인술 스택당 2, 인술 4스택이면 +10 더(최대 30). 질주하는 동안 무적. 벽 앞에서는 멈춤', cd: 8, ai: { use: 'attack', minD: 70, maxD: 240 }, fx: [{ t: 'charge', dist: 240, speed: 1000, w: 56, dmg: 12, perNin: 2, maxBonus: 10, inv: true, col: '#e8edf7' }] },
  ] };
const SHORT = {      // 메뉴에 보이는 간단 설명 (자세히 보기에서는 위 desc/passive 전체 설명)
  assassin: { p: '대시를 2번 할 수 있음, 스킬을 쓰면 다음 기본공격이 강화됨', s: ['단검을 던져 맞으면 상대 뒤로 이동함', '자신에게 오는 모든 피해를 막았다가 반격함', '상대에게 보이지 않으며 평타를 맞지 않음'] },
  warrior: { s: ['상대를 25 피해로 강타함', '최대 체력이 10 증가하며 3초간 받는 피해를 30% 줄임', '날아오는 투사체를 막고 범위 안 상대에게 15 피해'] },
  summoner: { p: '강림 스택을 5개 쌓으면 평타가 강림으로 변하여 용을 소환함 (강림 스택: 평타, 용의 힘으로 쌓음)', s: ['적을 따라가 폭발하며 10의 피해를 주는 체력 10의 구슬 소환', '자신의 기본공격만 통과하는 벽을 5초간 소환', '강림 스택을 1스택 쌓음, 용이 있으면 용과 위치를 교환함'] },
  tank: { p: '총합 70 피해를 받으면 대지강타가 분노 강타로 변함', s: ['3초간 내구도 40의 방패를 듦', '돌진 시 15의 피해, 돌진이 끝나면 원형 범위 기절', '주변 적에게 15의 피해를 주며 둔화 (분노 강타 시 25 피해)'] },
  archer: { s: ['화살 3발을 부채꼴로 발사', '뒤로 물러나며 큰 화살 발사, 맞으면 1초간 속박', '적과 벽을 꿰뚫는 강한 화살'] },
  mage: { s: ['직격 25 피해, 터지면 15 피해', '맞으면 2초간 둔화', '드래그한 방향으로 순간이동'] },
  angel: { p: '평타를 맞힐 때마다 구원 스택(최대 10): 스택당 구원의 회복 +3 · 피해 +2', s: ['내 주변 큰 원: 나·팀원 10+3×스택 회복, 적 10+2×스택 피해 (스택 소모)', '내 자리에 3초간 판결 구역: 안의 적은 40% 느려지고 스킬 사용 불가, 우리 팀은 받는 피해 0.8배', '5초간 금 망치 근접 평타 (피해 12, 적중 시 스택 +2)'] },
  ninja: { p: '스킬, 대쉬 사용시 인술스택이 쌓이며 인술 스택이 쌓일수록 ‘참’피해, 평타 속도와 이동속도가 증가함. 4스택 시 평타 하나가 추가로 더 나가고 ‘참’의 피해가 30으로 증가함', s: ['설치형 덫: 6 피해 + 1초 속박', '질풍: 3초간 이동속도 +45%', '참: 무적으로 직선 질주하며 베기, 12 피해 + 인술 스택당 2 (4스택 최대 30)'] },
  tide: { s: ['적을 내 쪽으로 끌어당기고 15 피해, 쓰면 7초 뒤 밀물로 변함', '3초간 내 자리에 웅덩이: 적은 20% 느려지고 나는 20%, 팀원은 10% 빨라짐', '직선으로 날아가 원이 되고 0.5초 뒤 토네이도: 맞은 상대는 빨려 들어가 20 피해 + 붙잡힘'] },
};
const CHAR_ORDER = ['tank', 'warrior', 'archer', 'mage', 'assassin', 'summoner', 'tide', 'angel', 'ninja'];      // 플레이할 수 있는 캐릭터
// 방향을 정해서 쓰는 스킬인지(드래그 조준 가능) 자동 판별
for (const id of CHAR_ORDER) for (const s of CHARS[id].skills) s.aimed = s.fx.some(f => ['proj', 'cone', 'line', 'charge', 'blink', 'counter', 'aoe', 'pwall', 'pool', 'tornado', 'trap', 'decoy'].includes(f.t));

const PLAY_ORDER = CHAR_ORDER.filter(k => !CHARS[k].soon);      // 지금 고를 수 있는 캐릭터

const DIFFS = {
  easy:   { name: '쉬움',   rd: 0.25, crd: 0.4, react: 0.34, dodge: 0.10, skillP: 0.30 },
  normal: { name: '보통',   rd: 0.09, crd: 0.15, react: 0.10, dodge: 0.80, skillP: 0.92 },
  hard:   { name: '어려움', rd: 0, crd: 0, react: 0.10, dodge: 0.80, skillP: 0.92 },      // 반응 지연 없음(예전 어려움)
};

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
function normAng(a) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }
function resolveRect(o, r, w) {
  const cx = clamp(o.x, w.x, w.x + w.w), cy = clamp(o.y, w.y, w.y + w.h);
  let dx = o.x - cx, dy = o.y - cy;
  const d2 = dx * dx + dy * dy;
  if (d2 >= r * r) return false;
  if (d2 > 1e-6) { const d = Math.sqrt(d2); dx /= d; dy /= d; o.x = cx + dx * r; o.y = cy + dy * r; return true; }
  const l = o.x - w.x, rr = w.x + w.w - o.x, t = o.y - w.y, b = w.y + w.h - o.y, m = Math.min(l, rr, t, b);
  if (m === l) o.x = w.x - r; else if (m === rr) o.x = w.x + w.w + r; else if (m === t) o.y = w.y - r; else o.y = w.y + w.h + r;
  return true;
}
// 회전 벽(소환사): 벽 중심 기준 좌표로 돌려서 일반 사각형처럼 처리
function resolveCircleRect(o, r, w) {
  if (w.ca === undefined) return resolveRect(o, r, w);
  const dx0 = o.x - w.cx, dy0 = o.y - w.cy, t = { x: dx0 * w.ca + dy0 * w.sa, y: -dx0 * w.sa + dy0 * w.ca };
  if (!resolveRect(t, r, { x: -w.hw, y: -w.hh, w: 2 * w.hw, h: 2 * w.hh })) return false;
  o.x = w.cx + t.x * w.ca - t.y * w.sa; o.y = w.cy + t.x * w.sa + t.y * w.ca; return true;
}
function wallDist(w, x, y) {      // 점에서 벽까지 거리(안이면 0)
  if (w.ca === undefined) { const cx = clamp(x, w.x, w.x + w.w), cy = clamp(y, w.y, w.y + w.h); return Math.hypot(x - cx, y - cy); }
  const dx0 = x - w.cx, dy0 = y - w.cy, lx = dx0 * w.ca + dy0 * w.sa, ly = -dx0 * w.sa + dy0 * w.ca;
  return Math.hypot(lx - clamp(lx, -w.hw, w.hw), ly - clamp(ly, -w.hh, w.hh));
}
function makeWall(cx, cy, a, fw, fh) {      // 중심 (cx,cy), 방향 a, fw: a 방향 두께, fh: 수직 방향 길이
  const ca = Math.cos(a), sa = Math.sin(a), hw = fw / 2, hh = fh / 2, ex = Math.abs(ca) * hw + Math.abs(sa) * hh, ey = Math.abs(sa) * hw + Math.abs(ca) * hh;
  return { cx, cy, a, ca, sa, hw, hh, fw, fh, x: cx - ex, y: cy - ey, w: 2 * ex, h: 2 * ey };
}
function wallCorners(w) {
  if (w.ca === undefined) return [[w.x, w.y], [w.x + w.w, w.y], [w.x + w.w, w.y + w.h], [w.x, w.y + w.h]];
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy]) => { const lx = sx * w.hw, ly = sy * w.hh; return [w.cx + lx * w.ca - ly * w.sa, w.cy + lx * w.sa + ly * w.ca]; });
}
function wallsOverlap(A, B) {      // 분리축 정리
  const pa = wallCorners(A), pb = wallCorners(B);
  for (const P of [pa, pb]) for (let i = 0; i < 2; i++) {
    const nx = -(P[i + 1][1] - P[i][1]), ny = P[i + 1][0] - P[i][0]; let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
    for (const q of pa) { const d = q[0] * nx + q[1] * ny; if (d < a0) a0 = d; if (d > a1) a1 = d; }
    for (const q of pb) { const d = q[0] * nx + q[1] * ny; if (d < b0) b0 = d; if (d > b1) b1 = d; }
    if (a1 <= b0 + 0.01 || b1 <= a0 + 0.01) return false;
  }
  return true;
}
// 벽을 뚫고 지나가지 않도록 잘게 나눠서 이동 (프레임이 끊겨 한 번에 크게 움직여도 벽에서 멈춤)
function stepMove(o, dx, dy) {
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 8)), sx = dx / n, sy = dy / n;
  for (let i = 0; i < n; i++) {
    o.x = clamp(o.x + sx, R, W - R); o.y = clamp(o.y + sy, R, H - R);
    for (const w of WALLS) resolveCircleRect(o, R, w);
    o.x = clamp(o.x, R, W - R); o.y = clamp(o.y, R, H - R);
  }
}
// 두 지점 사이 직선 경로가 벽에 막히는지 (서버 위치로 맞출 때, 벽 반대편에 갇히지 않게 쓰임)
function pathBlocked(ax, ay, bx, by) {
  const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 6));
  for (let i = 1; i < n; i++) { const x = ax + (bx - ax) * i / n, y = ay + (by - ay) * i / n; for (const w of WALLS) if (wallDist(w, x, y) < R - 1) return true; }
  return false;
}
// 반격 삼각형: 시전자 위치가 밑변(폭 w), 조준 방향 len 앞이 꼭지점. (x,y)가 안(여유 pad 포함)에 있는지
function inTri(c, o, x, y, pad) {
  const ca = Math.cos(c.a), sa = Math.sin(c.a), dx = x - o.x, dy = y - o.y, along = dx * ca + dy * sa, perp = Math.abs(-dx * sa + dy * ca);
  return along >= -pad && along <= c.len + pad && perp <= (c.w / 2) * (1 - Math.max(0, along) / c.len) + pad;
}
const LAG = 0.12;      // 온라인 판정 보정(초)
const isRoot = p => p.slowT > 0 && p.slowMul === 0;      // 속박: 이동·대시·이동기 불가, 공격·그 밖의 스킬은 가능
const moveSkill = sk => sk.fx.some(f => f.t === 'blink' || f.t === 'charge' || f.t === 'rewind');
const tornPos = (g, p, f, ang) => [clamp(p.x + Math.cos(ang) * f.max, 20, W - 20), clamp(p.y + Math.sin(ang) * f.max, 20, H - 20)];      // 용오름: 사거리 끝(231)에 고정, 방향만 정함
const tornDist = (f, fr) => (typeof fr === 'number' ? f.min + (f.max - f.min) * clamp(fr, 0, 1) : f.dist);      // 드래그 길이(0~1)로 정한 설치 거리
const GIANT_ATK = { type: 'melee', dmg: 10, cd: 0.8, range: 90, arc: 2.4, fist: true };      // 거신화 평타
const atkOf = p => (p.giant > 0 ? GIANT_ATK : (p.tm && p.ch.hammer) ? p.ch.hammer.atk : p.ch.atk);      // 천사: 심판(금 망치) 중에는 근접 망치 평타
const skOf = (p, i) => (i === 0 && p.tm && p.ch.skills[0].alt) ? p.ch.skills[0].alt : p.ch.skills[i];      // 1번 스킬이 둘로 바뀌는 캐릭터(조류술사: 썰물↔밀물)
// 돌진 경로: 벽에 닿으면 거기서 멈춤. 실제로 갈 수 있는 거리와 도착 지점을 돌려줌
function chargePath(p, ang, dist) {
  const o = { x: p.x, y: p.y }, ux = Math.cos(ang), uy = Math.sin(ang); let tr = 0;
  for (let it = 0; it < 80 && tr < dist; it++) {      // 반복 횟수 제한(무한 반복 방지)
    const st = Math.min(8, dist - tr), px = o.x, py = o.y;
    stepMove(o, ux * st, uy * st);
    const mv = Math.hypot(o.x - px, o.y - py); tr += mv;
    if (mv < st * 0.9) break;      // 벽에 닿음
  }
  return { d: Math.min(tr, dist), x: o.x, y: o.y };
}
const freshWant = () => ({ dash: 0, sk: [0, 0, 0, 0], angs: [null, null, null, null], dists: [null, null, null, null], dd: null });      // 4번째(3번)는 궁극기

// ─────────────────────────────────────────────────────────────
// 증강: 한 경기에 3번 고름 — 1라운드 뒤 기본 스탯, 2라운드 뒤 스킬 강화, 그 뒤 한쪽이 2승이면 궁극기
// ─────────────────────────────────────────────────────────────
const AUG_STAT = [
  { id: 'bulk', name: '벌크업', desc: '최대 체력 +25' },
  { id: 'swift', name: '신속함', desc: '이동속도 +10%' },
  { id: 'power', name: '힘', desc: '평타 피해 +20% (원거리 +15%)' },
  { id: 'quick', name: '순발력', desc: '평타 간격 -12%' },
  { id: 'focus', name: '집중', desc: '스킬 쿨타임 -10%' },
  { id: 'agile', name: '날렵함', desc: '대시 쿨타임 -1초' },
  { id: 'tough', name: '단단함', desc: '받는 피해 -8%' },
  { id: 'regen', name: '재생', desc: '초당 체력 1 회복' },
  { id: 'vamp', name: '흡혈', desc: '평타 피해의 30% 회복 (원거리 20%)' },
  { id: 'reach', name: '긴 팔', desc: '평타 사거리 +10', melee: true },
  { id: 'strike', name: '일격', desc: '스킬 피해 +15%' },
];
const AUG_SKILL = {      // sk: 강화하는 스킬 번호
  warrior: [{ id: 'w_wide', sk: 0, name: '넓은 칼', desc: '강타 폭 1.5배' }, { id: 'w_leg', sk: 0, name: '다리 골절', desc: '강타에 맞으면 1초간 40% 둔화' },
    { id: 'w_will', sk: 1, name: '굳은 의지', desc: '함성으로 늘어난 최대 체력이 다음 라운드까지 유지' },
    { id: 'w_sharp', sk: 2, name: '날카로운 칼', desc: '가로베기 피해 15 → 25' }, { id: 'w_counter', sk: 2, name: '반격', desc: '투사체를 막을 때마다 다음에 주는 피해 +5' }],
  tank: [{ id: 't_dia', sk: 0, name: '다이아 방패', desc: '방패 내구도 40 → 60' }, { id: 't_frag', sk: 0, name: '파편', desc: '방패가 깨지면 주변(반경 90) 10 피해' },
    { id: 't_far', sk: 1, name: '한걸음 더', desc: '돌진 거리 260 → 340' }, { id: 't_heavy', sk: 1, name: '헤비급', desc: '돌진 기절 0.8 → 1.5초' },
    { id: 't_wide', sk: 2, name: '광역', desc: '대지 강타 범위 90 → 120' }, { id: 't_rage', sk: 2, name: '참다 터뜨리기', desc: '받은 피해 100이면 분노, 분노의 강타 피해 25 → 40' }],
  archer: [{ id: 'a_five', sk: 0, name: '5연사', desc: '삼연사 화살 3발 → 5발' }, { id: 'a_reload', sk: 0, name: '빠른 재장전', desc: '삼연사 쿨타임 6 → 4초' },
    { id: 'a_sniper', sk: 1, name: '스나이퍼', desc: '후퇴 사격 화살 속도가 관통 화살과 같아짐' }, { id: 'a_flee', sk: 1, name: '도망', desc: '물러난 뒤 2초간 이동속도 +30%' },
    { id: 'a_tip', sk: 2, name: '화살촉 갈기', desc: '관통 화살 피해 20 → 30' }, { id: 'a_poison', sk: 2, name: '독 화살', desc: '관통 화살에 맞으면 1.5초간 40% 둔화' }],
  mage: [{ id: 'm_explo', sk: 0, name: '익스플로전', desc: '화염구 폭발 범위 +30%' }, { id: 'm_ember', sk: 0, name: '잔불', desc: '터진 자리에 2초 불바닥 (초당 5)' },
    { id: 'm_freeze', sk: 1, name: '극한의 온도', desc: '둔화 대신 0.8초 얼림 (이동 불가)' }, { id: 'm_twin', sk: 1, name: '이중 빙결', desc: '얼음 결정 2발을 부채꼴로 발사' },
    { id: 'm_swift', sk: 2, name: '신출귀몰', desc: '순간이동 쿨타임 10 → 7초' }, { id: 'm_ghost', sk: 2, name: '그건 제 잔상', desc: '순간이동으로 떠난 자리에 폭발 10 피해' }],
  assassin: [{ id: 's_whet', sk: 0, name: '단검 갈기', desc: '단검 피해 10 → 16' }, { id: 's_recycle', sk: 0, name: '재활용', desc: '단검을 맞히면 쿨타임 절반을 돌려받음' },
    { id: 's_bigc', sk: 1, name: '큰 반격', desc: '반격 삼각형 범위 1.5배' }, { id: 's_parry', sk: 1, name: '막고 찌르고', desc: '막으면 단검 쿨타임 초기화' },
    { id: 's_lurk', sk: 2, name: '잠복', desc: '은신 지속 3.5 → 5초' }, { id: 's_shadow', sk: 2, name: '그림자 일격', desc: '은신에서 나온 첫 평타 +10' }],
  summoner: [{ id: 'u_more', sk: 0, name: '하나 더', desc: '추적 구슬 2개 → 3개' }, { id: 'u_hard', sk: 0, name: '단단한 구슬', desc: '구슬 체력 10 → 20' },
    { id: 'u_wall', sk: 1, name: '단단한 벽', desc: '벽 지속 5 → 8초' },
    { id: 'u_wait', sk: 2, name: '짧은 기다림', desc: '용의 힘이 강림 게이지를 2칸 채움' }, { id: 'u_keep', sk: 2, name: '용 지키기', desc: '자리를 바꾸면 용의 남은 시간과 체력을 초기화' }],
  tide: [{ id: 'd_strong', sk: 0, name: '강한 물살', desc: '썰물로 끌어당긴 뒤 1초 기절, 밀물 기본 피해 20' },
    { id: 'd_deep', sk: 1, name: '깊은 웅덩이', desc: '웅덩이 반경 90 → 120, 설치할 때 10 피해' }, { id: 'd_hot', sk: 1, name: '뜨거운 물', desc: '상대가 웅덩이 위에 있으면 초당 5 피해' },
    { id: 'd_trop', sk: 2, name: '열대 저기압', desc: '용오름 원 반지름 1.3배' }, { id: 'd_gale', sk: 2, name: '강풍', desc: '용오름 붙잡는 시간 0.5 → 1초' }],
  angel: [{ id: 'g_cleanse', sk: 0, name: '구원의 힘', desc: '구원 범위 안의 나와 우리 팀 군중 제어 효과 해제' }, { id: 'g_save', sk: 0, name: '아껴쓰기', desc: '쓰고 나서 스택 절반 유지, 재사용 대기 13초' },
    { id: 'g_court', sk: 1, name: '법원', desc: '법률 반경 130 → 170' }, { id: 'g_illegal', sk: 1, name: '위법', desc: '법률 구역 안의 적은 받는 피해 +15%' },
    { id: 'g_free', sk: 2, name: '자유로운 심판', desc: '심판 중 다시 누르면 기본공격으로, 쿨타임 5초 (쓰고 1초 뒤부터)' }, { id: 'g_redeem', sk: 2, name: '구원을 위한 심판', desc: '심판 적중 시 스택 +2 → +3' }],
  ninja: [{ id: 'n_mine', sk: 0, name: '지뢰밭', desc: '덫 최대 3 → 5개' }, { id: 'n_snare', sk: 0, name: '강화 덫', desc: '덫 속박 1 → 1.5초' },
    { id: 'n_wind', sk: 1, name: '바람', desc: '질풍 동안 벽 통과 (평타 불가)' },
    { id: 'n_flash', sk: 2, name: '일섬', desc: '참 거리 240 → 320' }, { id: 'n_again', sk: 2, name: '이동 참', desc: '쓴 뒤 0.5초 안에 한 번 더 (맞혔으면 불가)' }],
};
// 궁극기. need: sk(스킬 번호) n(사용 횟수) t(그 뒤 초) / alt: 밀물로 쓸 때만 셈 / 특수: exec, orb, once, passive
const AUG_ULT = {
  warrior: [{ id: 'x_split', name: '대지 가르기', desc: '앞으로 강타 3연타 20 · 30 · 40, 마지막은 1초 기절', need: { sk: 0, n: 3 }, how: '강타 3번' },
    { id: 'x_leap', name: '도약', desc: '벽을 넘어 도약, 착지한 곳 20 피해 + 1.5초 50% 둔화', need: { sk: 0, n: 3 }, how: '강타 3번' }],
  tank: [{ id: 'x_quake', name: '지진', desc: '반경 200 안 25 피해 + 1초 기절', need: { sk: 2, n: 3 }, how: '대지 강타 3번' },
    { id: 'x_giant', name: '거신화', desc: '5초간 커지고 체력 +60, 쓰자마자 대지 강타(15), 평타 10, 돌진 폭 넓어짐', need: { sk: 0, n: 2, t: 5 }, how: '방패 2번 + 5초' }],
  archer: [{ id: 'x_rain', name: '화살비', desc: '지정한 곳 반경 120에 2초간 총 40 피해', need: { sk: 0, n: 3 }, how: '삼연사 3번' },
    { id: 'x_snipe', name: '저격', desc: '누른 채로 끌어서 조준, 떼면 아주 빠른 관통 화살. 오래 누를수록 15 ~ 45 (2초면 최대)', need: { sk: 2, n: 2, t: 5 }, how: '관통 화살 2번 + 5초' }],
  mage: [{ id: 'x_meteor', name: '대운석', desc: '1.2초 뒤 큰 원에 40 피해, 원 밖으로 밀쳐냄', need: { sk: 0, n: 4 }, how: '화염구 4번' },
    { id: 'x_bliz', name: '블리자드', desc: '얼음 파편 30° 부채꼴, 20 피해 + 1.5초 얼음 → 0.5초 40% 둔화', need: { sk: 1, n: 3 }, how: '빙결 3번' },
    { id: 'x_mana', name: '마력 폭발', desc: '순간이동한 자리에 마력 구체가 남고, 궁극기로 모두 폭발 (반경 100 · 각 20)', need: { orb: 1 }, how: '마력 구체가 있으면' }],
  assassin: [{ id: 'x_exec', name: '처형', desc: '체력 30 이하(2대2는 20 이하)인 적 뒤로 순간이동 + 35 피해', need: { exec: 1 }, how: '적 체력 30 이하' }],
  summoner: [{ id: 'x_ancient', name: '고대 용', desc: '큰 용(체력 100) 15초, 15% 빠름', need: { sk: 2, n: 3, drag: 1 }, how: '용의 힘·위치 이동 합쳐서 3번' },
    { id: 'x_ice', name: '빙룡', desc: '체력 50 · 10초, 30% 빠르고 사거리가 길며 맞으면 40% 둔화. 사라지면 상대 모두 30% 둔화 1.5초', need: { sk: 2, n: 3, drag: 1 }, how: '용의 힘·위치 이동 합쳐서 3번' },
    { id: 'x_fire', name: '화룡', desc: '체력 40 · 10초, 50% 빠름, 2초마다 화염구(직격 20 · 폭발 10). 사라지면 반경 120에 10 피해', need: { sk: 2, n: 3, drag: 1 }, how: '용의 힘·위치 이동 합쳐서 3번' }],
  tide: [{ id: 'x_tsunami', name: '해일', desc: '거대한 파도 2번, 파도 하나당 10 피해 + 살짝 밀침 + 1초 70% 둔화', need: { sk: 0, n: 2, alt: 1 }, how: '밀물 2번' },
    { id: 'x_whirl', name: '대소용돌이', desc: '4초간 반경 200 원이 주변 적을 끌어당김, 0.5초마다 3 피해', need: { sk: 2, n: 3 }, how: '용오름 3번' }],
  angel: [{ id: 'x_revive', name: '부활', desc: '쓰러지면 체력 50% · 구원 5스택으로 되살아남 (게임당 1번, 자동)', need: { passive: 1 }, how: '자동' },
    { id: 'x_light', name: '천상의 빛', desc: '10초간 내 주변에 빛이 내려와 초당 5 회복 (게임당 1번)', need: { once: 1 }, how: '게임당 1번' }],
  ninja: [{ id: 'x_clone', name: '분신술', desc: '분신 3개를 5초간 소환, 내 평타를 따라 던짐', need: { t: 25 }, how: '25초' },
    { id: 'x_form', name: '궁극의 형태', desc: '인술 스택이 사라지지 않음 (자동)', need: { passive: 1 }, how: '자동' },
    { id: 'x_hak', name: '백열참', desc: '무적으로 반경 160 안의 모든 적을 10번 베기 (각 5). 사거리 안에 적이 있어야 씀', need: { sk: 2, n: 3, t: 3 }, how: '참 3번 + 3초' }],
};
const ULT_BY = {}; for (const id in AUG_ULT) for (const u of AUG_ULT[id]) ULT_BY[u.id] = u;
const ultSegs = u => (u && u.need ? (u.need.n || 0) + (u.need.t ? 1 : 0) : 0);      // 궁극기 버튼 게이지 칸 수
const cloneCh = id => JSON.parse(JSON.stringify(CHARS[id]));
// 고른 증강을 캐릭터 정의(플레이어별 복사본)에 적용
function augChar(p) {
  const id = p.ch.id, ch = cloneCh(id), A = p.aug || {}, S = ch.skills, has = k => A.stat === k || A.skill === k || (p.augExtra || []).includes(k);      // augExtra: 서바이벌에서 구슬로 여러 개 쌓은 스탯 증강
  if (has('bulk')) ch.hp += 25;
  if (has('swift')) ch.speed = Math.round(ch.speed * 1.1);
  if (has('power')) ch.atk.dmg = Math.round(ch.atk.dmg * (ch.atk.type === 'melee' ? 1.2 : 1.15));
  if (has('quick')) ch.atk.cd = +(ch.atk.cd * 0.88).toFixed(3);
  if (has('focus')) ch.cdMul = 0.9;
  if (has('agile')) { ch.dashCd2 = DASH.cd - 1; if (ch.dashCd) ch.dashCd -= 1; }
  if (has('tough')) ch.dmgIn = 0.92;
  if (has('regen')) ch.regen = 1;
  if (has('vamp')) ch.vamp = ch.atk.type === 'melee' ? 0.3 : 0.2;
  if (has('reach') && ch.atk.type === 'melee') ch.atk.range += 10;
  if (has('strike')) ch.skDmg = 1.15;
  const f0 = i => S[i].fx[0];
  for (const sid of (p.skList && p.skList.length ? p.skList : [A.skill])) switch (sid) {      // 서바이벌: 스킬 증강은 개수 제한 없이 쌓임(skList)
    case 'w_wide': f0(0).w = 102; break;
    case 'w_leg': f0(0).slowT = 1; f0(0).slowMul = 0.6; break;
    case 'w_will': ch.carryHp = 1; break;
    case 'w_sharp': f0(2).dmg = 25; break;
    case 'w_counter': ch.counterBonus = 5; break;
    case 't_dia': f0(0).amount = 60; break;
    case 't_frag': ch.shieldFrag = { r: 90, dmg: 10 }; break;
    case 't_far': f0(1).dist = 340; break;
    case 't_heavy': f0(1).endStun = 1.5; break;
    case 't_wide': f0(2).radius = 120; break;
    case 't_rage': ch.rageAt = 100; f0(2).rageDmg = 40; break;
    case 'a_five': f0(0).n = 5; f0(0).spread = 0.17; break;
    case 'a_reload': S[0].cd = 4; break;
    case 'a_sniper': S[1].fx[1].speed = 950; break;
    case 'a_flee': S[1].fx.push({ t: 'buff', haste: 1.3, dur: 2, col: '#6be08a' }); break;
    case 'a_tip': f0(2).dmg = 30; break;
    case 'a_poison': f0(2).slowT = 1.5; f0(2).slowMul = 0.6; break;
    case 'm_explo': f0(0).aoe = 125; break;
    case 'm_ember': f0(0).ember = { r: 96, dur: 2, dps: 5 }; break;
    case 'm_freeze': f0(1).slowT = 0.8; f0(1).slowMul = 0; f0(1).frz = 1; break;
    case 'm_twin': f0(1).n = 2; f0(1).spread = 0.3; break;
    case 'm_swift': S[2].cd = 7; break;
    case 'm_ghost': ch.blinkBoom = { r: 70, dmg: 10 }; break;
    case 's_whet': f0(0).dmg = 16; break;
    case 's_recycle': f0(0).recyc = 1; break;
    case 's_bigc': f0(1).len = 210; f0(1).w = 105; break;
    case 's_parry': ch.parryReset = 1; break;
    case 's_lurk': f0(2).dur = 5; break;
    case 's_shadow': ch.shadowAtk = 10; break;
    case 'u_more': f0(0).n = 3; break;
    case 'u_hard': f0(0).hp = 20; break;
    case 'u_wall': f0(1).dur = 8; break;
    case 'u_wait': ch.dpower = 2; break;
    case 'u_keep': ch.swapRefresh = 1; break;
    case 'd_strong': ch.pullStun = 1; S[0].alt.fx[0].dmg = 20; break;
    case 'd_deep': f0(1).r = 120; f0(1).dmg = 10; f0(1).col = '#1f4f9e'; f0(1).deep = 1; break;
    case 'd_hot': f0(1).hot = 5; break;
    case 'd_trop': f0(2).r = 72; break;
    case 'd_gale': f0(2).hold = 1; break;
    case 'g_cleanse': ch.cleanse = 1; break;
    case 'g_save': ch.salvKeep = 1; S[0].cd = 13; break;
    case 'g_court': f0(1).r = 170; break;
    case 'g_illegal': f0(1).vuln = 1.15; break;
    case 'g_free': ch.freeHammer = 1; S[2].cd = 5; break;
    case 'g_redeem': ch.hammer.stack = 3; break;
    case 'n_mine': f0(0).maxN = 5; break;
    case 'n_snare': f0(0).root = 1.5; break;
    case 'n_wind': f0(1).ghost = 1; break;
    case 'n_flash': f0(2).dist = 320; break;
    case 'n_again': ch.reSlash = 0.5; break;
  }
  for (const sid of (p.skList && p.skList.length ? p.skList : [A.skill])) {      // 강화한 스킬 표시(조준 금색 · 피해 숫자 노란색)
    const se = sid && Object.values(AUG_SKILL).flat().find(a => a.id === sid);
    if (se) for (const sk of [S[se.sk], S[se.sk].alt]) if (sk) { sk.aug = 1; for (const f of sk.fx) f.au = 1; }
  }
  if (A.ult) { ch.ult = A.ult; if (A.ult === 'x_form') ch.nForm = 1; if (A.ult === 'x_revive') ch.revive = 1; if (A.ult === 'x_mana') ch.manaOrb = 1; }
  p.ch = ch;
}
function rndPick(arr, n) { const a = arr.slice(), out = []; while (a.length && out.length < n) out.push(a.splice(Math.floor(Math.random() * a.length), 1)[0]); return out; }
function augOffers(p, kind) {      // 카드 3장
  const id = p.ch.id;
  if (kind === 'stat') return rndPick(AUG_STAT.filter(a => !a.melee || CHARS[id].atk.type === 'melee').map(a => a.id), 3);
  if (kind === 'skill') { const own = p.skList || [], L = (AUG_SKILL[id] || []).filter(a => !own.includes(a.id)); return [0, 1, 2].map(k => L.filter(a => a.sk === k)).filter(g => g.length).map(g => g[Math.floor(Math.random() * g.length)].id); }
  return (AUG_ULT[id] || []).map(u => u.id);
}
const augInfo = id => AUG_STAT.find(a => a.id === id) || Object.values(AUG_SKILL).flat().find(a => a.id === id) || ULT_BY[id] || null;
const EXEC_HP = [30, 20];      // 처형 가능한 적 체력: 1대1 / 2대2
const UDRAG = {      // 궁극기 용: life 지속, hp 체력, spd 속도 배수, range 불 사거리, sc 크기
  x_ancient: { life: 15, hp: 100, spd: 1.15, range: 130, r: 34, sc: 1.45, col: '#ffd24a' },
  x_ice: { life: 10, hp: 50, spd: 1.3, range: 150, r: 26, sc: 1.1, col: '#8fd8ff', slow: 0.6 },
  x_fire: { life: 10, hp: 40, spd: 1.5, range: 110, r: 26, sc: 1.05, col: '#ff7a30', ball: 2 },
};

function mkPlayer(idx, charId) {
  const ch = CHARS[charId];
  return { idx, team: idx, ch, x: 0, y: 0, vx: 0, vy: 0, aim: 0, hp: ch.hp, maxHp: ch.hp, alive: true, atkCd: 0, skCd: [0, 0, 0],
    dashCd: 0, dashT: 0, dx: 1, dy: 0, inv: 0, stun: 0, slowT: 0, slowMul: 1, sil: 0, shield: 0, shieldMax: 0, shieldT: 0, dr: 0, drT: 0, haste: 0, hasteMul: 1, charge: null, guard: null, tm: 0, hm: 0, kb: null,
    atkHold: false, atkBuf: 0, atkAng: null, hits: 0, adv: false, orbSk: -1, dashN: ch.dashN || 0, stl: 0, stlI: -1, emp: false, cnt: null, seenX: 0, seenY: 0,
    inp: { mx: 0, my: 0 }, want: freshWant(), taken: 0, rage: false, aug: {}, ugN: 0, ugT: 0, ugF: 0, ugR: 0, ultUsed: 0, revUsed: 0, carryHp: 0, shoutHp: 0,
    think: 0, strafe: 1, strafeT: 0, stuckT: 0, lx: 0, ly: 0, unstick: 0, unstickAng: 0 };
}

class Game {
  constructor(myChar, aiChar, diffKey, mapId, chars) {
    this.diff = DIFFS[diffKey] || DIFFS.normal;
    this.surv = !!(chars && chars.length === 8);      // 서바이벌: 8명 각자 한 팀, 전원 컴퓨터, 마지막 생존자가 승리
    setWorld(this.surv ? SURV_SIZE : 960, this.surv ? SURV_SIZE : 540);
    this.setMap(mapId);
    if (this.surv) { this.baseWalls = SURV_MAP.walls; this.walls = this.baseWalls; WALLS = this.walls; }      // 서바이벌 맵의 벽(바위·나무)
    this.quad = !!(chars && chars.length === 4);      // 2대2: chars = 4명의 캐릭터(0·1번이 한 팀, 2·3번이 다른 팀)
    this.players = this.surv ? chars.map((c, i) => { const p = mkPlayer(i, c); p.team = i; return p; })
      : this.quad ? chars.map((c, i) => { const p = mkPlayer(i, c); p.team = i < 2 ? 0 : 1; return p; }) : [mkPlayer(0, myChar), mkPlayer(1, aiChar)];
    this.practice = false;    // true면 연습 모드: 1번은 가만히 서 있는 체력 무한 인형, 시간 제한·라운드 종료 없음
    this.auto0 = this.surv;   // true면 0번(사람 자리)도 AI가 조작 (테스트용, 서바이벌은 전원 AI)
    this.remote = false;      // true면 1번도 사람(온라인 상대)이 조작: AI를 쓰지 않음
    this.ev = []; this.fx = []; this.bullets = []; this.zones = []; this.pools = []; this.minions = []; this.mid = 0;
    this.startMatch();
  }
  foes(p) { const f = this.players.filter(q => q.team !== p.team); return this.surv ? f.concat(this.mons.filter(m => m.alive), this.boss && this.boss.alive ? [this.boss] : []) : f; }      // 상대 팀 사람들 (서바이벌은 살아 있는 몬스터·보스도 적)
  nearFoe(team, x, y) {      // (x,y)에서 가장 가까운 상대 팀 플레이어(살아 있는 사람 우선, 은신한 사람은 마지막으로 보인 자리 기준)
    let best = null, bd = 1e9;
    for (const q of this.players) { if (q.team === team) continue; const hid = q.stl > 0, d = Math.hypot((hid ? q.seenX : q.x) - x, (hid ? q.seenY : q.y) - y) + (q.alive ? 0 : 1e6); if (d < bd) { bd = d; best = q; } }
    return best;
  }
  foe(p) { return this.nearFoe(p.team, p.x, p.y); }
  setMap(id) { this.mapId = MAPS[id] ? id : 'basic'; this.map = MAPS[this.mapId]; this.baseWalls = this.map.walls; this.pw = []; this.walls = this.baseWalls; WALLS = this.walls; }
  rebuildWalls() { this.walls = this.pw.length ? this.baseWalls.concat(this.pw) : this.baseWalls; WALLS = this.walls; }      // 맵 벽 + 소환사가 세운 벽
  startMatch() {
    this.score = [0, 0]; this.round = 1; this.matchWinner = -1;
    for (const p of this.players) { p.aug = {}; p.ch = CHARS[p.ch.id]; p.ultUsed = 0; p.revUsed = 0; p.carryHp = 0; p.shoutHp = 0; p.augOff = null; p.augPick = null; p.maxHp = p.ch.hp; }     // 영구 체력 증가·증강은 한 판(매치) 동안만 유지
    this.augDone = {}; this.augK = null;
    this.startRound();
  }
  startRound() {
    for (const p of this.players) {
      const sp0 = (this.surv ? SPAWN8 : this.quad ? SPAWN4 : SPAWN)[p.idx]; p.x = sp0.x; p.y = sp0.y; p.vx = p.vy = 0; p.aim = p.team === 0 ? 0 : Math.PI;
      p.place = null;
      p.carryHp = p.ch.carryHp ? p.shoutHp : 0; p.shoutHp = 0;      // 굳은 의지: 지난 라운드 함성으로 늘어난 최대 체력 유지
      p.maxHp = p.ch.hp + p.carryHp; p.hp = p.maxHp; p.alive = true; p.atkCd = 0.5;      // 함성 등으로 늘어난 최대 체력은 라운드가 끝나면 초기화
      p.atkBuf = 0; p.skCd = [0, 0, 0]; p.dashCd = 0; p.dashT = 0; p.inv = 0; p.stun = 0; p.dashN = p.ch.dashN || 0; p.stl = 0; p.stlI = -1; p.emp = false; p.cnt = null; p.taken = 0; p.rage = false; p.seenX = p.x; p.seenY = p.y;
      p.slowT = 0; p.sil = 0; p.shield = 0; p.shieldT = 0; p.dr = 0; p.drT = 0; p.haste = 0; p.charge = null; p.guard = null; p.kb = null; p.tm = 0; p.hm = 0; p.inp = { mx: 0, my: 0 }; p.want = freshWant();
      p.hist = []; p.histT = 0; p.pend2 = null; p.nin = 0; p.ninT = 0; p.think = 0.4; p.stuckT = 0; p.lx = p.x; p.ly = p.y; p.unstick = 0; p.atkAng = null; p.hits = 0; p.adv = false; p.orbSk = -1;
      p.ugN = 0; p.ugT = 0; p.ugF = 0; p.ugR = 0; p.snipe = null; p.giant = 0; p.light = 0; p.lightT = 0; p.leap = null; p.hak = null; p.exec = null; p.clones = null; p.ghost = 0; p.cBonus = 0; p.shadowB = 0; p.reS = 0; p.reHit = false; p.uLock = 0;
    }
    this.tq = [];
    this.minions = []; this.pw = []; this.pools = []; this.rebuildWalls();
    this.bullets = []; this.fx = []; this.zones = []; this.fightT = 0; this.res = null; this.ph = 'count'; this.timer = this.surv ? 5 : COUNT_TIME;      // 서바이벌은 5초 카운트다운
    const m = this.map; this.bolts = []; this.boltT = m.bolt ? m.bolt.first : 0; this.heatT = m.heat ? m.heat.every : 0; this.ess = m.ess ? { up: false, t: m.ess.first } : null;
    if (this.surv) this.survReset();
  }
  setMove(mx, my) { this.players[0].inp = { mx, my }; }
  pressDash() { this.pressDashP(0); }
  pressSkill(i, ang, fr) { this.pressSkillP(0, i, ang, fr); }
  pressAttack(ang) { this.pressAttackP(0, ang); }
  // 플레이어 번호를 지정하는 입력 (온라인 대전에서 1번 입력용)
  pressDashP(k, dx, dy) { if (this.ph === 'fight') { const w = this.players[k].want; w.dash = 1; const l = Math.hypot(dx, dy); w.dd = l > 0.2 ? [dx / l, dy / l] : null; } }      // dx,dy: 누른 사람 화면에서 정한 대시 방향(서버가 늦게 받아도 같은 방향으로 감)
  pressSkillP(k, i, ang, fr) { if (this.ph === 'fight' && i >= 0 && i < 4) { const w = this.players[k].want; w.sk[i] = 1; w.angs[i] = typeof ang === 'number' ? ang : null; w.dists[i] = typeof fr === 'number' ? fr : null; } }
  pressAttackP(k, ang) { if (this.ph === 'fight') { this.players[k].atkBuf = ATK_BUFFER; this.players[k].atkAng = typeof ang === 'number' ? ang : null; } }

  update(dt) {
    WALLS = this.walls; if (this.surv) setWorld(SURV_SIZE, SURV_SIZE); else setWorld(960, 540);      // 서버에서 여러 판(서바이벌·대전)이 번갈아 돌아도 맵 크기가 섞이지 않게
    for (const f of this.fx) f.life -= dt;
    this.fx = this.fx.filter(f => f.life > 0);
    if (this.ph === 'count') {
      this.timer -= dt;
      for (const p of this.players) { const e = this.foe(p); p.aim = Math.atan2(e.y - p.y, e.x - p.x); }
      if (this.timer <= 0) { this.ph = 'fight'; this.fightT = 0; }
    } else if (this.ph === 'fight') {
      if (this.surv && this.human0 && !this.remote) { const p0 = this.players[0]; if (!p0.sPick && p0.sQ && p0.sQ.length) { const kd = p0.sQ.shift(), of = augOffers(p0, kd); if (of.length) p0.sPick = { kind: kd, offers: of }; } }
      if (!(this.surv && this.human0 && !this.remote && this.players[0].sPick)) { this.fightT += dt; this.stepFight(dt); }      // 서바이벌: 증강 고르는 동안 잠깐 멈춤
      if (this.practice) { const d = this.players[1], sp = SPAWN[1]; d.hp = d.maxHp; d.alive = true; d.stun = 0; d.slowT = 0; d.slowMul = 1; d.charge = null; d.inp = { mx: 0, my: 0 }; d.x = sp.x; d.y = sp.y; d.vx = d.vy = 0; this.players[0].hp = Math.max(this.players[0].hp, 1); this.fightT = 0; this.res = null; this.ph = 'fight'; }      // 연습 인형은 죽지도 움직이지도 않음
    }
    else if (this.ph === 'end') {
      this.timer -= dt;
      if (this.timer <= 0) {
        if (this.score.some(s => s >= WIN)) { this.ph = 'over'; this.matchWinner = this.score[0] >= WIN ? 0 : 1; }      // 점수는 팀 기준(0: 왼쪽 팀, 1: 오른쪽 팀)
        else { this.round++; const k = this.augKind(); if (k) this.beginAug(k); else this.startRound(); }
      }
    }
    else if (this.ph === 'aug') {      // 증강 고르기: 모두 고르면 다음 라운드. 온라인은 제한 시간이 지나면 남은 사람은 무작위
      this.timer -= dt;
      if (this.augLim && this.timer <= 0) for (const p of this.players) if (!p.augPick) p.augPick = p.augOff[Math.floor(Math.random() * p.augOff.length)];
      if (this.players.every(p => p.augPick)) this.endAug();
    }
  }
  // ── 증강 ──
  augKind() {      // 이번 라운드가 끝난 뒤 고를 증강 종류 (1라운드 뒤 스탯, 2라운드 뒤 스킬, 그 뒤 한쪽이 2승이면 궁극기)
    if (!this.augOn || this.practice) return null;
    const D = this.augDone;
    if (!D.stat) return 'stat'; if (!D.skill) return 'skill';
    if (!D.ult && Math.max(this.score[0], this.score[1]) >= 2) return 'ult';
    return null;
  }
  isHuman(p) { return this.hs ? this.hs.has(p.idx) : !!(this.human0 && p.idx === 0); }      // 서바이벌에서 사람이 조작하는 자리 (온라인: hs = 사람 자리 번호들)
  isAI(p) { if (this.aiSeats && this.aiSeats.has(p.idx)) return true; return !this.remote && !this.practice && ((this.surv && !(this.human0 && p.idx === 0)) || (p.idx === 1 && !this.quad) || (p.idx === 0 && this.auto0)); }
  beginAug(k) {
    this.ph = 'aug'; this.augK = k; this.timer = this.augLim || 0;
    this.bullets = []; this.zones = []; this.pools = []; this.minions = []; this.pw = []; this.rebuildWalls(); this.tq = [];
    for (const p of this.players) { p.augOff = augOffers(p, k); p.augPick = null; if (this.isAI(p)) p.augPick = p.augOff[Math.floor(Math.random() * p.augOff.length)]; }
  }
  pickAug(k, id) { const p = this.players[k]; if (this.ph === 'aug' && p && !p.augPick && p.augOff && p.augOff.includes(id)) p.augPick = id; }
  endAug() {
    const k = this.augK;
    for (const p of this.players) { p.aug[k] = p.augPick; augChar(p); p.augOff = null; p.augPick = null; }
    this.augDone[k] = 1; this.augK = null; this.startRound();
  }

  clearR(x1, y1, x2, y2, r) {      // 반지름 r짜리 몸이 벽에 안 걸리고 갈 수 있는 직선인지
    const d = Math.hypot(x2 - x1, y2 - y1), n = Math.max(1, Math.ceil(d / 8));
    for (let i = 0; i <= n; i++) {
      const x = x1 + (x2 - x1) * i / n, y = y1 + (y2 - y1) * i / n;
      for (const w of WALLS) if (wallDist(w, x, y) < r) return false;
    }
    return true;
  }
  navDir(p, tx, ty) {      // 목표 쪽으로 갈 방향(단위벡터). 벽에 막히면 격자 길찾기(BFS)로 돌아가는 길을 찾음
    const dx = tx - p.x, dy = ty - p.y, dd = Math.hypot(dx, dy) || 1, S = 20, C = Math.ceil(W / S), Rw = Math.ceil(H / S), rr0 = R + 3;
    if (this.clearR(p.x, p.y, tx, ty, rr0)) return [dx / dd, dy / dd];
    if (this._gw !== this.walls) {
      this._gw = this.walls; const g = new Uint8Array(C * Rw);
      for (let j = 0; j < Rw; j++) for (let i = 0; i < C; i++) { const x = i * S + S / 2, y = j * S + S / 2; let b = x < R || x > W - R || y < R || y > H - R; if (!b) for (const w of this.walls) if (wallDist(w, x, y) < rr0) { b = true; break; } g[j * C + i] = b ? 1 : 0; }
      this._g = g;
    }
    const g = this._g, si = clamp(Math.floor(p.x / S), 0, C - 1), sj = clamp(Math.floor(p.y / S), 0, Rw - 1), prev = new Int32Array(C * Rw).fill(-2), q = [sj * C + si]; prev[q[0]] = -1;
    let goal = -1;
    for (let h = 0; h < q.length; h++) {
      const c = q[h], ci = c % C, cj = (c - ci) / C;
      if (Math.hypot(ci * S + S / 2 - tx, cj * S + S / 2 - ty) < S * 1.6 && (g[c] === 0 || h === 0)) { goal = c; break; }
      for (let k = 0; k < 8; k++) {
        const ox = [1, -1, 0, 0, 1, 1, -1, -1][k], oy = [0, 0, 1, -1, 1, -1, 1, -1][k], ni = ci + ox, nj = cj + oy;
        if (ni < 0 || nj < 0 || ni >= C || nj >= Rw) continue; const nc = nj * C + ni; if (prev[nc] !== -2 || g[nc]) continue;
        if (k >= 4 && (g[cj * C + ni] || g[nj * C + ci])) continue;      // 모서리 가로지르기 금지
        prev[nc] = c; q.push(nc);
      }
    }
    if (goal < 0) return [dx / dd, dy / dd];
    const path = []; for (let c = goal; c >= 0; c = prev[c]) path.push(c); path.reverse();      // 시작 → 목표
    let pick = path[Math.min(path.length - 1, 3)];      // 몇 칸 앞 지점을 향해 감(바로 앞 모서리에 걸리지 않게)
    for (let k = Math.min(path.length - 1, 7); k >= 1; k--) { const c = path[k], x = (c % C) * S + S / 2, y = Math.floor(c / C) * S + S / 2; if (this.clearR(p.x, p.y, x, y, rr0 - 1)) { pick = c; break; } }
    const wx = (pick % C) * S + S / 2 - p.x, wy = Math.floor(pick / C) * S + S / 2 - p.y, wl = Math.hypot(wx, wy) || 1;
    return [wx / wl, wy / wl];
  }
  clear(x1, y1, x2, y2, own) {      // own: 이 플레이어가 세운 벽은 통과로 침(소환사 평타)
    const d = Math.hypot(x2 - x1, y2 - y1), n = Math.max(1, Math.ceil(d / 10));
    for (let i = 1; i < n; i++) {
      const x = x1 + (x2 - x1) * i / n, y = y1 + (y2 - y1) * i / n;
      for (const w of WALLS) if (!(own != null && w.own === own) && wallDist(w, x, y) < 6) return false;
    }
    return true;
  }

  dealDamage(src, t, dmg, o) {
    if (!t.alive || t.dashT > 0 || t.inv > 0) return false;
    if (this.surv && !t.mon) { t.grRv = 1.5; if (t.stl > 0 && t.stlI < 0) t.stl = 0; }
    if (t.cnt && src !== t) { this.blockedBy(t); return false; }      // 반격 중에는 어떤 공격(방향·거리 상관없이)도 막음
    const sp = src && src.ch ? src : null, basic = !!((o && o.basic) || (sp && this._basic === sp));
    if (sp && sp !== t && sp.cBonus > 0) { dmg += sp.cBonus; sp.cBonus = 0; }      // 반격(전사): 막아 둔 추가 피해
    if (sp && !basic && sp.ch.skDmg) dmg *= sp.ch.skDmg;      // 일격: 스킬 피해 +15%
    let a = dmg * (this.otOn() ? OT_DMG_MUL : 1);   // 서든데스 규칙: 모든 데미지 2배 (서바이벌은 없음)
    if (t.drT > 0) a *= 1 - t.dr;      // 받는 피해 감소 버프(전사의 함성)
    if (t.ch.dmgIn) a *= t.ch.dmgIn;      // 단단함
    if (this.vulnOn(t)) a *= 1.15;      // 위법: 법률 구역 안의 적은 받는 피해 +15%
    const lawMul = this.pools.some(z => z.kind === 'pool' && z.f.sil && this.players[z.owner].team === t.team && Math.hypot(z.x - t.x, z.y - t.y) <= z.r) ? 0.8 : 1; a *= lawMul;
    if (t.ch.rageAt && !t.rage) { t.taken += a; if (t.taken >= t.ch.rageAt) { t.rage = true; t.taken = 0; this.ev.push({ k: 'text', x: t.x, y: t.y - 36, txt: '분노!', col: '#ffd24a' }); } }      // 탱커: 받은 피해(보호막이 막은 양 포함)가 쌓이면 분노
    if (t.shieldT > 0 && t.shield > 0) { const ab = Math.min(t.shield, a); t.shield -= ab; a -= ab; if (t.shield <= 0) { const si = t.ch.skills.findIndex(k => k.fx.some(f => f.t === 'shield')); if (si >= 0) t.skCd[si] = Math.max(0, t.skCd[si] - t.shieldT); t.shieldT = 0; if (t.ch.shieldFrag) this.shieldFrag(t); } }      // 방패가 깨지면 그때부터 쿨타임
    t.hp -= a;
    if (sp && sp !== t) t.lastBy = sp;      // 마지막으로 때린 사람 (서바이벌 흡수용)
    if (t.mon) this.monHit(t, src);      // 몬스터: 넉백·깜빡임·어그로
    if (sp && basic && sp.ch.vamp && sp !== t && a > 0) sp.hp = Math.min(sp.maxHp, sp.hp + a * sp.ch.vamp);      // 흡혈
    if (o && o.stun) { t.stun = Math.max(t.stun, o.stun); t.charge = null; t.cnt = null; }
    if (o && o.slowT) { t.slowT = Math.max(t.slowT, o.slowT); t.slowMul = o.slowMul != null ? o.slowMul : 0.5; }
    this.ev.push({ k: 'hit', x: t.x, y: t.y - 8, d: Math.round(dmg * (this.otOn() ? OT_DMG_MUL : 1) * (t.drT > 0 ? 1 - t.dr : 1) * lawMul * (t.ch.dmgIn || 1) * (this.vulnOn(t) ? 1.15 : 1)), to: t.idx, ...(t.mon ? { mon: 1, mx: t.x, my: t.y, ang: sp && sp !== t ? Math.atan2(t.y - sp.y, t.x - sp.x) : 0, y: t.y - t.r - 56 } : {}), au: o && o.au ? 1 : 0 });      // au: 증강 스킬·궁극기 피해(노란 숫자)
    return true;
  }

  vulnOn(t) { return this.pools.some(z => z.kind === 'pool' && z.f.vuln && this.players[z.owner].team !== t.team && Math.hypot(z.x - t.x, z.y - t.y) <= z.r); }
  shieldFrag(t) {      // 파편: 방패가 깨지면 주변 10 피해
    const F = t.ch.shieldFrag; this.fx.push({ k: 'ring', x: t.x, y: t.y, r: F.r, life: 0.5, max: 0.5, col: '#7ee7ff' }); this.ev.push({ k: 'text', x: t.x, y: t.y - 58, txt: '방패 파편!', col: '#7ee7ff' });
    for (const e of this.foes(t)) if (e.alive && Math.hypot(e.x - t.x, e.y - t.y) <= F.r + R) this.dealDamage(t, e, F.dmg, { au: 1 });
    this.hitMinions(t.idx, m => Math.hypot(m.x - t.x, m.y - t.y) <= F.r + m.r, F.dmg);
  }
  blockedBy(t) {
    if (t.ch.parryReset && t.cnt && !t.cnt.blocked) { t.skCd[0] = 0; this.ev.push({ k: 'text', x: t.x, y: t.y - 78, txt: '단검 쿨타임 초기화', col: '#ffd24a' }); }      // 막고 찌르고
    if (!t.cnt.blocked) this.ev.push({ k: 'text', x: t.x, y: t.y - 58, txt: '막음!', col: '#ffd24a' });
    t.cnt.blocked = true;
    this.fx.push({ k: 'ring', x: t.x, y: t.y, r: 34, life: 0.2, max: 0.2, col: '#ffffff' });
  }
  endStealth(p) {      // 은신이 끝나거나 풀리면 그때부터 스킬 쿨타임이 돎
    if (p.stl > 0 && p.stlI < 0) p.grRv = 1.5;      // 풀숲 은신은 공격·피격하면 잠깐 풀림
    if (p.stl > 0 || p.stlI >= 0) { p.stl = 0; if (p.stlI >= 0) p.skCd[p.stlI] = p.ch.skills[p.stlI].cd; p.stlI = -1; if (p.ch.shadowAtk) p.shadowB = 1; }      // 그림자 일격: 은신에서 나온 첫 평타 강화
  }
  fireProj(p, f, ang) {
    const base = typeof ang === 'number' ? ang : p.aim;
    const n = f.n || 1, sp = f.spread || 0;
    for (let k = 0; k < n; k++) {
      const a = base + (k - (n - 1) / 2) * sp;
      this.bullets.push({ x: p.x + Math.cos(a) * (R + 4), y: p.y + Math.sin(a) * (R + 4), vx: Math.cos(a) * f.speed, vy: Math.sin(a) * f.speed,
        r: f.r || 5, dmg: f.dmg, owner: p.idx, pierce: !!f.pierce, aoe: f.aoe || 0, aoeDmg: f.aoeDmg, stun: f.stun || 0, slowT: f.slowT || 0, slowMul: f.slowMul != null ? f.slowMul : 1,
        life: f.life || 1.4, col: f.col || null, hit: false, basic: !!f.basic, tp: !!f.tp, hom: f.hom || 0, pass: !!f.pass, push: f.push || 0, pull: f.pull || 0, wallDmg: f.wallDmg || 0, wp: !!f.wp, wallStun: f.wallStun || 0, carry: !!f.carry, au: f.au ? 1 : 0, ember: f.ember || null, recyc: f.recyc ? 1 : 0, frz: f.frz ? 1 : 0 });
    }
  }
  knock(src, t, b) {      // 밀치기/끌어당기기: 잠깐 움직이게 함. 벽(맵 가장자리 포함)에 막히면 추가 피해(밀물)
    let dx, dy, dist;
    if (b.pull) { dx = src.x - t.x; dy = src.y - t.y; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l; dist = Math.min(b.pull, Math.max(0, l - (2 * R + 6))); }
    else { const sp = Math.hypot(b.vx, b.vy) || 1; dx = b.vx / sp; dy = b.vy / sp; dist = b.push; }
    if (dist <= 0) return;
    const cl = b.carry ? Math.max(0.1, b.life) : 0.2, csp = b.carry ? Math.hypot(b.vx, b.vy) : dist / 0.2;      // 밀물: 파도가 끝날 때까지 파도와 함께 밀려감
    t.kb = { dx, dy, left: cl, speed: csp, wall: b.pull ? 0 : (b.wallDmg || 0), stun: b.pull ? 0 : (b.wallStun || 0), src, hitW: false, endStun: b.pull && src.ch && src.ch.pullStun ? src.ch.pullStun : 0 };      // 강한 물살: 끌려온 뒤 기절
    if (b.pull) { b.pulled = true; this.fx.push({ k: 'tether', x: t.x, y: t.y, follow: src.idx, len: dist, w: 0, life: 0.28, max: 0.28, col: '#7fd3ff' }); }
    t.charge = null; t.cnt = null; t.guard = null;
  }
  makeTornado(p, x, y, f, delay) {      // 직선이 끝난 자리에 원(예고 0.5초) → 토네이도
    const zx = clamp(x, 20, W - 20), zy = clamp(y, 20, H - 20);
    const dl = delay != null ? delay : f.delay;
    this.pools.push({ kind: 'tornado', owner: p.idx, x: zx, y: zy, r: f.r, t: dl, max: dl, f });
    this.fx.push({ k: 'bolt', x: zx, y: zy, r: f.r, life: dl, max: dl, tz: p.idx, follow: p.idx, col: '#4aa8ff' });
  }
  tornPull(b, t) {      // 직선에 맞은 상대는 원 중심으로 빨려 들어감
    const dx = b.ex - t.x, dy = b.ey - t.y, d = Math.hypot(dx, dy); if (d < 6) return;
    const left = Math.max(0.12, b.life); t.kb = { dx: dx / d, dy: dy / d, left, speed: d / left, wall: 0, src: this.players[b.owner], hitW: false };
    t.charge = null; t.cnt = null; t.guard = null;
  }
  stepPools(dt) {      // 웅덩이(적 둔화·내 이속 증가), 용오름(예고 뒤 토네이도)
    if (!this.pools.length) return;
    for (const z of this.pools) {
      z.t -= dt; const o = this.players[z.owner], F = z.f;
      if (z.kind === 'tornado') {
        if (z.t <= 0 && !z.fired) {
          z.fired = true;
          this.fx.push({ k: 'whirl', x: z.x, y: z.y, r: z.r, life: F.hold, max: F.hold, col: F.col });
          for (const q of this.foes(o)) if (q.alive && Math.hypot(q.x - z.x, q.y - z.y) <= z.r + R) { if (this.dealDamage(o, q, F.dmg, { stun: F.hold })) { q.vx = q.vy = 0; q.kb = null; } }
          this.hitMinions(z.owner, m => Math.hypot(m.x - z.x, m.y - z.y) <= z.r + m.r, F.dmg);
        }
        continue;
      }
      if (z.kind !== 'pool' && z.kind !== 'trap') { this.stepUltZone(z, o, dt); continue; }
      if (z.kind === 'trap') {      // 덫: 무장된 뒤 밟은 적에게 피해 + 속박
        if (z.arm > 0) { z.arm -= dt; continue; }
        for (const q of this.foes(o)) if (q.alive && q.dashT <= 0 && q.inv <= 0 && Math.hypot(q.x - z.x, q.y - z.y) <= z.r + 8) {
          this.fx.push({ k: 'ring', x: z.x, y: z.y, r: z.r + 20, life: 0.3, max: 0.3, col: '#cfd3dc' }); this.ev.push({ k: 'text', x: q.x, y: q.y - 30, txt: '덫!', col: '#cfd3dc' });
          this.dealDamage(o, q, F.dmg, null); q.slowT = Math.max(q.slowT, z.root); q.slowMul = 0; q.charge = null; q.cnt = null;
          z.t = 0; if (z.fo) z.fo.life = 0; break;
        }
        continue;
      }
      if (F.hot) { z.hk = (z.hk || 0) + dt; if (z.hk >= 1) { z.hk -= 1; for (const q of this.foes(o)) if (q.alive && Math.hypot(q.x - z.x, q.y - z.y) <= z.r) this.dealDamage(o, q, F.hot, { au: 1 }); } }      // 뜨거운 물: 위에 있으면 초당 5
      for (const q of this.players) {
        if (!q.alive) continue;
        if (Math.hypot(z.x - q.x, z.y - q.y) > z.r) continue;
        if (q.team === o.team) { const hm = q === o ? F.haste : F.allyHaste; if (hm && !(q.haste > 0.3 && q.hasteMul > hm)) { q.haste = Math.max(q.haste, 0.3); q.hasteMul = hm; } }      // 시전자 +20%, 같은 팀 +10%
        else if (q.dashT <= 0 && q.inv <= 0) { if (!(q.slowT > 0.3 && q.slowMul < F.slow)) { q.slowT = Math.max(q.slowT, 0.3); q.slowMul = F.slow; } if (F.sil) q.sil = Math.max(q.sil, 0.3); }      // 법률: 느려지고 스킬 봉인
      }
    }
    this.pools = this.pools.filter(z => z.t > 0);
  }
  explode(b, noDmg) {      // noDmg: 직격으로 이미 피해를 줬을 때는 폭발 효과만(피해 2번 방지)
    this.fx.push({ k: 'ring', x: b.x, y: b.y, r: b.aoe, life: 0.3, max: 0.3, col: b.col || '#ff8a4a' });
    if (b.ember) { const E = b.ember; this.pools.push({ kind: 'ember', owner: b.owner, x: b.x, y: b.y, r: E.r, t: E.dur, max: E.dur, tk: 0, f: E }); this.fx.push({ k: 'ember', x: b.x, y: b.y, r: E.r, life: E.dur, max: E.dur, col: '#ff7a30', follow: b.owner }); }      // 잔불: 터진 자리에 불바닥
    if (!noDmg) for (const e of this.foes(this.players[b.owner])) if (e.alive && Math.hypot(e.x - b.x, e.y - b.y) <= b.aoe + R) this.dealDamage(this.players[b.owner], e, b.aoeDmg != null ? b.aoeDmg : b.dmg, b);
    if (!noDmg) this.hitMinions(b.owner, m => Math.hypot(m.x - b.x, m.y - b.y) <= b.aoe + m.r, b.aoeDmg != null ? b.aoeDmg : b.dmg);
  }
  chargeEnd(p, c) {      // 끝까지 돌진하면 도착 지점에서 원형 범위 기절
    if (c.re && !c.hit && !p.reUsed) p.reS = 0.5;      // 이동 참: 안 맞혔으면 0.5초 안에 한 번 더
    if (!c.endR) return;
    if (c.soft) {      // 날개짓: 도착하면 가까운 적을 밀쳐냄 (피해 없음)
      this.fx.push({ k: 'ring', x: p.x, y: p.y, r: c.endR, life: 0.35, max: 0.35, col: c.col || '#fff3b0' });
      for (const e of this.foes(p)) if (e.alive && e.dashT <= 0 && e.inv <= 0 && Math.hypot(e.x - p.x, e.y - p.y) <= c.endR + R) {
        const dx = e.x - p.x, dy = e.y - p.y, l = Math.hypot(dx, dy) || 1;
        e.kb = { dx: dx / l, dy: dy / l, left: 0.4, tot: 0.4, ease: true, speed: c.push / 0.4, wall: 0, stun: 0, src: p, hitW: false }; e.charge = null; e.cnt = null; e.guard = null;      // 처음엔 빠르게 밀리다 점점 느려지며 멈춤(넉백)
        this.fx.push({ k: 'ring', x: e.x, y: e.y, r: 34, life: 0.3, max: 0.3, col: '#ffffff' });
      }
      return;
    }
    this.fx.push({ k: 'ring', x: p.x, y: p.y, r: c.endR, life: 0.4, max: 0.4, col: c.col || '#5b8def' });
    this.hitMinions(p.idx, m => Math.hypot(m.x - p.x, m.y - p.y) <= c.endR + m.r, c.dmg);
    for (const e of this.foes(p)) if (e.alive && e.dashT <= 0 && e.inv <= 0 && Math.hypot(e.x - p.x, e.y - p.y) <= c.endR + R) {
      if (!(c.hits ? c.hits.has(e.idx) : c.hit)) this.dealDamage(p, e, c.dmg, Object.assign({}, c, { stun: 0 }));      // 경로에서 안 맞았다면 원 안에서 12 피해 (한 번만)
      if (!e.alive) continue;
      e.stun = Math.max(e.stun, c.endStun); e.charge = null; this.ev.push({ k: 'text', x: e.x, y: e.y - 30, txt: '기절!', col: '#ffd24a' }); }
  }
  hitT(e, f) {      // 범위 판정. 온라인(서버)에서는 지연 때문에 화면과 서버 위치가 어긋나므로: 몸 판정을 줄이고, 현재 위치와 '조금 앞선 위치' 둘 다 범위 안일 때만 맞음
    if (!this.remote) return f(e.x, e.y, R);
    const at = this._basic;
    if (at) {      // 근접 평타: 공격한 사람 화면 기준(지연만큼 조금 전 위치도 인정) — 화면에서 닿았으면 맞음
      if (f(e.x, e.y, R)) return true;
      const back = Math.min(0.2, (at.lat || 0.06) + 0.06); for (const h of e.posH || []) if (this.fightT - h[0] <= back && f(h[1], h[2], R * 0.9)) return true;
      return false;
    }
    const pd = R * 0.6; return f(e.x, e.y, pd) && f(e.x + (e.vx || 0) * LAG, e.y + (e.vy || 0) * LAG, pd);
  }
  coneHit(p, range, arc, dmg, o, ang) {
    const A = typeof ang === 'number' ? ang : p.aim, life = (o && o.guard) || 0.2;
    this.fx.push({ k: 'cone', x: p.x, y: p.y, a: A, arc, r: range, life, max: life, col: (o && o.col) || '#e8edf7', follow: o && o.guard ? p.idx : -1, fist: !o && !!p.ch.atk.fist });
    let n = 0;
    for (const e of this.foes(p)) { if (e.alive && this.hitT(e, (x, y, pd) => Math.hypot(x - p.x, y - p.y) <= range + pd && Math.abs(normAng(Math.atan2(y - p.y, x - p.x) - A)) <= arc / 2)) { if (this.dealDamage(p, e, dmg, o)) n++; } }
    this.hitMinions(p.idx, m => Math.hypot(m.x - p.x, m.y - p.y) <= range + m.r && Math.abs(normAng(Math.atan2(m.y - p.y, m.x - p.x) - A)) <= arc / 2, dmg);
    return n;
  }
  lineArea(src, x, y, A, len, width, dmg, o) {      // 고정 위치의 직선 범위를 지금 판정
    this.fx.push({ k: 'line', x, y, a: A, len, w: width, life: 0.25, max: 0.25, col: (o && o.col) || '#e8edf7' });
    const c = Math.cos(A), s = Math.sin(A);
    for (const e of this.foes(src)) {
      if (e.alive && this.hitT(e, (qx, qy, pd) => { const ex = qx - x, ey = qy - y, along = ex * c + ey * s, perp = Math.abs(-ex * s + ey * c); return along >= -pd && along <= len + pd && perp <= width / 2 + pd; })) this.dealDamage(src, e, dmg, o);
    }
    this.hitMinions(src.idx, m => { const mx = m.x - x, my = m.y - y, al = mx * c + my * s, pe = Math.abs(-mx * s + my * c); return al >= -m.r && al <= len + m.r && pe <= width / 2 + m.r; }, dmg);
  }
  lineHit(p, len, width, dmg, o, ang) { this.lineArea(p, p.x, p.y, typeof ang === 'number' ? ang : p.aim, len, width, dmg, o); }
  stepZones(dt) {      // 선딜이 있는 범위 스킬: 범위가 먼저 보이고, 시간이 지나면 그 자리에서 판정(그 사이 벗어나거나 대시로 피하면 안 맞음)
    for (const z of this.zones) {
      z.t -= dt;
      if (z.t <= 0) { z.done = true; this.lineArea(this.players[z.owner], z.x, z.y, z.a, z.len, z.w, z.dmg, z.o); }
    }
    this.zones = this.zones.filter(z => !z.done);
  }
  useSkill(p, i, angArg, frArg) {
    if (i === 2 && p.ch.freeHammer && p.hm > 0) { p.hm = 0; p.tm = 0; this.ev.push({ k: 'text', x: p.x, y: p.y - 40, txt: '심판 해제', col: '#ffd24a' }); return; }      // 자유로운 심판: 다시 누르면 기본공격으로
    const sk = skOf(p, i), aimed = typeof angArg === 'number', ang = aimed ? angArg : p.aim, n0 = p.nin | 0;      // n0: 이 스킬을 쓰기 전 인술 스택
    this.ugCount(p, i, !!(i === 0 && p.tm && p.ch.skills[0].alt));      // 궁극기 게이지: 스킬을 쓰기만 하면 1칸
    if (i === 0 && p.ch.skills[0].alt) p.tm = p.tm ? 0 : 1;      // 썰물을 쓰면 밀물로, 밀물을 쓰면 썰물로 (쿨타임 7초가 지나면 그 스킬을 쓸 수 있음)
    if (p.stl > 0 && !sk.fx.some(f => f.t === 'stealth')) this.endStealth(p);      // 스킬을 쓰면 은신이 풀림
    if (p.ch.empAtk) p.emp = true;      // 스킬을 쓰면 다음 기본공격 강화
    p.skCd[i] = sk.cd;                 // 시전하자마자 쿨타임이 돌기 시작
    this.ninGain(p);      // 닌자 인술 +1
    this.ev.push({ k: 'skill', p: p.idx, i });
    for (const f of sk.fx) {
      if (f.t === 'proj') this.fireProj(p, f, ang);
      else if (f.t === 'aoe') {
        const rg = !!(f.rageDmg && p.rage); if (rg) { p.rage = false; p.taken = 0; }      // 분노의 강타: 한 번 쓰면 원래대로
        this.fx.push({ k: 'ring', x: p.x, y: p.y, r: f.radius * (rg ? 1.1 : 1), life: rg ? 0.45 : 0.3, max: rg ? 0.45 : 0.3, col: rg ? '#ffd24a' : (f.col || '#ffffff') });
        for (const e of this.foes(p)) if (e.alive && Math.hypot(e.x - p.x, e.y - p.y) <= f.radius * (rg ? 1.1 : 1) + R) this.dealDamage(p, e, rg ? f.rageDmg : f.dmg, f);
        this.hitMinions(p.idx, m => Math.hypot(m.x - p.x, m.y - p.y) <= f.radius * (rg ? 1.1 : 1) + m.r, rg ? f.rageDmg : f.dmg);
      } else if (f.t === 'cone') {
        if (f.guard) {      // 막기 먼저, 피해는 막기가 끝난 뒤(stepPlayer)에 범위 안의 적에게
          this.fx.push({ k: 'cone', x: p.x, y: p.y, a: ang, arc: f.arc, r: f.range, life: f.guard, max: f.guard, col: f.col || '#e8edf7', follow: p.idx });
          p.guard = { a: ang, arc: f.arc, r: f.range, t: f.guard, dmg: f.dmg, o: f };
        } else this.coneHit(p, f.range, f.arc, f.dmg, f, ang);
      } else if (f.t === 'line') {
        if (f.delay) {
          this.zones.push({ owner: p.idx, x: p.x, y: p.y, a: ang, len: f.len, w: f.w, dmg: f.dmg, o: f, t: f.delay });
          this.fx.push({ k: 'tele', x: p.x, y: p.y, a: ang, len: f.len, w: f.w, life: f.delay, max: f.delay, col: f.col || '#ff8a4a', dl: 1 });
        } else this.lineHit(p, f.len, f.w, f.dmg, f, ang);
      }
      else if (f.t === 'pool') {      // 조류술사 웅덩이: 내 자리에 설치, 만들어질 때 안에 있는 적에게 피해
        const zx = clamp(p.x + Math.cos(ang) * f.dist, 20, W - 20), zy = clamp(p.y + Math.sin(ang) * f.dist, 20, H - 20);
        this.pools.push({ kind: 'pool', owner: p.idx, x: zx, y: zy, r: f.r, t: f.dur, max: f.dur, f });
        if (f.sil) p.skCd[i] = sk.cd + f.dur;      // 법률: 구역이 끝난 뒤부터 쿨타임(구역 중엔 버튼에 풀 쿨타임 표시)
        this.fx.push({ k: 'pool', x: zx, y: zy, r: f.r, life: f.dur, max: f.dur, col: f.col, follow: p.idx });
        if (f.dmg) { for (const e of this.foes(p)) if (e.alive && Math.hypot(e.x - zx, e.y - zy) <= f.r + R) this.dealDamage(p, e, f.dmg, f.au ? { au: 1 } : null); this.hitMinions(p.idx, m => Math.hypot(m.x - zx, m.y - zy) <= f.r + m.r, f.dmg); }
      } else if (f.t === 'tornado') {      // 용오름: 작은 원이 먼저 보이고(번개처럼) 잠시 뒤 토네이도
        const [zx, zy] = tornPos(this, p, f, ang, aimed ? frArg : undefined), a2 = Math.atan2(zy - p.y, zx - p.x), len = Math.max(30, Math.hypot(zx - p.x, zy - p.y) - (R + 4));
        this.fireProj(p, { dmg: 0, speed: f.speed, r: f.pr, life: len / f.speed, col: f.col }, a2);
        const tb = this.bullets[this.bullets.length - 1]; tb.torn = f; tb.ex = zx; tb.ey = zy;      // 직선으로 날아가다 끝나면 원(토네이도)이 됨
      }
      else if (f.t === 'counter') {
        p.cnt = { a: ang, t: f.block, len: f.len, w: f.w, hit: f.hit, miss: f.miss, blocked: false, col: f.col, au: f.au ? 1 : 0 };
        this.fx.push({ k: 'tri', x: p.x, y: p.y, a: ang, len: f.len, w: f.w, life: f.block, max: f.block, col: f.col || '#ff6b6b' });
      } else if (f.t === 'stealth') {
        p.stl = f.dur; p.stlI = i; p.stlMul = f.speed; p.skCd[i] = sk.cd + f.dur;      // 은신이 끝난 뒤부터 쿨타임
        this.fx.push({ k: 'ring', x: p.x, y: p.y, r: 44, life: 0.35, max: 0.35, col: '#9aa4b8' });
      }
      else if (f.t === 'shield') { p.shield = f.amount; p.shieldMax = f.amount; p.shieldT = f.dur; p.skCd[i] = sk.cd + f.dur; }      // 방패가 끝난 뒤부터 쿨타임(방패 중엔 화면에 풀 쿨타임으로 표시)
      else if (f.t === 'buff') {
        if (f.haste) { p.haste = f.dur; p.hasteMul = f.haste; }
        if (f.ghost) p.ghost = f.dur;      // 바람: 질풍 동안 벽 통과
        if (f.dr) { p.dr = f.dr; p.drT = f.dur; }
        if (f.maxHp) { p.maxHp += f.maxHp; p.hp += f.maxHp; p.shoutHp += f.maxHp; this.ev.push({ k: 'text', x: p.x, y: p.y - 30, txt: '최대 체력 +' + f.maxHp, col: '#ffd24a' }); }
        this.fx.push({ k: 'ring', x: p.x, y: p.y, r: 60, life: 0.4, max: 0.4, col: f.col || '#ffd24a' });
      } else if (f.t === 'trap') {      // 닌자 덫: 앞쪽에 설치, 적이 밟으면 피해 + 속박
        const zx = clamp(p.x + Math.cos(ang) * f.dist, 20, W - 20), zy = clamp(p.y + Math.sin(ang) * f.dist, 20, H - 20), r = f.r;
        const mine = this.pools.filter(z => z.owner === p.idx && z.kind === 'trap'); while (mine.length >= f.maxN) { const o = mine.shift(); o.t = 0; if (o.fo) o.fo.life = 0; }
        const fo = { k: 'trap', x: zx, y: zy, r, life: f.life, max: f.life, col: f.col, follow: p.idx };
        this.fx.push(fo); this.pools.push({ kind: 'trap', owner: p.idx, x: zx, y: zy, r, t: f.life, max: f.life, arm: f.arm, f, root: f.root, fo });
      } else if (f.t === 'decoy') {      // 닌자 분신 포대: 한 자리에 서서 사거리 안의 적에게 자동 사격
        let zx = clamp(p.x + Math.cos(ang) * f.dist, 20, W - 20), zy = clamp(p.y + Math.sin(ang) * f.dist, 20, H - 20); if (!this.clear(p.x, p.y, zx, zy)) { zx = p.x + Math.cos(ang) * 40; zy = p.y + Math.sin(ang) * 40; }
        const mine = this.minions.filter(m => m.owner === p.idx && m.kind === 'nin' && m.hp > 0); while (mine.length >= f.maxN) mine.shift().hp = 0;
        this.minions.push({ id: ++this.mid, kind: 'nin', owner: p.idx, x: zx, y: zy, vx: 0, vy: 0, hp: 1, maxHp: 1, r: R, life: f.life, maxLife: f.life, f, aim: ang, fire: 0, fireT: 0.4, guard: 0 });
        this.fx.push({ k: 'ring', x: zx, y: zy, r: 36, life: 0.3, max: 0.3, col: '#cfd3dc' });
      } else if (f.t === 'detonate') {      // 결계 격발: 덫·분신을 모두 터뜨림 (둘 다 있으면 피해 +25%)
        const traps = this.pools.filter(z => z.owner === p.idx && z.kind === 'trap'), cl = this.minions.filter(m => m.owner === p.idx && m.kind === 'nin' && m.hp > 0), mul = traps.length && cl.length ? f.combo : 1;
        const blast = (x, y, r, dmg, root) => { this.fx.push({ k: 'ring', x, y, r, life: 0.35, max: 0.35, col: '#e8edf7' }); for (const q of this.foes(p)) if (q.alive && Math.hypot(q.x - x, q.y - y) <= r + R) { if (this.dealDamage(p, q, dmg * mul, null) && root) { q.slowT = Math.max(q.slowT, root); q.slowMul = 0; q.charge = null; q.cnt = null; } } };
        for (const z of traps) { blast(z.x, z.y, f.trapR, f.trapDmg, f.trapRoot); z.t = 0; if (z.fo) z.fo.life = 0; }
        for (const m of cl) { blast(m.x, m.y, f.cloneR, f.cloneDmg, 0); m.hp = 0; }
        this.ev.push({ k: 'text', x: p.x, y: p.y - 36, txt: mul > 1 ? '결계 격발 · 콤보!' : '결계 격발!', col: '#e8edf7' });
      } else if (f.t === 'charge') {
        const cp = chargePath(p, ang, f.dist);      // 벽이 있으면 거기까지만 돌진
        const gw = p.giant > 0 ? 1.6 : 1;      // 거신화: 돌진 폭 넓어짐
        if (f.inv && p.ch.reSlash) { if (p.reS > 0) { p.reUsed = 1; p.reS = 0; } else p.reUsed = 0; }      // 이동 참: 두 번째는 한 번만
        p.charge = { dx: Math.cos(ang), dy: Math.sin(ang), speed: f.speed, left: cp.d / f.speed, dmg: f.dmg + (f.perNin || 0) * n0 + (p.ch.ninjutsu && n0 >= p.ch.ninjutsu.max ? (f.maxBonus || 0) : 0), stun: f.stun || 0, w: (f.w || 52) * gw, endR: (f.endR || 0) * (gw > 1 ? 1.3 : 1), endStun: f.endStun || 0, hit: false, col: f.col, soft: !!f.soft, push: f.push || 0, au: f.au ? 1 : 0, re: !!(f.inv && p.ch.reSlash) };
        if (f.inv) p.inv = Math.max(p.inv, cp.d / f.speed + 0.05);      // 날개짓: 날아가는 동안 무적
        const T = cp.d / f.speed + 0.1;      // 돌진하는 동안 경로(사각)와 도착 원을 모두에게 보여줌
        this.fx.push({ k: 'tele', x: p.x, y: p.y, a: ang, len: cp.d, w: (f.w || 52) * gw, life: T, max: T, col: f.col || '#5b8def' });
        if (f.endR) this.fx.push({ k: 'teleC', x: cp.x, y: cp.y, r: f.endR, life: T, max: T, col: f.col || '#5b8def' });
      }
      else if (f.t === 'salv') {      // 천사 구원: 내 주변 큰 원 — 나·팀원 회복, 적 피해 (스택 10 + 3·2 / 10 + 2·2)
        const stk = Math.min(p.ch.stackMax || 0, p.hits | 0), heal = f.base + f.healPer * stk, dmg = f.base + f.dmgPer * stk;
        this.fx.push({ k: 'ring', x: p.x, y: p.y, r: f.radius, life: 0.55, max: 0.55, col: f.col });
        this.fx.push({ k: 'ring', x: p.x, y: p.y, r: f.radius * 0.6, life: 0.4, max: 0.4, col: '#ffffff' });
        for (const q of this.players) if (q.team === p.team && q.alive && Math.hypot(q.x - p.x, q.y - p.y) <= f.radius + R) {
          const b4 = q.hp; q.hp = Math.min(q.maxHp, q.hp + heal);
          if (q.hp > b4) this.ev.push({ k: 'text', x: q.x, y: q.y - 30, txt: '+' + Math.round(q.hp - b4), col: '#6be08a' });
        }
        for (const e of this.foes(p)) if (e.alive && Math.hypot(e.x - p.x, e.y - p.y) <= f.radius + R) this.dealDamage(p, e, dmg, f);
        this.hitMinions(p.idx, m => Math.hypot(m.x - p.x, m.y - p.y) <= f.radius + m.r, dmg);
        if (p.ch.cleanse) for (const q of this.players) if (q.team === p.team && q.alive && Math.hypot(q.x - p.x, q.y - p.y) <= f.radius + R && (q.stun > 0 || q.slowT > 0 || q.sil > 0 || q.kb)) { q.stun = 0; q.slowT = 0; q.slowMul = 1; q.sil = 0; q.kb = null; this.ev.push({ k: 'text', x: q.x, y: q.y - 46, txt: '해제!', col: '#ffe58a' }); }      // 구원의 힘
        p.hits = p.ch.salvKeep ? Math.floor(stk / 2) : 0;      // 아껴쓰기: 스택 절반 유지
      } else if (f.t === 'hammer') {      // 천사 심판: 금 망치(근접 평타)로 변신, 지속시간이 끝나면 원래대로
        p.hm = f.dur; p.tm = Math.ceil(f.dur * 10); p.atkCd = Math.min(p.atkCd, 0.15);      // tm = 남은 시간(0.1초 단위, 온라인 화면에도 전해짐)
        this.fx.push({ k: 'ring', x: p.x, y: p.y, r: 54, life: 0.4, max: 0.4, col: '#ffd24a' });
      }
      else if (f.t === 'orbs') {      // 추적 구슬: 내 자리에서 n개 소환
        for (let k = 0; k < f.n; k++) {
          const off = (k - (f.n - 1) / 2) * 26, nx = -Math.sin(p.aim), ny = Math.cos(p.aim);
          this.minions.push({ id: ++this.mid, kind: 'orb', owner: p.idx, x: p.x + nx * off, y: p.y + ny * off, vx: 0, vy: 0, hp: f.hp, maxHp: f.hp, r: f.r, speed: f.speed, burst: f.burst, dmg: f.dmg, life: f.life, delay: 0.5, guard: 0, slot: 0, aim: p.aim, fire: 0, fireT: 0, nv: null, nvT: 0 });
        }
        p.orbSk = i; p.skCd[i] = sk.cd + f.life;      // 쿨타임은 구슬이 모두 사라진 뒤부터
        this.fx.push({ k: 'ring', x: p.x, y: p.y, r: 40, life: 0.3, max: 0.3, col: '#c36bff' });
      } else if (f.t === 'pwall') {      // 벽 소환: 쿨타임은 벽이 사라진 뒤부터
        const r = this.wallRect(p, f, ang);
        if (r) { this.pw.push(Object.assign(r, { own: p.idx, t: f.dur, max: f.dur })); this.rebuildWalls(); p.skCd[i] = sk.cd + f.dur; this.fx.push({ k: 'ring', x: r.cx, y: r.cy, r: 48, life: 0.3, max: 0.3, col: '#ffd24a' }); }
      } else if (f.t === 'dpower') {      // 용의 힘: 강림 게이지 +1, 내 용이 있으면 용과 위치 교체
        const A = p.ch.advent, d = this.minions.find(m => m.owner === p.idx && m.kind === 'dragon' && m.hp > 0);
        if (!d) p.hits = Math.min(A.hits, p.hits + (p.ch.dpower || 1));      // 용이 없을 때만 게이지가 참 (용이 있으면 위치 교환만) · 짧은 기다림: 2칸
        this.fx.push({ k: 'ring', x: p.x, y: p.y, r: 54, life: 0.4, max: 0.4, col: '#ffd24a' });
        if (d) {
          const px = p.x, py = p.y, dx = d.x, dy = d.y; this.ev.push({ k: 'swap', p: p.idx });
          this.fx.push({ k: 'ring', x: dx, y: dy, r: 54, life: 0.4, max: 0.4, col: '#ff7a30' });
          p.x = clamp(dx, R, W - R); p.y = clamp(dy, R, H - R); for (const w of WALLS) resolveCircleRect(p, R, w); p.x = clamp(p.x, R, W - R); p.y = clamp(p.y, R, H - R);
          d.x = clamp(px, d.r, W - d.r); d.y = clamp(py, d.r, H - d.r); for (const w of WALLS) resolveCircleRect(d, d.r, w); d.x = clamp(d.x, d.r, W - d.r); d.y = clamp(d.y, d.r, H - d.r);
          d.nv = null; d.nvT = 0; this.fx.push({ k: 'ring', x: p.x, y: p.y, r: 30, life: 0.25, max: 0.25, col: '#ffd24a' });
          if (p.ch.swapRefresh) { d.life = d.maxLife || A.dragon.life; d.hp = d.maxHp; this.ev.push({ k: 'text', x: d.x, y: d.y - 46, txt: '용 시간·체력 초기화', col: '#ffd24a' }); }      // 용 지키기
        }
        this.ev.push({ k: 'text', x: p.x, y: p.y - 40, txt: '용의 힘 +' + (d ? 1 : (p.ch.dpower || 1)), col: '#ffd24a' });
      }
      else if (f.t === 'rewind') {      // 닌자 되감기: 2초 전 위치로, 체력은 더 낮았을 때만 회복
        const h = p.hist && p.hist[0]; if (h) {
          this.fx.push({ k: 'ring', x: p.x, y: p.y, r: 34, life: 0.35, max: 0.35, col: f.col });
          p.x = h.x; p.y = h.y; p.vx = p.vy = 0; p.kb = null; p.charge = null;
          for (const w of WALLS) resolveCircleRect(p, R, w); p.x = clamp(p.x, R, W - R); p.y = clamp(p.y, R, H - R);
          if (h.hp > p.hp) { this.ev.push({ k: 'text', x: p.x, y: p.y - 40, txt: '+' + Math.round(h.hp - p.hp), col: '#6be08a' }); p.hp = Math.min(p.maxHp, h.hp); }
          this.fx.push({ k: 'ring', x: p.x, y: p.y, r: 34, life: 0.35, max: 0.35, col: f.col }); p.hist = [{ x: p.x, y: p.y, hp: p.hp }]; p.histT = 0;
        }
      }
      else if (f.t === 'blink') {
        let dx, dy; const m = Math.hypot(p.inp.mx, p.inp.my);
        if (aimed) { const sgn = f.dir === 'away' ? -1 : 1; dx = Math.cos(ang) * sgn; dy = Math.sin(ang) * sgn; }
        else if (f.dir === 'toward') { dx = Math.cos(p.aim); dy = Math.sin(p.aim); }
        else if (f.dir === 'move' && m > 0.2) { dx = p.inp.mx / m; dy = p.inp.my / m; }
        else { dx = -Math.cos(p.aim); dy = -Math.sin(p.aim); }
        this.fx.push({ k: 'ring', x: p.x, y: p.y, r: 30, life: 0.25, max: 0.25, col: p.ch.color });
        if (f.thru) {      // 마법사 순간이동: 벽을 관통 (도착 지점이 벽 안이면 밖으로 밀어냄)
          const bx = p.x, by = p.y;
          if (p.ch.blinkBoom) { const B = p.ch.blinkBoom; this.later(0.25, () => { this.fx.push({ k: 'ring', x: bx, y: by, r: B.r, life: 0.4, max: 0.4, col: '#e9c8ff' }); this.ev.push({ k: 'text', x: bx, y: by - 40, txt: '잔상 폭발', col: '#e9c8ff' }); for (const e of this.foes(p)) if (e.alive && Math.hypot(e.x - bx, e.y - by) <= B.r + R) this.dealDamage(p, e, B.dmg, { au: 1 }); this.hitMinions(p.idx, m => Math.hypot(m.x - bx, m.y - by) <= B.r + m.r, B.dmg); }); }      // 그건 제 잔상
          if (p.ch.manaOrb) { const fo = { k: 'mana', x: bx, y: by, r: 100, life: 999, max: 999, col: '#c36bff', follow: p.idx }; this.fx.push(fo); this.pools.push({ kind: 'mana', owner: p.idx, x: bx, y: by, r: 100, t: 1e9, max: 1e9, fo }); }      // 마력 폭발: 떠난 자리에 마력 구체
          p.x = clamp(p.x + dx * f.dist, R, W - R); p.y = clamp(p.y + dy * f.dist, R, H - R);
          for (const w of WALLS) resolveCircleRect(p, R, w);
          p.x = clamp(p.x, R, W - R); p.y = clamp(p.y, R, H - R);
        } else stepMove(p, dx * f.dist, dy * f.dist);      // 후퇴 사격 등은 벽 앞에서 멈춤
        this.fx.push({ k: 'ring', x: p.x, y: p.y, r: 30, life: 0.25, max: 0.25, col: p.ch.color });
      }
    }
  }
  // ── 궁극기 ──
  later(t, fn) { this.tq.push({ t, fn }); }
  stepTq(dt) { if (!this.tq.length) return; for (const q of this.tq) q.t -= dt; const due = this.tq.filter(q => q.t <= 0); this.tq = this.tq.filter(q => q.t > 0); for (const q of due) q.fn(); }
  ugCount(p, i, alt) { const u = p.ch.ult && ULT_BY[p.ch.ult]; if (!u || !u.need.n || u.need.sk !== i || (u.need.alt && !alt)) return; if (p.ugN < u.need.n) p.ugN++; }
  ultDragon(p) { return this.minions.some(m => m.owner === p.idx && m.uk && m.hp > 0); }
  ultState(p) {      // [지금 쓸 수 있는지, 게이지 0~1]
    const u = p.ch.ult && ULT_BY[p.ch.ult]; if (!u) return [0, 0]; const N = u.need;
    if (N.passive) return [0, 0];
    if (N.once) return p.ultUsed ? [0, 0] : [1, 1];
    if (N.exec) { const thr = EXEC_HP[this.quad ? 1 : 0], ok = this.foes(p).some(q => q.alive && q.hp <= thr); return [ok ? 1 : 0, ok ? 1 : 0]; }
    if (N.orb) { const ok = this.pools.some(z => z.kind === 'mana' && z.owner === p.idx); return [ok ? 1 : 0, ok ? 1 : 0]; }
    const f = N.n ? Math.min(p.ugN, N.n) / N.n : Math.min(1, p.ugT / N.t);      // 스킬+시간: 칸은 스킬만, 시간은 초로 따로 표시
    let ok = f >= 0.999 && (!N.n || !N.t || p.ugT >= N.t - 1e-6);
    if (ok && N.drag && this.ultDragon(p)) ok = false;
    if (ok && u.id === 'x_hak' && !this.foes(p).some(q => q.alive && Math.hypot(q.x - p.x, q.y - p.y) <= 160 + R)) ok = false;      // 백열참: 사거리 안에 적이 있어야 씀
    return [ok ? 1 : 0, f];
  }
  tryUlt(p, ang, fr) {
    if (p.sil > 0 || !p.ch.ult) return false;
    if (!this.ultState(p)[0]) return false;
    if ((p.ch.ult === 'x_leap' || p.ch.ult === 'x_exec') && isRoot(p)) return false;
    this.useUlt(p, ang, fr); return true;
  }
  ufx(p, id, o) { const f = Object.assign({ k: 'ult', col: id, x: p.x, y: p.y, a: p.aim, life: 0.6, max: 0.6, follow: p.idx }, o); this.fx.unshift(f); return f; }      // 'ult': 연출 시작 신호(화면이 이것을 보고 궁극기 모션을 그림)
  uzone(p, id, o) { const f = Object.assign({ k: 'uz', col: id, x: p.x, y: p.y, life: 1, max: 1, follow: p.idx }, o); this.fx.push(f); return f; }      // 'uz': 상대에게도 보이는 궁극기 범위
  fireSnipe(p, ang) {
    const c = Math.min(1, p.snipe.t / 2), dmg = Math.round(15 + 30 * c), a = typeof ang === 'number' ? ang : p.aim; p.snipe = null;
    this.fireProj(p, { dmg, speed: 2200, r: 9, pierce: true, life: 0.62, col: '#4cff7a', au: 1 }, a);
    this.ufx(p, 'x_snipe2', { a, r: dmg });
  }
  useUlt(p, angArg, fr) {
    const id = p.ch.ult, aimed = typeof angArg === 'number', ang = aimed ? angArg : p.aim, e = this.foe(p), AU = { au: 1 };
    p.ugN = 0; p.ugT = 0;
    if (p.stl > 0) this.endStealth(p);
    this.ev.push({ k: 'ult', p: p.idx, u: id });
    const tgtPt = maxD => {      // 지정 위치: 드래그하면 그 방향·길이, 탭하면 가장 가까운 적 쪽(최대 maxD)
      const a2 = aimed ? ang : Math.atan2(e.y - p.y, e.x - p.x), d = aimed && typeof fr === 'number' ? 40 + (maxD - 40) * clamp(fr, 0, 1) : Math.min(maxD, Math.hypot(e.x - p.x, e.y - p.y));
      return [clamp(p.x + Math.cos(a2) * d, 20, W - 20), clamp(p.y + Math.sin(a2) * d, 20, H - 20), a2];
    };
    const foesIn = (x, y, r) => this.foes(p).filter(q => q.alive && q.dashT <= 0 && Math.hypot(q.x - x, q.y - y) <= r + R);
    const blast = (x, y, r, dmg, o) => { for (const q of foesIn(x, y, r)) this.dealDamage(p, q, dmg, o || AU); this.hitMinions(p.idx, m => Math.hypot(m.x - x, m.y - y) <= r + m.r, dmg); };
    switch (id) {
      case 'x_split': {      // 대지 가르기: 앞으로 3연타 20·30·40, 마지막 1초 기절
        const D = [110, 215, 330], RR = [78, 92, 115], DM = [20, 30, 40], T0 = [0.55, 0.8, 1.1], x0 = p.x, y0 = p.y;
        this.ufx(p, id, { a: ang, life: 1.3, max: 1.3 }); p.uLock = 0.5;
        D.forEach((d, k) => { const x = x0 + Math.cos(ang) * d, y = y0 + Math.sin(ang) * d; this.later(T0[k], () => { if (!p.alive) return; blast(x, y, RR[k], DM[k], k === 2 ? { au: 1, stun: 1 } : AU); if (k === 2) for (const q of foesIn(x, y, RR[k])) this.ev.push({ k: 'text', x: q.x, y: q.y - 30, txt: '기절!', col: '#ffd24a' }); }); });
        break;
      }
      case 'x_leap': {      // 도약: 벽을 넘어 260, 착지 20 피해 + 1.5초 50% 둔화
        const o = { x: clamp(p.x + Math.cos(ang) * 260, R, W - R), y: clamp(p.y + Math.sin(ang) * 260, R, H - R) }; for (const w of WALLS) resolveCircleRect(o, R, w); o.x = clamp(o.x, R, W - R); o.y = clamp(o.y, R, H - R);
        p.leap = { x0: p.x, y0: p.y, ex: o.x, ey: o.y, t: 0, T: 0.55 }; p.charge = null; p.inv = Math.max(p.inv, 0.6);
        this.ufx(p, id, { a: Math.atan2(o.y - p.y, o.x - p.x), len: Math.hypot(o.x - p.x, o.y - p.y), r: 95, life: 0.7, max: 0.7 });
        break;
      }
      case 'x_quake': { const x = p.x, y = p.y; this.ufx(p, id, { r: 200, life: 0.8, max: 0.8 }); p.uLock = 0.6; this.later(0.6, () => { if (!p.alive) return; for (const q of foesIn(x, y, 200)) { this.dealDamage(p, q, 25, { au: 1, stun: 1 }); this.ev.push({ k: 'text', x: q.x, y: q.y - 30, txt: '기절!', col: '#ffd24a' }); } this.hitMinions(p.idx, m => Math.hypot(m.x - x, m.y - y) <= 200 + m.r, 25); }); break; }
      case 'x_giant': {      // 거신화: 5초간 체력 +60, 바로 대지 강타 15
        p.giant = 5; p.maxHp += 60; p.hp += 60; this.ufx(p, id, { life: 5, max: 5 }); this.ev.push({ k: 'text', x: p.x, y: p.y - 50, txt: '체력 +60', col: '#6be08a' });
        this.later(0.5, () => { if (!p.alive) return; this.fx.push({ k: 'ring', x: p.x, y: p.y, r: 90, life: 0.4, max: 0.4, col: '#9bbcff' }); blast(p.x, p.y, 90, 15, { au: 1, slowT: 2, slowMul: 0.5 }); });
        break;
      }
      case 'x_rain': { const [x, y] = tgtPt(300); this.ufx(p, id, { x, y, r: 120 }); this.uzone(p, id, { x, y, r: 120, life: 2.6, max: 2.6 }); this.pools.push({ kind: 'rain', owner: p.idx, x, y, r: 120, t: 2.5, max: 2.5, tk: 0 }); break; }
      case 'x_snipe': p.snipe = { t: 2 * clamp(typeof fr === 'number' ? fr : 0, 0, 1) }; this.fireSnipe(p, ang); break;      // 누르고 있던 시간(화면이 fr로 보냄)으로 피해 결정
      case 'x_meteor': {      // 대운석: 1.2초 뒤 반경 150에 40, 원 밖으로 밀쳐냄
        const [x, y] = tgtPt(300); this.ufx(p, id, { x, y, r: 150, life: 1.3, max: 1.3 }); this.uzone(p, id, { x, y, r: 150, life: 1.2, max: 1.2 });
        this.later(1.2, () => {
          for (const q of foesIn(x, y, 150)) { if (!this.dealDamage(p, q, 40, AU) || !q.alive) continue; const dx = q.x - x, dy = q.y - y, d = Math.hypot(dx, dy) || 1, need = 150 + R + 6 - d; if (need > 0) { q.kb = { dx: dx / d, dy: dy / d, left: 0.3, tot: 0.3, ease: true, speed: need / 0.3, wall: 0, stun: 0, src: p, hitW: false }; q.charge = null; q.cnt = null; q.guard = null; } }
          this.hitMinions(p.idx, m => Math.hypot(m.x - x, m.y - y) <= 150 + m.r, 40);
        });
        break;
      }
      case 'x_bliz': this.ufx(p, id, { a: ang, len: 560, arc: Math.PI / 6, life: 0.8, max: 0.8 }); this.pools.push({ kind: 'bliz', owner: p.idx, x: p.x, y: p.y, a: ang, arc: Math.PI / 6, L: 560, rr: R, r: 0, t: 0.8, max: 0.8, hs: new Set() }); break;
      case 'x_mana': {      // 마력 폭발: 모든 마력 구체가 차례로 터짐 (반경 100 · 각 20)
        const orbs = this.pools.filter(z => z.kind === 'mana' && z.owner === p.idx); this.ufx(p, id, { life: 0.4 + orbs.length * 0.12, max: 0.4 + orbs.length * 0.12 });
        orbs.forEach((z, i) => { z.t = 0; this.later(i * 0.12, () => { if (z.fo) z.fo.life = 0; this.fx.push({ k: 'ring', x: z.x, y: z.y, r: 100, life: 0.45, max: 0.45, col: '#c36bff' }); this.ufx(p, 'x_mana2', { x: z.x, y: z.y, r: 100, life: 0.3, max: 0.3 }); blast(z.x, z.y, 100, 20); }); });
        break;
      }
      case 'x_exec': {      // 처형: 체력이 낮은 적 뒤로 순간이동 + 35
        const thr = EXEC_HP[this.quad ? 1 : 0], L = this.foes(p).filter(q => q.alive && q.hp <= thr).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y)), tg = L[0]; if (!tg) break;
        p.exec = { tg, t: 0, x0: p.x, y0: p.y }; p.inv = Math.max(p.inv, 1.15); p.charge = null; this.ufx(p, id, { x: tg.x, y: tg.y, a: Math.atan2(tg.y - p.y, tg.x - p.x), r: tg.idx, life: 1.1, max: 1.1 });
        break;
      }
      case 'x_ancient': case 'x_ice': case 'x_fire': {      // 용 궁극기
        const U = UDRAG[id], a2 = aimed ? ang : Math.atan2(e.y - p.y, e.x - p.x), o = { x: clamp(p.x + Math.cos(a2) * 140, U.r, W - U.r), y: clamp(p.y + Math.sin(a2) * 140, U.r, H - U.r) };
        for (const w of WALLS) resolveCircleRect(o, U.r, w); o.x = clamp(o.x, U.r, W - U.r); o.y = clamp(o.y, U.r, H - U.r);
        this.minions.push({ id: ++this.mid, kind: 'dragon', uk: id, owner: p.idx, x: o.x, y: o.y, vx: 0, vy: 0, hp: U.hp, maxHp: U.hp, life: U.life, maxLife: U.life, r: U.r, speed: CHARS.summoner.advent.dragon.speed * U.spd, range: U.range, guard: 0, slot: 0, aim: a2, fire: 0, fireT: 0.15, ballT: 0, nv: null, nvT: 0 });
        this.ufx(p, id, { x: o.x, y: o.y, a: a2, r: U.r, life: 0.6, max: 0.6 });
        break;
      }
      case 'x_tsunami': {      // 해일: 파도벽 2번
        const dir = Math.cos(ang) >= 0 ? 1 : -1; this.ufx(p, id, { a: dir > 0 ? 0 : Math.PI, life: 5, max: 5 });
        const wave = () => { const x0 = dir > 0 ? -60 : W + 60, x1 = dir > 0 ? W + 60 : -60, T = 2 * (W + 120) / (W * 0.62 + 60);      // 맵 끝까지 (예전과 같은 속도)
          this.uzone(p, 'x_tsu', { x: x0, y: H / 2, a: dir > 0 ? 0 : Math.PI, len: Math.abs(x1 - x0), w: T, life: T + 0.8, max: T + 0.8 }); this.pools.push({ kind: 'tsu', owner: p.idx, x: x0, y: H / 2, dir, x0, x1, T, el: 0, hs: {}, t: T, max: T }); };
        this.later(0.05, wave); this.later(1.55, wave);
        break;
      }
      case 'x_whirl': { const [x, y] = tgtPt(200); this.ufx(p, id, { x, y, r: 200 }); this.uzone(p, id, { x, y, r: 200, life: 4, max: 4 }); this.pools.push({ kind: 'whirl', owner: p.idx, x, y, r: 200, t: 4, max: 4, tk: 0 }); break; }
      case 'x_light': p.ultUsed = 1; p.light = 10; p.lightT = 0; this.ufx(p, id, { r: 120, life: 1, max: 1 }); this.uzone(p, id, { r: 120, life: 10, max: 10 }); break;
      case 'x_clone': {      // 분신술: 분신 3개 5초, 내 평타를 따라 던짐
        p.clones = []; p.clonesT = 5; this.ufx(p, id, { life: 0.5, max: 0.5 });
        for (let i = 0; i < 3; i++) { const aa = ang + Math.PI + (i - 1) * 2.1, o = { x: clamp(p.x + Math.cos(aa) * 70, R, W - R), y: clamp(p.y + Math.sin(aa) * 70, R, H - R) }; for (const w of WALLS) resolveCircleRect(o, R, w); o.x = clamp(o.x, R, W - R); o.y = clamp(o.y, R, H - R); o.ox = o.x - p.x; o.oy = o.y - p.y; o.fo = this.uzone(p, 'x_clone', { x: o.x, y: o.y, r: R, life: 5, max: 5 }); p.clones.push(o); }      // ox·oy: 닌자 기준 자리(닌자와 함께 움직임)
        break;
      }
      case 'x_hak': {      // 백열참: 무적으로 반경 160 안의 적을 10번 베기(각 5)
        p.hak = { x0: p.x, y0: p.y, n: 0, N: 10, seg: null, fo: this.uzone(p, id, { r: 160, life: 30, max: 30 }) }; p.charge = null; this.ufx(p, id, { r: 160, life: 0.5, max: 0.5 });
        break;
      }
    }
  }
  revive(p) {      // 부활: 체력 50% · 구원 5스택 (게임당 1번)
    p.revUsed = 1; p.hp = Math.round(p.maxHp * 0.5); p.hits = Math.min(p.ch.stackMax || 5, 5); p.inv = Math.max(p.inv, 1); p.stun = 0; p.slowT = 0; p.kb = null; p.charge = null;
    this.ufx(p, 'x_revive', { life: 1.5, max: 1.5 }); this.ev.push({ k: 'text', x: p.x, y: p.y - 46, txt: '부활!', col: '#ffd24a' });
  }
  dragonEnd(m) {      // 궁극기 용이 사라질 때: 빙룡 → 상대 모두 30% 둔화 1.5초, 화룡 → 반경 120에 10
    const own = this.players[m.owner];
    if (m.uk === 'x_ice') { for (const q of this.foes(own)) if (q.alive && !(q.slowT > 1.5 && q.slowMul < 0.7)) { q.slowT = Math.max(q.slowT, 1.5); q.slowMul = 0.7; } this.ufx(own, 'x_ice2', { x: m.x, y: m.y, life: 0.9, max: 0.9 }); this.ev.push({ k: 'text', x: m.x, y: m.y - 50, txt: '빙룡 소멸 · 30% 둔화', col: '#8fd8ff' }); }
    else if (m.uk === 'x_fire') { this.ufx(own, 'x_fire2', { x: m.x, y: m.y, r: 120, life: 0.6, max: 0.6 }); for (const q of this.foes(own)) if (q.alive && Math.hypot(q.x - m.x, q.y - m.y) <= 120 + R) this.dealDamage({ x: m.x, y: m.y, idx: own.idx }, q, 10, { au: 1 }); }
  }
  stepUltZone(z, o, dt) {      // 궁극기·증강 범위 (pools)
    const foes = this.foes(o).filter(q => q.alive);
    if (z.kind === 'ember') { z.tk += dt; if (z.tk >= 1) { z.tk -= 1; for (const q of foes) if (Math.hypot(q.x - z.x, q.y - z.y) <= z.r + R) this.dealDamage(o, q, z.f.dps, { au: 1 }); } }
    else if (z.kind === 'rain') { if (z.max - z.t >= 0.5) { z.tk += dt; while (z.tk >= 0.25) { z.tk -= 0.25; for (const q of foes) if (Math.hypot(q.x - z.x, q.y - z.y) <= z.r + R) this.dealDamage(o, q, 5, { au: 1 }); } } }
    else if (z.kind === 'whirl') {
      z.tk += dt; const tick = z.tk >= 0.5; if (tick) z.tk -= 0.5;
      for (const q of foes) { const dx = z.x - q.x, dy = z.y - q.y, d = Math.hypot(dx, dy); if (d > z.r + R) continue; if (d > 24 && q.dashT <= 0 && !q.charge) stepMove(q, dx / d * 70 * dt, dy / d * 70 * dt); if (tick) this.dealDamage(o, q, 3, { au: 1 }); }
    }
    else if (z.kind === 'bliz') {
      z.rr = Math.min(z.L, z.rr + 880 * dt);
      for (const q of foes) { if (z.hs.has(q.idx)) continue; const d = Math.hypot(q.x - z.x, q.y - z.y); if (d > z.rr + R || d > z.L + R || Math.abs(normAng(Math.atan2(q.y - z.y, q.x - z.x) - z.a)) > z.arc / 2 + Math.atan2(R, Math.max(d, 1)) * 0.6) continue;
        z.hs.add(q.idx); if (this.dealDamage(o, q, 20, { au: 1, slowT: 1.5, slowMul: 0 })) { q.charge = null; this.ev.push({ k: 'text', x: q.x, y: q.y - 30, txt: '얼음!', col: '#8fd8ff' }); this.later(1.5, () => { if (q.alive && !(q.slowT > 0.5)) { q.slowT = 0.5; q.slowMul = 0.6; } }); } }
      this.hitMinions(o.idx, m => !z.hs.has('m' + m.id) && Math.hypot(m.x - z.x, m.y - z.y) <= z.rr + m.r && Math.abs(normAng(Math.atan2(m.y - z.y, m.x - z.x) - z.a)) <= z.arc / 2 && (z.hs.add('m' + m.id), true), 20);
    }
    else if (z.kind === 'tsu') {
      z.el += dt; const u = Math.min(1, z.el / z.T), f = u * (0.6 + 0.4 * u), fx = z.x0 + (z.x1 - z.x0) * f, dir = z.dir; z.t = z.T - z.el;
      for (const q of foes) {
        if (z.hs[q.idx] == null) { if ((fx - q.x) * dir >= -R) { z.hs[q.idx] = q.x; if (this.dealDamage(o, q, 10, { au: 1 })) { q.slowT = Math.max(q.slowT, 1); q.slowMul = 0.3; this.ev.push({ k: 'text', x: q.x, y: q.y - 30, txt: '70% 둔화', col: '#9bbcff' }); } } }
        else if (u < 1 && q.dashT <= 0) { const nx = fx + dir * (R + 4); if ((nx - q.x) * dir > 0 && (nx - z.hs[q.idx]) * dir < 60) stepMove(q, nx - q.x, 0); }      // 살짝 밀침(최대 60)
      }
    }
  }
  stepUlt(p, dt) {      // 매 프레임: 증강·궁극기 상태. 돌려주는 값이 true면 이번 프레임은 조작·이동 불가(궁극기 동작 중)
    if (p.reS > 0) p.reS -= dt;
    if (p.ghost > 0) { p.ghost -= dt; if (p.ghost <= 0) { p.ghost = 0; for (const w of WALLS) resolveCircleRect(p, R, w); p.x = clamp(p.x, R, W - R); p.y = clamp(p.y, R, H - R); } }      // 바람: 끝날 때 벽 안이면 밖으로
    if (p.ch.regen && p.alive && p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + p.ch.regen * dt);
    if (p.cBonus > 0 && !p.alive) p.cBonus = 0;
    const u = p.ch.ult && ULT_BY[p.ch.ult];
    if (!u) return false;
    const N = u.need;
    if (N.t && p.alive && p.ugN >= (N.n || 0) && !(N.drag && this.ultDragon(p))) p.ugT = Math.min(N.t, p.ugT + dt);
    const st = this.ultState(p); p.ugR = st[0]; p.ugF = Math.round(st[1] * 100) / 100; p.ugS = N.n && N.t && p.ugN >= N.n && p.ugT < N.t ? Math.ceil(N.t - p.ugT) : 0;      // ugS: 남은 초
    if (p.uLock > 0) p.uLock -= dt;
    if (p.giant > 0) { p.giant -= dt; if (p.giant <= 0) { p.giant = 0; p.maxHp -= 60; p.hp = Math.min(p.hp, p.maxHp); } }
    if (p.light > 0) { p.light -= dt; if (p.alive) { p.lightT += dt; if (p.lightT >= 1) { p.lightT -= 1; for (const q of this.players) if (q.team === p.team && q.alive && Math.hypot(q.x - p.x, q.y - p.y) <= 120 + R && q.hp < q.maxHp) { const b4 = q.hp; q.hp = Math.min(q.maxHp, q.hp + 5); this.ev.push({ k: 'text', x: q.x, y: q.y - 30, txt: '+' + Math.round(q.hp - b4), col: '#6be08a' }); } } } }
    if (p.clones) { p.clonesT -= dt; if (p.clonesT <= 0 || !p.alive) { for (const c of p.clones) if (c.fo) c.fo.life = Math.min(c.fo.life, 0.01); p.clones = null; }
      else for (const c of p.clones) { c.x = clamp(p.x + c.ox, R, W - R); c.y = clamp(p.y + c.oy, R, H - R); for (const w of WALLS) resolveCircleRect(c, R, w); c.x = clamp(c.x, R, W - R); c.y = clamp(c.y, R, H - R); if (c.fo) { c.fo.x = c.x; c.fo.y = c.y; } } }      // 분신은 닌자와 같은 모양으로 따라 움직임
    if (p.leap) {
      const L = p.leap; L.t += dt; const f = Math.min(1, L.t / L.T), e = 1 - Math.pow(1 - f, 3); p.x = L.x0 + (L.ex - L.x0) * e; p.y = L.y0 + (L.ey - L.y0) * e; p.vx = p.vy = 0;
      if (f >= 1) { p.leap = null; if (p.alive) { this.fx.push({ k: 'ring', x: p.x, y: p.y, r: 95, life: 0.45, max: 0.45, col: '#ffd0a0' }); for (const q of this.foes(p)) if (q.alive && q.dashT <= 0 && Math.hypot(q.x - p.x, q.y - p.y) <= 95 + R) this.dealDamage(p, q, 20, { au: 1, slowT: 1.5, slowMul: 0.5 }); this.hitMinions(p.idx, m => Math.hypot(m.x - p.x, m.y - p.y) <= 95 + m.r, 20); } }
      return true;
    }
    if (p.exec) {
      const X = p.exec; X.t += dt; p.vx = p.vy = 0;
      if (!X.tp && X.t >= 0.52) { X.tp = 1; const tg = X.tg; if (tg.alive) { const dx = tg.x - X.x0, dy = tg.y - X.y0, l = Math.hypot(dx, dy) || 1; p.x = clamp(tg.x + dx / l * (2 * R + 12), R, W - R); p.y = clamp(tg.y + dy / l * (2 * R + 12), R, H - R); for (const w of WALLS) resolveCircleRect(p, R, w); p.x = clamp(p.x, R, W - R); p.y = clamp(p.y, R, H - R); } }
      if (!X.hit && X.t >= 1.02) { X.hit = 1; if (X.tg.alive && p.alive) { this.dealDamage(p, X.tg, 35, { au: 1 }); if (!(X.tg.hp > 0)) this.ev.push({ k: 'text', x: X.tg.x, y: X.tg.y - 40, txt: '처형!', col: '#ff5a5a' }); } }
      if (X.t >= 1.1) { p.exec = null; p.inv = Math.max(p.inv, 0.1); }
      return true;
    }
    if (p.hak) {
      const K = p.hak; p.inv = Math.max(p.inv, 0.1); p.vx = p.vy = 0;
      if (!K.seg) {
        const fs = this.foes(p).filter(q => q.alive && Math.hypot(q.x - K.x0, q.y - K.y0) <= 160 + R);
        if (K.n >= K.N || !fs.length || !p.alive) { const L = Math.hypot(K.x0 - p.x, K.y0 - p.y); K.seg = { ret: 1, fx: p.x, fy: p.y, tx: K.x0, ty: K.y0, t: 0, dur: Math.max(0.12, L / 1300) }; if (K.fo) K.fo.life = Math.min(K.fo.life, 0.6); }
        else { const tg = fs[K.n % fs.length], a = Math.atan2(tg.y - p.y, tg.x - p.x), L = Math.max(260, Math.hypot(tg.x - p.x, tg.y - p.y) + 60), tx = clamp(p.x + Math.cos(a) * L, R, W - R), ty = clamp(p.y + Math.sin(a) * L, R, H - R), dur = Math.max(0.08, Math.hypot(tx - p.x, ty - p.y) / 1300);
          K.seg = { fx: p.x, fy: p.y, tx, ty, t: 0, dur, tg, hit: false }; this.fx.push({ k: 'hakL', x: p.x, y: p.y, a, len: Math.hypot(tx - p.x, ty - p.y), w: 2, life: 0.9, max: 0.9, col: '#ffffff', follow: p.idx }); }
      }
      const S = K.seg; S.t += dt; const f = Math.min(1, S.t / S.dur); p.x = S.fx + (S.tx - S.fx) * f; p.y = S.fy + (S.ty - S.fy) * f;
      if (!S.ret && !S.hit && S.tg.alive && (Math.hypot(S.tg.x - p.x, S.tg.y - p.y) <= 2 * R + 6 || (f >= 1 && Math.hypot(S.tg.x - K.x0, S.tg.y - K.y0) <= 160 + R))) { S.hit = true; this.dealDamage(p, S.tg, 5, { au: 1 }); }
      if (f >= 1) { if (S.ret) { p.hak = null; p.inv = Math.max(p.inv, 0.1); } else { K.n++; K.seg = null; } }
      return true;
    }
    return p.uLock > 0;
  }
  aiUlt(p, e, dist, los) {      // 컴퓨터의 궁극기 사용
    if (!p.ugR) return;
    const id = p.ch.ult; let use = false;
    if (id === 'x_split') use = dist < 300; else if (id === 'x_leap') use = dist < 300 && dist > 80; else if (id === 'x_quake') use = dist < 190;
    else if (id === 'x_giant') use = dist < 220; else if (id === 'x_rain' || id === 'x_meteor') use = dist < 330; else if (id === 'x_snipe') use = dist < 700 && los;
    else if (id === 'x_bliz') use = dist < 480 && los; else if (id === 'x_mana') use = this.pools.some(z => z.kind === 'mana' && z.owner === p.idx && Math.hypot(e.x - z.x, e.y - z.y) < 100 + R);
    else if (id === 'x_whirl') use = dist < 230; else if (id === 'x_tsunami') use = dist < 520; else if (id === 'x_light') use = p.hp < p.maxHp * 0.6;
    else if (id === 'x_clone') use = dist < 320; else use = true;      // 처형·용·백열참: 쓸 수 있으면 바로
    if (use) { p.want.sk[3] = 1; p.want.angs[3] = Math.atan2(e.y - p.y, e.x - p.x); if (id === 'x_snipe') p.want.dists[3] = 0.5 + Math.random() * 0.5; }
  }
  // ── 소환사: 벽·소환물 ──
  wallRect(p, f, ang, force) {      // 벽이 설 자리(자유 각도). 다른 벽(맵 벽·소환 벽) 위에도 설치 가능, 맵 밖으로 나가면 안쪽으로 밀어 넣음
    let cx = p.x + Math.cos(ang) * f.dist, cy = p.y + Math.sin(ang) * f.dist, r = makeWall(cx, cy, ang, f.w, f.h);
    for (let k = 0; k < 3; k++) {
      const cs = wallCorners(r), mnx = Math.min(...cs.map(q => q[0])), mxx = Math.max(...cs.map(q => q[0])), mny = Math.min(...cs.map(q => q[1])), mxy = Math.max(...cs.map(q => q[1]));
      const sx = mnx < 0 ? -mnx : mxx > W ? W - mxx : 0, sy = mny < 0 ? -mny : mxy > H ? H - mxy : 0;
      if (!sx && !sy) break; cx += sx; cy += sy; r = makeWall(cx, cy, ang, f.w, f.h);
    }
    const bad = wallCorners(r).some(q => q[0] < -0.5 || q[1] < -0.5 || q[0] > W + 0.5 || q[1] > H + 0.5);
    if (bad) { if (!force) return null; r.bad = true; }
    return r;
  }
  skFree(p, i) {      // 쿨타임 중에도 누를 수 있는 경우: 이동 참(한 번 더) · 자유로운 심판(다시 눌러 해제)
    if (i !== 2) return false;
    if (p.ch.reSlash && p.reS > 0 && !p.charge) return true;
    if (p.ch.freeHammer && p.hm > 0 && p.hm <= p.ch.hammer.dur - 1) return true;
    return false;
  }
  canUse(p, i, ang) {      // 쓸 수 없는 상황이면 쿨타임도 돌지 않음
    if (p.sil > 0) return false;      // 법률 구역 안: 스킬 봉인
    for (const f of skOf(p, i).fx) {
      if (f.t === 'rewind' && !(p.hist && p.hist.length)) return false;
      if (f.t === 'detonate' && !this.pools.some(z => z.owner === p.idx && z.kind === 'trap') && !this.minions.some(m => m.owner === p.idx && m.kind === 'nin' && m.hp > 0)) return false;      // 터뜨릴 설치물이 없으면 못 씀
      if (f.t === 'dpower' && p.hits >= p.ch.advent.hits && !this.minions.some(m => m.owner === p.idx && m.kind === 'dragon' && m.hp > 0)) return false;
      if (f.t === 'pwall' && !this.wallRect(p, f, typeof ang === 'number' ? ang : p.aim)) return false;
    }
    return true;
  }
  hurtMinion(m, dmg) {
    const a = dmg; m.hp -= a;      // 소환물은 서든데스 2배 피해를 받지 않음
    this.ev.push({ k: 'text', x: m.x, y: m.y - m.r - 6, txt: '-' + Math.round(a), col: '#e8edf7' });
  }
  hitMinions(srcIdx, pred, dmg) { const tm = this.players[srcIdx].team; for (const m of this.minions) if (this.players[m.owner].team !== tm && m.hp > 0 && pred(m)) this.hurtMinion(m, dmg); }
  orbBurst(m) {      // 구슬 폭발: 닿거나 죽을 때
    const own = this.players[m.owner];
    this.fx.push({ k: 'ring', x: m.x, y: m.y, r: m.burst, life: 0.6, max: 0.6, col: '#ffd24a' });
    for (const e of this.foes(own)) if (e.alive && Math.hypot(e.x - m.x, e.y - m.y) <= m.burst + R) this.dealDamage({ x: m.x, y: m.y, idx: own.idx }, e, m.dmg, null);
    m.hp = -1; m.done = true;
  }
  moveCirc(o, dx, dy) {      // 반지름 o.r짜리 소환물 이동(벽에 막힘)
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 6)), sx = dx / n, sy = dy / n;
    for (let i = 0; i < n; i++) { o.x = clamp(o.x + sx, o.r, W - o.r); o.y = clamp(o.y + sy, o.r, H - o.r); for (const w of WALLS) resolveCircleRect(o, o.r, w); o.x = clamp(o.x, o.r, W - o.r); o.y = clamp(o.y, o.r, H - o.r); }
  }
  advent(p) {      // 강림: 내 앞에 용 소환 + 넓은 범위 10 피해와 둔화. 소환 위치는 순간이동 조준과 같음
    const A = p.ch.advent, e = this.foe(p), m = Math.hypot(p.inp.mx, p.inp.my);
    let dx = 0, dy = 0, dist = 0;      // 터치만 하면 내 자리에 바로 소환, 드래그로 방향을 정하면 그 방향 앞에 소환
    if (typeof p.atkAng === 'number') { dx = Math.cos(p.atkAng); dy = Math.sin(p.atkAng); dist = A.dist; }
    p.atkAng = null;
    const D = A.dragon, o = { x: clamp(p.x + dx * dist, D.r, W - D.r), y: clamp(p.y + dy * dist, D.r, H - D.r), r: D.r };
    for (const w of WALLS) resolveCircleRect(o, D.r, w);
    o.x = clamp(o.x, D.r, W - D.r); o.y = clamp(o.y, D.r, H - D.r);
    this.minions.push({ id: ++this.mid, kind: 'dragon', owner: p.idx, x: o.x, y: o.y, vx: 0, vy: 0, hp: D.hp, maxHp: D.hp, life: D.life, maxLife: D.life, r: D.r, speed: D.speed, guard: 0, slot: 0, aim: Math.atan2(e.y - o.y, e.x - o.x), fire: 0, fireT: 0.15, nv: null, nvT: 0 });
    this.fx.push({ k: 'ring', x: o.x, y: o.y, r: A.burst.r, life: 0.5, max: 0.5, col: '#ff7a30' });
    for (const q of this.foes(p)) if (q.alive && Math.hypot(q.x - o.x, q.y - o.y) <= A.burst.r + R) this.dealDamage(p, q, A.burst.dmg, { slowT: A.burst.slowT, slowMul: A.burst.slowMul });
    p.hits = 0; p.adv = false; p.atkBuf = 0;
    this.ev.push({ k: 'text', x: p.x, y: p.y - 40, txt: '강림!', col: '#ffd24a' });
  }
  stepMinions(dt) {
    const keep = [];
    for (const m of this.minions) {
      if (m.hp <= 0 && m.kind === 'orb' && !m.done) this.orbBurst(m);
      if (m.hp <= 0 && m.uk) this.dragonEnd(m);
      if (m.hp <= 0) { if (m.kind === 'dragon') this.fx.push({ k: 'ring', x: m.x, y: m.y, r: 40, life: 0.3, max: 0.3, col: '#ff7a30' }); else if (m.kind === 'nin') this.fx.push({ k: 'ring', x: m.x, y: m.y, r: 30, life: 0.3, max: 0.3, col: '#9aa4b8' }); continue; }
      if (m.kind === 'nin') {      // 닌자 분신 포대: 가만히 서서 사거리 안의 가장 가까운 적에게 자동 사격
        const own = this.players[m.owner];
        if ((m.life -= dt) <= 0 || !own.alive) { this.fx.push({ k: 'ring', x: m.x, y: m.y, r: 30, life: 0.3, max: 0.3, col: '#9aa4b8' }); continue; }
        let tg = null, td = m.f.range + R; for (const f of this.foes(own)) if (f.alive && f.stl <= 0) { const d = Math.hypot(f.x - m.x, f.y - m.y); if (d < td && this.clear(m.x, m.y, f.x, f.y)) { td = d; tg = f; } }
        m.fire = tg ? 1 : 0; m.fireT -= dt;
        if (tg) { m.aim = Math.atan2(tg.y - m.y, tg.x - m.x); if (m.fireT <= 0) { m.fireT = m.f.every; this.fireProj({ x: m.x, y: m.y, idx: m.owner }, { dmg: m.f.dmg, speed: m.f.speed, r: m.f.r, life: 0.7, col: m.f.col }, m.aim); } }
        keep.push(m); continue;
      }
      if (m.kind === 'dragon' && (m.life -= dt) <= 0) { if (m.uk) this.dragonEnd(m); this.fx.push({ k: 'ring', x: m.x, y: m.y, r: 40, life: 0.3, max: 0.3, col: '#ff7a30' }); continue; }      // 용은 소환 10초 뒤 사라짐
      const own = this.players[m.owner], e = this.nearFoe(own.team, m.x, m.y);
      if (!own.alive || !e.alive) { keep.push(m); m.vx = m.vy = 0; continue; }
      let tx, ty, sp = m.speed;
      if (m.guard > 0) { m.guard -= dt; tx = own.x + Math.cos(m.slot) * 46; ty = own.y + Math.sin(m.slot) * 46; sp = Math.max(sp, 260); }
      else { const hid = e.stl > 0; tx = hid ? e.seenX : e.x; ty = hid ? e.seenY : e.y; }
      const dd = Math.hypot(tx - m.x, ty - m.y);
      let mv = 0;
      if (m.delay > 0) m.delay -= dt;      // 구슬은 소환하고 0.5초 뒤부터 움직임(그동안 나는 움직일 수 있음)
      if (m.kind === 'dragon' && m.guard <= 0) mv = dd > 60 ? 1 : 0; else mv = dd > 6 ? 1 : 0;
      if (m.delay > 0) mv = 0;
      if (mv) {
        m.nvT -= dt; if (!m.nv || m.nvT <= 0) { m.nv = this.navDir(m, tx, ty); m.nvT = 0.08; }
        const px = m.x, py = m.y; this.moveCirc(m, m.nv[0] * sp * dt, m.nv[1] * sp * dt); m.vx = (m.x - px) / dt; m.vy = (m.y - py) / dt;
      } else m.vx = m.vy = 0;
      m.aim = Math.atan2(e.y - m.y, e.x - m.x);
      if (m.kind === 'orb') {
        m.life -= dt;
        if (m.life <= 0 || this.foes(own).some(f => f.alive && Math.hypot(f.x - m.x, f.y - m.y) <= m.r + R)) { this.orbBurst(m); continue; }
      } else {
        const D = CHARS.summoner.advent.dragon, de = Math.hypot(e.x - m.x, e.y - m.y), rng = m.range || D.range, U = m.uk ? UDRAG[m.uk] : null;
        m.fireT -= dt;
        m.fire = 1;      // 용은 항상 상대 쪽으로 불을 뿜음(피해는 범위 안일 때만)
        if (m.fireT <= 0) {
          m.fireT = D.every;
          for (const f of this.foes(own)) if (f.alive && Math.hypot(f.x - m.x, f.y - m.y) <= rng + R && Math.abs(normAng(Math.atan2(f.y - m.y, f.x - m.x) - m.aim)) <= D.arc / 2 + 0.2) this.dealDamage({ x: m.x, y: m.y, idx: own.idx }, f, D.dmg, U && U.slow ? { slowT: 1, slowMul: U.slow } : null);      // 빙룡: 맞으면 40% 둔화
          this.hitMinions(own.idx, q => q.kind === 'orb' && Math.hypot(q.x - m.x, q.y - m.y) <= rng + q.r && Math.abs(normAng(Math.atan2(q.y - m.y, q.x - m.x) - m.aim)) <= D.arc / 2, D.dmg);
        }
        if (U && U.ball) { m.ballT += dt; if (m.ballT >= U.ball && e.alive && de < 520) { m.ballT = 0; this.fireProj({ x: m.x, y: m.y, idx: own.idx, aim: m.aim }, { dmg: 20, aoeDmg: 10, aoe: 70, speed: 520, r: 12, life: 1.0, col: '#ff7a30', au: 1 }, m.aim); } }      // 화룡: 2초마다 화염구
      }
      keep.push(m);
    }
    this.minions = keep;
  }
  stepPWalls(dt) {
    let ch = false;
    for (const w of this.pw) { w.t -= dt; if (w.t <= 0) ch = true; }
    if (ch) { this.pw = this.pw.filter(w => w.t > 0); this.rebuildWalls(); }
  }
  nearPost(p) {      // 닌자 인술 진지: 내 덫·분신 반경 안인가
    const r = p.ch.post.r;
    return this.pools.some(z => z.owner === p.idx && z.kind === 'trap' && Math.hypot(z.x - p.x, z.y - p.y) <= r) || this.minions.some(m => m.owner === p.idx && m.kind === 'nin' && m.hp > 0 && Math.hypot(m.x - p.x, m.y - p.y) <= r);
  }
  basicAttack(p) {
    if (p.adv) { this.advent(p); p.atkCd = p.ch.atk.cd; return; }
    const sh = p.ch.shadowAtk && (p.shadowB || p.stl > 0) ? p.ch.shadowAtk : 0; p.shadowB = 0;      // 그림자 일격
    const a = atkOf(p), dmg = (a.dmg + sh + (p.emp && p.ch.empAtk ? p.ch.empAtk : 0)) * (p.ch.post && this.nearPost(p) ? p.ch.post.atk : 1);
    if (p.stl > 0) this.endStealth(p);      // 공격하면 은신이 풀림
    const emp = p.emp && p.ch.empAtk; p.emp = false;
    if (emp && a.lunge) {      // 강화 평타: 상대 쪽으로 짧게 파고들며 벤다 (몸이 겹치지 않는 거리까지만)
      const e = this.foe(p), dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1, mv = Math.min(a.lunge, d - (2 * R + 2));
      if (mv > 0) { stepMove(p, dx / d * mv, dy / d * mv); this.fx.push({ k: 'ring', x: p.x, y: p.y, r: 26, life: 0.18, max: 0.18, col: p.ch.color }); }
    }
    if (a.type === 'melee') { this._basic = p; const n = this.coneHit(p, a.range, a.arc, dmg, a.col ? { col: a.col, basic: true } : null); this._basic = null; if (n && p.ch.hammer) p.hits = Math.min(p.ch.stackMax, p.hits + p.ch.hammer.stack); }      // 금 망치 적중: 스택 +2
    else {
      const pf = { dmg, speed: a.speed, r: a.r, basic: true, hom: a.hom, life: a.life, pass: a.pass, col: a.col }; this.fireProj(p, pf);
      if (p.ch.ninjutsu && (p.nin | 0) >= p.ch.ninjutsu.max) p.pend2 = { t: 0.1, f: pf };      // 인술 최대: 평타가 2발 연속
      if (p.clones) for (const c of p.clones) { const t = this.nearFoe(p.team, c.x, c.y); if (!t || !t.alive) continue; const ka = Math.atan2(t.y - c.y, t.x - c.x); this.fireProj({ x: c.x, y: c.y, idx: p.idx, aim: ka }, { dmg: 5, speed: 620, r: 6, life: 0.55, basic: true, col: a.col, au: 1 }, ka); }      // 분신술: 분신도 함께 던짐
    }
    p.atkCd = a.cd * (p.ch.ninjutsu && p.nin ? 1 - p.ch.ninjutsu.atk * p.nin : 1);
  }

  ninGain(p) { const n = p.ch.ninjutsu; if (n) { p.nin = Math.min(n.max, (p.nin | 0) + 1); p.ninT = n.decay; } }
  recHist(p, dt) {      // 닌자 되감기용: 0.1초마다 위치·체력을 기록(최대 2초)
    if (!p.hist) { p.hist = []; p.histT = 0; }
    p.histT += dt; if (p.histT >= 0.1) { p.histT -= 0.1; p.hist.push({ x: p.x, y: p.y, hp: p.hp }); if (p.hist.length > 20) p.hist.shift(); }
  }
  stepPlayer(p, dt) {
    let e = this.foe(p);
    if (this.surv) { let bd = 1e9; for (const q of this.foes(p)) if (q.alive) { const d = Math.hypot(q.x - p.x, q.y - p.y); if (d < bd) { bd = d; e = q; } } }      // 서바이벌: 평타 사거리·방향은 가장 가까운 사람·몬스터·보스 기준
    if (p.ch.ninjutsu && p.nin > 0) { p.ninT -= dt; if ((p.ninT <= 0 && !p.ch.nForm) || !p.alive) { p.nin = 0; p.ninT = 0; } if (p.ch.nForm && p.ninT < 0) p.ninT = 0; }      // 궁극의 형태: 인술 스택이 사라지지 않음
    p.atkCd -= dt; p.dashCd -= dt; p.inv -= dt;
    if (p.pend2) { p.pend2.t -= dt; if (p.pend2.t <= 0) { if (p.alive && !(p.stun > 0)) this.fireProj(p, p.pend2.f); p.pend2 = null; } }
    p.adv = !!(p.ch.advent && p.hits >= p.ch.advent.hits && !this.minions.some(m => m.owner === p.idx && m.kind === 'dragon' && !m.uk && m.hp > 0));      // 강림 가능: 게이지가 차고 내 용이 없을 때
    if (p.ch.dashN && p.dashN === 0 && p.dashCd <= 0) p.dashN = p.ch.dashN;      // 대시를 모두 쓴 뒤 쿨타임이 끝나면 다시 충전
    if (!(p.stl > 0)) { p.seenX = p.x; p.seenY = p.y; }      // 은신 직전 위치(상대가 마지막으로 본 곳)
    if (p.atkBuf > 0) p.atkBuf -= dt;
    for (let i = 0; i < 3; i++) p.skCd[i] = Math.max(0, p.skCd[i] - dt / (p.ch.cdMul || 1));      // 집중: 쿨타임 10% 빠르게
    if (p.stl > 0) {
      p.stl -= dt;
      if (p.stl <= 0) this.endStealth(p); else if (p.stlI >= 0) p.skCd[p.stlI] = p.ch.skills[p.stlI].cd + p.stl;      // 은신 중엔 쿨타임이 멈춰 있다가 끝나면 9초부터
    }
    if (p.cnt) {
      p.cnt.t -= dt;
      if (p.cnt.t <= 0) {      // 막기가 끝남: 삼각형 안의 적에게 피해 (막았으면 12, 못 막았으면 6)
        const c = p.cnt; p.cnt = null;
        this.fx.push({ k: 'tri', x: p.x, y: p.y, a: c.a, len: c.len, w: c.w, life: 0.2, max: 0.2, col: c.blocked ? '#ffd24a' : c.col });
        if (p.alive) for (const q of this.foes(p)) if (q.alive && this.hitT(q, (x, y, pd) => inTri(c, p, x, y, pd))) this.dealDamage(p, q, c.blocked ? c.hit : c.miss, c.au ? { au: 1 } : null);
        if (p.alive) this.hitMinions(p.idx, m => inTri(c, p, m.x, m.y, m.r), c.blocked ? c.hit : c.miss);
      }
    }
    if (p.hm > 0) { p.hm -= dt; if (p.hm <= 0) { p.hm = 0; p.tm = 0; } else p.tm = Math.ceil(p.hm * 10); }      // 금 망치 지속시간
    if (p.stun > 0) p.stun -= dt;
    if (p.slowT > 0) p.slowT -= dt;
    if (p.sil > 0) p.sil -= dt;
    if (p.ch.post && p.alive && this.nearPost(p) && !(p.haste > 0.15 && p.hasteMul >= p.ch.post.spd)) { p.haste = Math.max(p.haste, 0.15); p.hasteMul = p.ch.post.spd; }      // 인술 진지: 설치물 근처 이속 +10%
    if (p.haste > 0) p.haste -= dt;
    if (p.drT > 0) p.drT -= dt;
    if (p.guard) {
      p.guard.t -= dt;
      if (p.guard.t <= 0) {
        const g = p.guard; p.guard = null;
        if (p.alive) this.coneHit(p, g.r, g.arc, g.dmg, Object.assign({}, g.o, { guard: 0 }), g.a);   // 막기가 끝난 뒤, 범위 안에 있으면 피해
      }
    }
    if (p.shieldT > 0) { p.shieldT -= dt; if (p.shieldT <= 0) p.shield = 0; }
    const lock = this.stepUlt(p, dt);
    if (p.alive && !p.charge && this.surv) {      // 서바이벌: 가장 가까운 사람·몬스터·보스
      let bd = 1e9, tg = null; for (const q of this.foes(p)) if (q.alive) { const d = Math.hypot(q.x - p.x, q.y - p.y); if (d < bd) { bd = d; tg = q; } }
      if (tg) p.aim = Math.atan2(tg.y - p.y, tg.x - p.x);
    } else if (p.alive && !p.charge) {      // 조준: 가까운 적 또는 적 소환물(구슬·용) 중 가장 가까운 쪽 (소환물도 적 한 명처럼 취급)
      let tx = e.stl > 0 ? e.seenX : e.x, ty = e.stl > 0 ? e.seenY : e.y, bd = Math.hypot(tx - p.x, ty - p.y);
      for (const m of this.minions) if (m.hp > 0 && this.players[m.owner].team !== p.team) { const d = Math.hypot(m.x - p.x, m.y - p.y); if (d < bd) { bd = d; tx = m.x; ty = m.y; } }
      p.aim = Math.atan2(ty - p.y, tx - p.x);
    }

    if (p.alive && p.stun <= 0 && !p.charge && p.dashT <= 0 && !p.cnt && !lock) {
      if (p.want.sk[3] && this.tryUlt(p, p.want.angs[3], p.want.dists[3])) { /* 궁극기 */ }
      else if (p.want.dash && (p.ch.dashN ? p.dashN > 0 : p.dashCd <= 0) && !isRoot(p)) {
        const m = Math.hypot(p.inp.mx, p.inp.my);
        if (p.want.dd) { p.dx = p.want.dd[0]; p.dy = p.want.dd[1]; }
        else if (m > 0.2) { p.dx = p.inp.mx / m; p.dy = p.inp.my / m; } else { p.dx = -Math.cos(p.aim); p.dy = -Math.sin(p.aim); }
        p.dashT = DASH.time;
        this.ninGain(p);
        if (p.ch.dashN) { p.dashN--; if (p.dashN === 0) p.dashCd = p.ch.dashCd || DASH.cd; } else p.dashCd = p.ch.dashCd2 || DASH.cd;      // 날렵함: 대시 쿨타임 -1초      // 암살자: 충전 대시를 모두 써야 쿨타임이 돎
        this.ev.push({ k: 'dash', p: p.idx });
        this.fx.push({ k: 'ring', x: p.x, y: p.y, r: 28, life: 0.25, max: 0.25, col: '#6be08a' });
      } else {
        for (let i = 0; i < 3; i++) if (p.want.sk[i] && (p.skCd[i] <= 0 || this.skFree(p, i)) && !(isRoot(p) && moveSkill(p.ch.skills[i])) && this.canUse(p, i, p.want.angs[i])) { this.useSkill(p, i, p.want.angs[i], p.want.dists[i]); break; }
      }
    }
    p.want = freshWant();

    let vx = 0, vy = 0;
    if (!p.alive || lock) { /* 정지 (궁극기 동작 중에는 위치를 궁극기가 정함) */ }
    else if (p.charge) { const c = p.charge; vx = c.dx * c.speed; vy = c.dy * c.speed; c.left -= dt; if (c.left <= 0) { p.charge = null; this.chargeEnd(p, c); } }
    else if (p.kb) { const k = p.kb, m = k.ease ? 2 * Math.max(0, k.left) / k.tot : 1; vx = k.dx * k.speed * m; vy = k.dy * k.speed * m; k.left -= dt; }
    else if (p.dashT > 0) { vx = p.dx * DASH.speed; vy = p.dy * DASH.speed; p.dashT -= dt; }
    else if (p.cnt) { /* 반격 중에는 제자리 */ }
    else if (p.stun <= 0) {
      let mx = p.inp.mx, my = p.inp.my; const ml = Math.hypot(mx, my);
      if (ml > 1) { mx /= ml; my /= ml; }
      const sp = p.ch.speed * (p.slowT > 0 ? p.slowMul : 1) * (p.haste > 0 ? p.hasteMul : 1) * (p.stl > 0 ? STL_MUL : 1) * (p.inPond ? 0.55 : 1) * (this.map.speedMul || 1) * (p.ch.ninjutsu && p.nin ? 1 + p.ch.ninjutsu.spd * p.nin : 1);
      vx = mx * sp; vy = my * sp;
    }
    p.vx = vx; p.vy = vy;
    const ox0 = p.x, oy0 = p.y;
    if (lock) { /* 이동 없음 */ }
    else if (p.ghost > 0) { p.x = clamp(p.x + vx * dt, R, W - R); p.y = clamp(p.y + vy * dt, R, H - R); }      // 바람: 벽 통과
    else stepMove(p, vx * dt, vy * dt);
    if (p.kb) {      // 밀려나다 벽에 막히면 추가 피해하고 멈춤
      const k = p.kb, want = Math.hypot(vx, vy) * dt, got = Math.hypot(p.x - ox0, p.y - oy0);
      if (k.endStun && ((want > 0.5 && got < want * 0.5) || k.left <= 0)) { p.stun = Math.max(p.stun, k.endStun); k.endStun = 0; this.ev.push({ k: 'text', x: p.x, y: p.y - 30, txt: '기절!', col: '#ffd24a' }); }      // 강한 물살
      if (want > 0.5 && got < want * 0.5) { if (k.wall > 0 && !k.hitW) { k.hitW = true; this.dealDamage(k.src, p, k.wall, k.stun ? { stun: k.stun } : null); this.fx.push({ k: 'ring', x: p.x, y: p.y, r: 36, life: 0.25, max: 0.25, col: '#4aa8ff' }); } p.kb = null; }
      else if (k.left <= 0) p.kb = null;
    }

    const dist = Math.hypot(e.x - p.x, e.y - p.y);
    if (p.charge) {      // 경로상 적 피해: 지나가며 부딪힌 적에게 한 사람당 1회 (돌진은 계속)
      const c = p.charge; c.hits = c.hits || new Set();
      if (!c.soft) for (const q of this.foes(p)) if (q.alive && !c.hits.has(q.idx) && Math.hypot(q.x - p.x, q.y - p.y) < c.w / 2 + R) {
        c.hit = true; c.hits.add(q.idx);
        this.fx.push({ k: 'ring', x: q.x, y: q.y, r: 45, life: 0.25, max: 0.25, col: '#ffffff' });
        this.dealDamage(p, q, c.dmg, c);
      }
    }
    // 기본공격: 버튼을 톡 누르면 1회(사거리 상관없이), 꾹 누르면 사거리 안에서 자동 반복
    if (p.alive && p.stun <= 0 && !p.charge && p.dashT <= 0 && !p.cnt && !lock && !(p.ghost > 0) && (p.atkCd <= 0 || p.adv)) {      // 강림(5스택)은 평타 쿨타임과 상관없이 바로
      const a = atkOf(p);
      const inRange = a.type === 'melee' ? dist <= a.range + (e.mon ? e.r : R) : (dist <= a.range && this.clear(p.x, p.y, e.x, e.y, a.pass ? p.idx : null));
      if (p.atkBuf > 0 || (!p.adv && p.atkHold && inRange)) { this.basicAttack(p); p.atkBuf = 0; }      // 강림은 누를 때만(꾹 눌러 자동으로 나가지 않음)
    }
  }

  ai(p, dt) {
    p.atkHold = true;
    const e = this.foe(p), d = p.dif || this.diff, inp = p.inp;
    p.clk = (p.clk || 0) + dt; if (!p.seen) p.seen = new WeakMap(); const RD = d.rd ?? 0.2, sawLong = o => { let t = p.seen.get(o); if (t == null) { p.seen.set(o, p.clk); t = p.clk; } return p.clk - t >= RD; };      // 반응 지연: 처음 본 뒤 RD초가 지나야 반응(사람처럼)
    p.think -= dt; p.strafeT -= dt; p.unstick -= dt; p.stuckT += dt;
    if (p.stuckT >= 0.6) {
      const moved = Math.hypot(p.x - p.lx, p.y - p.ly); p.lx = p.x; p.ly = p.y; p.stuckT = 0;
      if (moved < 25 && p.stun <= 0) { p.unstick = 0.6; p.unstickAng = Math.random() * 6.283; p.strafe *= -1; }
    }
    if (p.strafeT <= 0) { p.strafe = Math.random() < 0.5 ? -1 : 1; p.strafeT = 0.6 + Math.random() * 1.2; }
    if (p.adv && p.alive) { const hid0 = e.stl > 0; p.atkAng = Math.atan2((hid0 ? e.seenY : e.y) - p.y, (hid0 ? e.seenX : e.x) - p.x); p.atkBuf = ATK_BUFFER; }      // 강림은 상대 쪽으로
    if (RD > 0) { for (const b of this.bullets) if (b.owner !== p.idx) sawLong(b); for (const f of this.fx) if (f.k === 'tele') sawLong(f); }      // 처음 본 시각은 매 프레임 기록(생각 주기와 상관없이 정확한 반응 지연)
    if (p.think > 0) return;
    p.think = d.react;
    const hid = e.stl > 0, ex = hid ? e.seenX : e.x, ey = hid ? e.seenY : e.y;      // 은신한 상대는 마지막으로 본 위치만 알 수 있음
    const dx = ex - p.x, dy = ey - p.y, dist = Math.hypot(dx, dy) || 1, ux = dx / dist, uy = dy / dist;
    const los = this.clear(p.x, p.y, ex, ey), keep = p.tm && p.ch.hammer ? 64 : p.ch.keep, melee = atkOf(p).type === 'melee';
    let ap = dist > keep + 30 ? 1 : dist < keep - 30 ? -1 : 0;
    if (!los) ap = Math.max(ap, 0.8);
    let threat = false;
    if (this.smart && !melee) {      // 똑똑한 원거리 AI(시험용 옵션): 상대 스킬 시전·돌진·근접 접근에 반응해 후퇴 사격/순간이동
      const sc = e.skCd, pv = p._esc || [0, 0, 0]; let cast = false; for (let i = 0; i < 3; i++) if (sc[i] > pv[i] + 0.5) cast = true; p._esc = sc.slice();
      threat = (cast && dist < 340) || !!e.charge || (e.dashT > 0 && dist < 220) || (dist < 140 && atkOf(e).type === 'melee');
    }
    let mx, my;
    const nv = p.unstick > 0 ? null : this.navDir(p, ex, ey), around = nv && !this.clearR(p.x, p.y, ex, ey, R + 3);      // 벽에 막혀 있으면 돌아가는 길로
    if (p.unstick > 0) { mx = Math.cos(p.unstickAng); my = Math.sin(p.unstickAng); }
    else if (around) { mx = nv[0]; my = nv[1]; }
    else { const sw = melee ? 0.35 : 0.8; mx = ux * ap - uy * p.strafe * sw; my = uy * ap + ux * p.strafe * sw; }
    for (const f of this.fx) if (f.k === 'bolt' && f.tz != null && f.life > 0 && this.players[f.tz].team !== p.team) { const rx = p.x - f.x, ry = p.y - f.y, rd = Math.hypot(rx, ry) || 1; if (rd < f.r + R + 30) { mx = rx / rd; my = ry / rd; break; } }      // 용오름 예고 원에서 벗어남
    if (this.map.bolt) for (const bt of this.bolts) { const rx = p.x - bt.x, ry = p.y - bt.y, rd = Math.hypot(rx, ry) || 1; if (rd < this.map.bolt.r + R + 30) { mx = rx / rd; my = ry / rd; break; } }      // 번개 경고 원에서 벗어남
    if (this.ess && this.ess.up && p.hp <= p.maxHp - 6) { const de = Math.hypot(p.x - W / 2, p.y - H / 2), dp = Math.hypot(e.x - W / 2, e.y - H / 2); if (de < dp + 120 || p.hp < p.maxHp * 0.6) { const nv2 = this.navDir(p, W / 2, H / 2); mx = nv2[0]; my = nv2[1]; } }      // 정수 먹으러 감
    let danger = false, dodged = false;
    for (const b of this.bullets) {
      if (b.owner === p.idx) continue;
      const rx = p.x - b.x, ry = p.y - b.y, rd = Math.hypot(rx, ry);
      if (rd > 170 || rd < 1 || !sawLong(b)) continue;
      const sp = Math.hypot(b.vx, b.vy) || 1;
      if ((b.vx * rx + b.vy * ry) / (sp * rd) > 0.85) {
        danger = true;
        const px = -b.vy / sp, py = b.vx / sp, side = (px * rx + py * ry) >= 0 ? 1 : -1;
        mx = px * side; my = py * side;
        if ((p.ch.dashN ? p.dashN > 0 : p.dashCd <= 0) && Math.random() < d.dodge) { p.want.dash = 1; dodged = true; }
        break;
      }
    }
    {      // 상대 스킬 대응: 예고선(강타·돌진 등)·근거리 시전·돌진·구슬 접근을 알아채면 방어/반격/이동 스킬로 막거나 피함 (못 쓰면 대시)
      let inc = false, pdx = 0, pdy = 0, tele = false, tdl = false;
      for (const f of this.fx) {
        if (f.k !== 'tele' || f.life <= 0 || Math.hypot(f.x - e.x, f.y - e.y) > 70 || !sawLong(f)) continue;
        const c = Math.cos(f.a), sn = Math.sin(f.a), rx = p.x - f.x, ry = p.y - f.y, al = rx * c + ry * sn, pe = -rx * sn + ry * c;
        if (al >= -R && al <= f.len + R && Math.abs(pe) <= f.w / 2 + R + 8) { inc = tele = true; tdl = !!f.dl; const sd = pe >= 0 ? 1 : -1; pdx = -sn * sd; pdy = c * sd; break; }
      }
      const sc = e.skCd, pv = p._ecd || [0, 0, 0]; for (let i = 0; i < 3; i++) if (sc[i] > pv[i] + 0.5) p._castT = p.clk; p._ecd = sc.slice();
      if (d.crd != null && p._castT != null && p.clk - p._castT >= d.crd && p.clk - p._castT < d.crd + 0.5 && dist < 260) inc = true;      // 상대가 스킬을 쓰는 모습을 보고 crd초 뒤 반응(사람 반응 속도 흉내)
      // (예전: 상대 스킬 쿨타임이 시작되는 순간을 보고 바로 반응 → 사람이 볼 수 없는 정보라 뺌. 이제 투사체·예고 범위·돌진처럼 화면에 보이는 것에만 반응)
      if (e.charge && dist < 380) inc = true;
      for (const m of this.minions) if (m.kind === 'orb' && m.hp > 0 && this.players[m.owner].team !== p.team && Math.hypot(m.x - p.x, m.y - p.y) < 150) inc = true;
      if (inc) {
        danger = true; threat = true;
        if (tele) { mx = pdx; my = pdy; }
        const ans = [0, 1, 2].some(i => { const k = skOf(p, i); return p.skCd[i] <= 0 && ['defend', 'block', 'escape'].includes((k.ai || {}).use) && !(isRoot(p) && moveSkill(k)); });
        if (!dodged && (tele || e.charge) && (p.ch.dashN ? p.dashN > 0 : p.dashCd <= 0) && Math.random() < d.dodge * (ans ? 0.35 : 1) * (tdl ? 0.6 : 1)) { p.want.dash = 1; dodged = true; }      // 강타 예고선은 대시로 완벽히 피하지 못하게
      }
    }
    p.inp = { mx, my };
    for (let i = 0; i < 3; i++) {
      const sk = skOf(p, i);
      if (dodged || p.skCd[i] > 0 || Math.random() > d.skillP) continue;
      if (hid && !danger) continue;      // 은신한 상대(보이지 않음)에게는 스킬을 허공에 쓰지 않음
      const h = sk.ai || {}; let use = false;
      if (h.use === 'attack') {
        use = dist <= h.maxD && dist >= (h.minD || 0) && (!sk.proj || los);
        if (use && sk.fx.some(f => f.t === 'line' && f.delay)) {      // 강타: 상대 대시가 남아 있으면 대부분 피하므로, 대시를 쓴 직후·묶였을 때를 노림
          const noDash = (e.ch.dashN ? e.dashN <= 0 : e.dashCd > 0.35) || e.stun > 0 || isRoot(e) || (e.slowT > 0 && e.slowMul < 0.7);
          use = noDash || Math.random() < 0.15;
        }
      }
      else if (h.use === 'defend') use = danger || (p.hp < p.maxHp * 0.75 && dist < 260);
      else if (h.use === 'escape') {
        use = dist < (h.minD || 110) || (threat && dist < 340);
        if (use && sk.fx.some(f => f.t === 'blink' && f.thru)) {      // 순간이동: 상대 반대편(벽에 안 몰리는 쪽)으로
          const base = Math.atan2(p.y - ey, p.x - ex); let best = base, bs = -1e9;
          for (const off of [0, 0.6, -0.6, 1.2, -1.2]) { const a = base + off, nx = p.x + Math.cos(a) * 147, ny = p.y + Math.sin(a) * 147; if (nx < R || nx > W - R || ny < R || ny > H - R) continue; const sc2 = Math.hypot(nx - ex, ny - ey) - Math.abs(off) * 20; if (sc2 > bs) { bs = sc2; best = a; } }
          p.want.angs[i] = best;
        }
        if (use && sk.fx.some(f => f.t === 'charge' && f.soft)) p.want.angs[i] = Math.atan2(p.y - ey, p.x - ex);      // 날개짓: 상대 반대쪽으로
        if (use && sk.fx.some(f => f.t === 'blink' && !f.thru && f.dir === 'move')) p.want.angs[i] = Math.atan2(p.y - ey, p.x - ex);      // 그림자 도약: 상대 반대쪽으로
      }
      else if (h.use === 'salv') {      // 구원: 스택 6 이상 모으고 씀. 위험할 때(체력 40% 미만)는 3 이상이면 회복용으로, 상대를 끝낼 수 있으면 바로
        const st = p.hits | 0, f0 = sk.fx[0], kill = e.hp <= f0.base + f0.dmgPer * st;
        use = dist <= f0.radius - 10 && (st >= 6 || (p.hp < p.maxHp * 0.4 && st >= 3) || (kill && st >= 1) || st >= p.ch.stackMax);
      }
      else if (h.use === 'block') use = danger || dist <= h.maxD;
      else if (h.use === 'wall') use = dist >= (h.minD || 0) && dist <= (h.maxD || 9999) && los && Math.random() < 0.5;
      else if (h.use === 'power') { const dr = this.minions.some(m => m.owner === p.idx && m.kind === 'dragon' && m.hp > 0); use = dr ? (dist < 170 && Math.random() < 0.4) : p.hits < p.ch.advent.hits; }
      else if (h.use === 'gapclose') use = dist >= (h.minD || 0) && dist <= (h.maxD || 9999) && !(p.ch.hammer && p.tm);
      else if (h.use === 'trap') use = dist >= 90 && dist <= 330 && this.pools.filter(z => z.owner === p.idx && z.kind === 'trap').length < 2 && Math.random() < 0.5;
      else if (h.use === 'rewind') { const o = p.hist && p.hist[0]; use = !!o && (o.hp - p.hp >= 18 || (p.hp < p.maxHp * 0.5 && o.hp > p.hp && dist < 230) || (Math.hypot(o.x - p.x, o.y - p.y) > 130 && dist < 90 && p.hp < p.maxHp * 0.7)); }
      else if (h.use === 'decoy') use = dist <= 330 && this.minions.filter(m => m.owner === p.idx && m.kind === 'nin' && m.hp > 0).length < 2 && Math.random() < 0.5;
      else if (h.use === 'detonate') use = (this.pools.some(z => z.owner === p.idx && z.kind === 'trap') || this.minions.some(m => m.owner === p.idx && m.kind === 'nin' && m.hp > 0)) && dist < 150;
      else if (h.use === 'pool' && sk.fx[0].sil) {      // 천사 법률: 상대가 구역 안(가까이)에 있을 때. 근접 상대가 붙어 오거나 상대 스킬이 준비됐을 때 묶어 둠
        const inZ = dist < sk.fx[0].r - 25, eMel = atkOf(e).type === 'melee', eReady = e.skCd.some(c => c <= 0.3);
        use = inZ && !hid && (eMel || eReady || p.hp < p.maxHp * 0.6) && !this.pools.some(z => z.owner === p.idx && z.f && z.f.sil);
      }
      else if (h.use === 'pool') use = dist < 130 && !this.pools.some(z => z.owner === p.idx && z.kind === 'pool');
      else if (h.use === 'tornado') use = dist >= (h.minD || 0) && dist <= (h.maxD || 9999) && los && Math.random() < 0.6;
      if (use) { p.want.sk[i] = 1; if (h.use === 'tornado') { const f0 = sk.fx[0]; p.want.dists[i] = clamp((dist - f0.min) / (f0.max - f0.min), 0, 1); } }
    }
    if ((p.ugR || p.snipe) && !dodged && Math.random() < d.skillP) this.aiUlt(p, e, dist, los);
  }

  stepMapFx(dt) {      // 맵 추가 효과: 번개(신전) / 뜨거운 공기와 정수(지옥)
    const m = this.map, P = this.players;
    if (m.bolt) {
      const B = m.bolt; this.boltT -= dt;
      if (this.boltT <= 0) {
        this.boltT += B.every; const bx = 70 + Math.random() * (W - 140), by = 70 + Math.random() * (H - 140);
        this.bolts.push({ x: bx, y: by, t: B.warn }); this.fx.push({ k: 'bolt', x: bx, y: by, r: B.r, life: B.warn, max: B.warn, col: '#ff4a4a' });
      }
      for (const b of this.bolts) {
        b.t -= dt; if (b.t > 0) continue; b.done = true;
        this.fx.push({ k: 'bstar', x: b.x, y: b.y, r: B.r, life: 0.45, max: 0.45, col: '#ffe14a' });
        for (const p of P) if (p.alive && Math.hypot(p.x - b.x, p.y - b.y) <= B.r + R) this.dealDamage(null, p, B.dmg, null);
      }
      this.bolts = this.bolts.filter(b => !b.done);
    }
    if (m.heat) {      // 은신 중엔 숫자를 띄우지 않음(위치가 들통나므로) · 체력에서 바로 깎음: 피해 감소·보호막·무적(대시)의 영향을 받지 않음
      this.heatT -= dt;
      if (this.heatT <= 0) { this.heatT += m.heat.every; for (const p of P) if (p.alive) { p.hp -= m.heat.dmg; if (!(p.stl > 0)) this.ev.push({ k: 'text', x: p.x, y: p.y - 30, txt: '-' + m.heat.dmg, col: '#ff8a4a' }); } }
    }
    if (this.ess) {
      const E = m.ess, e = this.ess;
      if (!e.up) { e.t -= dt; if (e.t <= 0) { e.up = true; e.t = 0; } }
      else for (const p of P) if (p.alive && Math.hypot(p.x - W / 2, p.y - H / 2) <= R + E.r) {
        p.hp = Math.min(p.maxHp, p.hp + E.heal); e.up = false; e.t = E.respawn;
        this.ev.push({ k: 'text', x: p.x, y: p.y - 30, txt: '+' + E.heal, col: '#6be08a' }); this.fx.push({ k: 'ring', x: W / 2, y: H / 2, r: 50, life: 0.4, max: 0.4, col: '#6be08a' }); break;
      }
    }
  }
  // ── 서바이벌 (surv): 몬스터·보스·안전 구역·정수·구슬·흡수. 1대1·2대2 경로와 분리됨 ──
  survReset() {      // 판 시작: 구역·몬스터·정수·구슬 초기화
    const C = SURV_C;
    this.zone = { x: C, y: C, r: C, from: C, to: C, st: -1, s: 0, zt: 0, dt: 0 };
    this.mons = SV_MONS.map(m => this.mkMon(m.k, m.x, m.y));
    this.boss = null; this.sOrb = []; this.sEss = SV_ESS0.map(e => ({ x: e.x, y: e.y, t: Math.random() * 3, drop: false, gone: false })); this.sEssT = 0;
    this.sfx = []; this.sProj = []; this.sDanger = []; this.stones = [];
    for (const p of this.players) { p.grRv = 0; p.inPond = false; p.inGrass = false; p.sTch = 0; p.lastBy = null; p.sDead = false; p.augExtra = []; p.skList = []; p.svHp = 0; p.sPick = null; p.sQ = []; }
  }
  mkMon(k, x, y) { const D = SV_STAT[k]; return { mon: true, dashT: 0, inv: 0, stl: 0, slowT: 0, slowMul: 1, sil: 0, shield: 0, shieldT: 0, dr: 0, drT: 0, haste: 0, hasteMul: 1, cnt: null, guard: null, charge: null, k, x, y, hx: x, hy: y, hp: D.hp, max: D.hp, r: D.r, alive: true, idx: -1, team: -1, ch: {}, aggro: null, cd: 1 + Math.random(), bcd: 0, st: null, t: 0, stun: 0, kb: null, fl: 0, respawn: -1, ph: Math.random() * 6, hand: 0, rk: null, busy: 0, kx: 0 }; }
  otOn() { return !this.surv && this.fightT > OT_START; }      // 서든데스(피해 2배)는 서바이벌에 없음
  monHit(m, src) {      // 몬스터가 맞았을 때: 깜빡임·넉백·사람을 어그로
    m.fl = 0.16;
    const kb = { slime: 22, golem: 12 }[m.k] || 0;
    if (src && Number.isFinite(src.x) && Number.isFinite(src.y)) { const dx = m.x - src.x, dy = m.y - src.y, l = Math.hypot(dx, dy) || 1, rc = { flower: 11, boss: 4 }[m.k] || 0; if (rc) m.rc = { x: dx / l * rc, y: dy / l * rc, t: 0.14 }; }      // 위치는 그대로, 그림만 살짝 튕김
    if (kb && src && Number.isFinite(src.x) && Number.isFinite(src.y)) { const dx = m.x - src.x, dy = m.y - src.y, l = Math.hypot(dx, dy) || 1; m.kb = { vx: dx / l * kb / 0.12, vy: dy / l * kb / 0.12, t: 0.12 }; }
    if (src && !src.mon) m.aggro = src;
  }
  monTo(m, x, y) { const dx = x - SURV_C, dy = y - SURV_C, d = Math.hypot(dx, dy), lim = SURV_C - m.r; if (d > lim) { x = SURV_C + dx / d * lim; y = SURV_C + dy / d * lim; } m.x = x; m.y = y; if (m.k !== 'boss') for (const w of this.walls) resolveCircleRect(m, m.r, w); }
  monMove(m, dx, dy) { const sl = m.k !== 'boss' && svIn(SURV_MAP.pond, m.x, m.y, -10) ? 0.55 : 1; this.monTo(m, m.x + dx * sl, m.y + dy * sl); }      // 웅덩이에서는 몬스터도 느려짐
  monHome(m, s) { const dx = m.hx - m.x, dy = m.hy - m.y, d = Math.hypot(dx, dy); if (d > 6) this.monMove(m, dx / d * s, dy / d * s); }
  sfxAdd(d, draw, o) { this.sfx.push(Object.assign({ t: 0, d, draw }, o || {})); }      // 예고·이펙트 (draw(c, u), upd(u), end())
  survZdps() { return 10 + 10 * Math.max(0, this.zone.st); }
  stepZone(dt) {      // 보스가 살아 있는 동안은 멈춤. 구역 밖 플레이어는 초당 10 + 10n
    const Z = this.zone, frz = this.boss && this.boss.alive;
    if (!frz) Z.zt += dt;
    if (!frz && Z.st + 1 < SV_ZS.length && Z.zt >= SV_ZS[Z.st + 1][0]) { Z.st++; Z.from = Z.r; Z.to = SV_ZS[Z.st][1]; Z.s = 0; this.ev.push({ k: 'text', x: SURV_C, y: SURV_C - 200, txt: '안전 구역이 줄어들어요!', col: '#ff8aa8' }); }
    if (Z.st >= 0 && !frz) { Z.s = Math.min(1, Z.s + dt / 8); Z.r = Z.from + (Z.to - Z.from) * SV_EO(Z.s); }
    Z.dt += dt;
    if (Z.dt >= 1) { Z.dt -= 1; if (Z.st >= 0) for (const p of this.players) if (p.alive && Math.hypot(p.x - Z.x, p.y - Z.y) > Z.r) this.dealDamage(null, p, this.survZdps(), null); }
  }
  dropEss(x, y) { let X = x, Y = y; if (Math.hypot(X - SURV_C, Y - SURV_C) > SURV_C - 20) { X = (X + SURV_C) / 2; Y = (Y + SURV_C) / 2; } this.sEss.push({ x: X, y: Y, t: Math.random() * 3, drop: true, gone: false }); }
  monDie(m) {      // 몬스터가 쓰러짐: 구슬 1개 + (포자꽃·골렘·슬라임 절반) 정수. 보스는 구역을 다시 줄여줌
    m.alive = false; m.hp = 0; m.aggro = null; m.st = null; m.kb = null; m.respawn = SV_STAT[m.k].respawn;
    const g = m.k === 'boss' ? 'ult' : m.k === 'golem' ? 'skill' : 'stat', a = Math.random() * SV_TAU;
    this.sOrb.push({ x: m.x, y: m.y, vx: Math.cos(a) * 160, vy: Math.sin(a) * 160, g, t: 0 });
    if (m.k === 'flower' || m.k === 'golem' || (m.k === 'slime' && Math.random() < 0.5)) this.dropEss(m.x - Math.cos(a) * 40, m.y - Math.sin(a) * 40);
    this.sfxAdd(0.6, (c, u) => { c.save(); c.globalAlpha = 1 - u; c.strokeStyle = '#fff'; c.lineWidth = 6 * (1 - u) + 1; c.beginPath(); c.arc(m.x, m.y, m.r * 2.4 * (0.3 + 0.7 * SV_EO(u)), 0, SV_TAU); c.stroke(); c.restore(); });
    if (m.k === 'boss') { const nx = SV_ZS[this.zone.st + 1]; if (nx) this.zone.zt = Math.min(this.zone.zt, nx[0] - 20); this.ev.push({ k: 'text', x: m.x, y: m.y - 100, txt: '20초 뒤 안전 구역이 다시 줄어들어요', col: '#ff8aa8' }); }
  }
  monAI(m, dt, P) {
    m.t += dt;      // 슬라임(닿으면 피해), 포자꽃(원거리 3연사 + 근접 깨물기), 골렘(내려찍기)
    if (m.kb && (m.k === 'boss' || m.k === 'flower')) m.kb = null;      // 보스·포자꽃은 밀리지 않음
    if (m.kb && m.kb.vx !== undefined) { m.x += m.kb.vx * dt; m.y += m.kb.vy * dt; if ((m.kb.t -= dt) <= 0) m.kb = null; }
    else if (m.kb) { const k = m.kb, sp = (k.speed || 0) * (k.ease && k.tot ? Math.max(0, k.left / k.tot) * 2 : 1); m.x += k.dx * sp * dt; m.y += k.dy * sp * dt; if ((k.left -= dt) <= 0 || !Number.isFinite(m.x + m.y)) { m.kb = null; if (!Number.isFinite(m.x + m.y)) { m.x = m.hx; m.y = m.hy; } } }      // 스킬 넉백(사람용 형식)
    if (m.fl > 0) m.fl -= dt;
    if (m.rc && (m.rc.t -= dt) <= 0) m.rc = null;
    if (m.stun > 0) { m.stun -= dt; return; }
    const le = SV_STAT[m.k].le, home = Math.hypot(m.x - m.hx, m.y - m.hy);
    if (m.aggro && (!m.aggro.alive || Math.hypot(m.aggro.x - m.hx, m.aggro.y - m.hy) > le + 180)) m.aggro = null;
    if (m.bcd > 0) m.bcd -= dt;
    if (!m.aggro && m.k !== 'boss') { const p = P.find(u => Math.hypot(u.x - m.x, u.y - m.y) < m.r + (m.k === 'flower' ? 300 : 110)); if (p) m.aggro = p; }
    const tg = m.aggro; m.cd -= dt;
    if (m.k === 'slime') {
      if (tg) { const a = Math.atan2(tg.y - m.y, tg.x - m.x); this.monMove(m, Math.cos(a) * 95 * dt, Math.sin(a) * 95 * dt); }
      else if (home > 6) { this.monMove(m, (m.hx - m.x) / home * 80 * dt, (m.hy - m.y) / home * 80 * dt); m.hp = Math.min(m.max, m.hp + 20 * dt); }
      for (const p of P) if (Math.hypot(p.x - m.x, p.y - m.y) < R + m.r + 4 && !(p.sTch > 0)) { p.sTch = 0.8; this.dealDamage(m, p, 5, null); }      // 닿으면 0.8초마다 5
    } else if (m.k === 'flower') {
      if (!tg && m.hp < m.max) m.hp = Math.min(m.max, m.hp + 15 * dt);
      const d = tg ? Math.hypot(tg.x - m.x, tg.y - m.y) : 1e9;
      if (tg && !m.st && d < m.r + R + 46 && !(m.bcd > 0)) this.flowerBite(m, tg, P);
      else if (tg && !m.st && m.cd <= 0 && d < 380) this.flowerSpit(m, tg);
    } else if (m.k === 'golem') {
      if (m.st === 'slam') return;
      if (tg) { const d = Math.hypot(tg.x - m.x, tg.y - m.y), a = Math.atan2(tg.y - m.y, tg.x - m.x); if (d > 90) this.monMove(m, Math.cos(a) * 80 * dt, Math.sin(a) * 80 * dt); if (d < 150 && m.cd <= 0) this.golemSlam(m); }
      else if (home > 6) { this.monMove(m, (m.hx - m.x) / home * 70 * dt, (m.hy - m.y) / home * 70 * dt); m.hp = Math.min(m.max, m.hp + 25 * dt); }
    } else if (m.k === 'boss') this.bossAI(m, dt, P);
  }
  flowerBite(m, tg, P) {      // 꽃잎 깨물기: 앞쪽 부채꼴 10
    m.st = 'bite'; m.t = 0; m.bcd = 1.4;
    const a = Math.atan2(tg.y - m.y, tg.x - m.x), x = m.x, y = m.y, RR = 86, arc = 1.5;
    this.sDanger.push({ x, y, r: RR, end: this.fightT + 0.4 });
    this.sfxAdd(0.4, (c, u) => { c.save(); c.translate(x, y); c.rotate(a); c.strokeStyle = '#ff6b9a'; c.lineWidth = 2.5; c.setLineDash([7, 5]); c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, RR, -arc / 2, arc / 2); c.closePath(); c.stroke(); c.fillStyle = `rgba(255,90,150,${0.1 + 0.25 * u})`; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, RR * u, -arc / 2, arc / 2); c.closePath(); c.fill(); c.restore(); });
    this.later(0.4, () => {
      if (!m.alive) return; m.st = 'bite2';
      for (const p of this.players) if (p.alive && Math.hypot(p.x - x, p.y - y) < RR + R && Math.abs(normAng(Math.atan2(p.y - y, p.x - x) - a)) < arc / 2 + 0.25) this.dealDamage(m, p, 10, null);
      this.later(0.25, () => { if (m.st === 'bite2') m.st = null; });
    });
  }
  flowerSpit(m, tg) { m.st = 'spit'; m.t = 0; m.cd = 3.4; for (let k = 0; k < 3; k++) this.later(k * 0.32, () => { if (m.alive && tg.alive) this.spore(m, tg.x, tg.y, k); }); this.later(1.7, () => { if (m.st === 'spit' || m.st === 'spit2') m.st = null; }); }      // 포자 3연사
  spore(m, tx, ty, k) {      // 포자 한 발: 예고 0.5초 → 날아감 0.45초 → 반경 34 안에 8
    this.sDanger.push({ x: tx, y: ty, r: 34, end: this.fightT + 0.95 });
    this.sfxAdd(0.5, (c, u) => { c.save(); c.strokeStyle = '#b8f070'; c.lineWidth = 2; c.setLineDash([5, 6]); c.beginPath(); c.arc(tx, ty, 34, 0, SV_TAU); c.stroke(); c.fillStyle = `rgba(184,240,112,${0.08 + 0.2 * u})`; c.beginPath(); c.arc(tx, ty, 34 * u, 0, SV_TAU); c.fill(); c.restore(); });
    this.later(0.5, () => {
      if (!m.alive) return; m.st = 'spit2';
      const x0 = m.x, y0 = m.y - 30;
      this.sfxAdd(0.45, (c, u) => { const x = x0 + (tx - x0) * u, y = y0 + (ty - y0) * u - Math.sin(Math.PI * u) * 80; c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = '#c9ff7a'; c.beginPath(); c.arc(x, y, 12, 0, SV_TAU); c.fill(); c.restore(); });
      this.later(0.45, () => { for (const p of this.players) if (p.alive && Math.hypot(p.x - tx, p.y - ty) < 34 + R) this.dealDamage(m, p, 8, null); if (k === 2 && m.st === 'spit2') m.st = null; else if (m.st === 'spit2') m.st = 'spit'; });
    });
  }
  golemSlam(m) {      // 내려찍기: 반경 128 예고 0.7초 뒤 28
    m.st = 'slam'; m.t = 0; m.cd = 2.0; const x = m.x, y = m.y, RR = 128;
    this.sDanger.push({ x, y, r: RR, end: this.fightT + 0.7 });
    this.sfxAdd(0.7, (c, u) => { c.save(); c.strokeStyle = '#ff6b4a'; c.lineWidth = 3; c.setLineDash([10, 7]); c.beginPath(); c.arc(x, y, RR, 0, SV_TAU); c.stroke(); c.fillStyle = `rgba(255,90,60,${0.1 + 0.25 * u})`; c.beginPath(); c.arc(x, y, RR * u, 0, SV_TAU); c.fill(); c.restore(); });
    this.later(0.7, () => { m.st = null; if (!m.alive) return; this.sfxAdd(0.5, (c, u) => { c.save(); c.globalAlpha = 1 - u; c.strokeStyle = '#ffd0a0'; c.lineWidth = 10 * (1 - u) + 2; c.beginPath(); c.arc(x, y, (RR + 20) * SV_EO(u), 0, SV_TAU); c.stroke(); c.restore(); }); for (const p of this.players) if (p.alive && Math.hypot(p.x - x, p.y - y) < RR + R) this.dealDamage(m, p, 28, null); });
  }
  bossAI(b, dt, P) {      // 보스: 가까이 온 사람을 공격 (웨이브·볼리·돌진·돌 던지기·회전·주먹 중 랜덤, 같은 것 연속 X)
    if (b.busy > 0) { b.busy -= dt; return; }
    const dd = (u, v) => Math.hypot(u.x - v.x, u.y - v.y);
    const near = P.slice().sort((p, q) => dd(p, b) - dd(q, b))[0];
    const tg = b.aggro && b.aggro.alive && dd(b.aggro, b) < 700 ? b.aggro : near && dd(near, b) < 380 ? near : null;
    if (!tg) { b.aggro = null; this.monHome(b, 60 * dt); return; }
    if (dd(tg, b) > 650) { this.monHome(b, 60 * dt); return; }
    b.cd -= dt; if (b.cd > 0) return;
    const d = dd(tg, b), PL = ['wave', 'volley', 'charge', 'throw', 'spin', ...(d < 170 ? ['punch', 'punch'] : [])].filter(p => p !== b.last), pat = b.last = PL[Math.floor(Math.random() * PL.length)];
    if (pat === 'wave') {      // 충격파 3번: 반경 확장, 링에 닿으면 12
      b.busy = 2; b.cd = 1;
      this.sfxAdd(0.35, null, { upd: u => { b.hand = SV_EO(u); } });
      this.later(1.4, () => this.sfxAdd(0.4, null, { upd: u => { b.hand = 1 - u; } }));
      for (let k = 0; k < 3; k++) this.later(0.35 + k * 0.35, () => {
        const x = b.x, y = b.y, got = new Set();
        this.sfxAdd(0.9, (c, u) => { c.save(); c.globalAlpha = 1 - u * 0.7; c.strokeStyle = k ? '#ffd24a' : '#fff'; c.lineWidth = 12 * (1 - u) + 3; c.beginPath(); c.arc(x, y, b.r + 360 * u, 0, SV_TAU); c.stroke(); c.restore(); },
          { upd: u => { const r = b.r + 360 * u; for (const p of this.players) if (p.alive && !got.has(p) && Math.abs(Math.hypot(p.x - x, p.y - y) - r) < R + 8) { got.add(p); this.dealDamage(b, p, 12, null); } } });
      });
    }
    if (pat === 'volley') {      // 12발 방사형 발사, 10
      b.busy = 1.4; b.cd = 1;
      for (let i = 0; i < 12; i++) { const a = i / 12 * SV_TAU + (Math.random() - 0.5) * 0.1; this.sProj.push({ x: b.x + Math.cos(a) * b.r, y: b.y + Math.sin(a) * b.r, vx: Math.cos(a) * 480, vy: Math.sin(a) * 480, r: 14, dmg: 10, life: 1.3, src: b }); }
    }
    if (pat === 'charge') {      // 돌진 380: 닿은 사람에게 20
      b.busy = 1.6; b.cd = 1.2; const a = Math.atan2(tg.y - b.y, tg.x - b.x), L = 380, ax = b.x, ay = b.y, hs = new Set();
      this.sfxAdd(0.7, (c, u) => { c.save(); c.translate(ax, ay); c.rotate(a); c.fillStyle = `rgba(255,70,50,${0.12 + 0.25 * u})`; c.fillRect(0, -b.r, L * u, b.r * 2); c.strokeStyle = '#ff6b4a'; c.lineWidth = 3; c.setLineDash([10, 7]); c.strokeRect(0, -b.r, L, b.r * 2); c.restore(); });
      this.later(0.7, () => { if (!b.alive) return; this.sfxAdd(0.3, null, { upd: u => { this.monTo(b, ax + Math.cos(a) * L * SV_EO(u), ay + Math.sin(a) * L * SV_EO(u)); for (const p of this.players) if (p.alive && !hs.has(p) && dd(p, b) < b.r + R) { hs.add(p); this.dealDamage(b, p, 20, null); } } }); });
    }
    if (pat === 'throw') {      // 돌 2개를 던져 찍음 (예고 0.95초), 15
      b.busy = 2.1; b.cd = 0.8; const a = Math.atan2(tg.y - b.y, tg.x - b.x), RR = 80;
      const Q = [-1, 1].map(s => ({ x: tg.x + Math.cos(a + Math.PI / 2) * 75 * s, y: tg.y + Math.sin(a + Math.PI / 2) * 75 * s }));
      for (const q of Q) { this.sDanger.push({ x: q.x, y: q.y, r: RR, end: this.fightT + 0.95 }); this.sfxAdd(0.95, (c, u) => { c.save(); c.strokeStyle = '#ff6b4a'; c.lineWidth = 3; c.setLineDash([9, 6]); c.beginPath(); c.arc(q.x, q.y, RR, 0, SV_TAU); c.stroke(); c.fillStyle = `rgba(255,90,60,${0.1 + 0.25 * u})`; c.beginPath(); c.arc(q.x, q.y, RR * u, 0, SV_TAU); c.fill(); c.restore(); }); }
      this.sfxAdd(0.95, (c, u) => { c.save(); for (let i = 0; i < 2; i++) { const s = i ? 1 : -1, sx = b.x + s * 96, sy = b.y, x = sx + (Q[i].x - sx) * SV_EO(u), y = sy + (Q[i].y - sy) * SV_EO(u) - Math.sin(Math.PI * u) * 90; c.fillStyle = '#8a7f70'; c.strokeStyle = '#3a3020'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, 18, 0, SV_TAU); c.fill(); c.stroke(); } c.restore(); });
      this.later(0.95, () => { for (const q of Q) this.sfxAdd(0.5, (c, u) => { c.save(); c.globalAlpha = 1 - u; c.strokeStyle = '#ffd0a0'; c.lineWidth = 10 * (1 - u) + 2; c.beginPath(); c.arc(q.x, q.y, (RR + 24) * SV_EO(u), 0, SV_TAU); c.stroke(); c.restore(); }); for (const p of this.players) if (p.alive && Q.some(q => dd(p, q) < RR + R)) this.dealDamage(b, p, 15, null); });
    }
    if (pat === 'spin') {      // 돌 2개가 크게 돌아감 (0.5초마다 닿은 사람 12)
      b.busy = 3.4; b.cd = 0.8; const RR = 230, hs = new Map(), a0 = Math.random() * SV_TAU;
      this.sfxAdd(0.6, (c, u) => { c.save(); c.strokeStyle = '#ff6b4a'; c.lineWidth = 3; c.setLineDash([12, 8]); c.beginPath(); c.arc(b.x, b.y, RR, 0, SV_TAU); c.stroke(); c.restore(); });
      this.sfxAdd(3.2, null, { upd: u => {
        const t = u * 3.2, rr = t < 0.6 ? 96 : t < 2.7 ? 96 + (RR - 96) * SV_EO(Math.min(1, (t - 0.6) / 0.5)) : RR - (RR - 96) * SV_EO(Math.min(1, (t - 2.7) / 0.5)), ang = a0 + (t < 0.6 ? 0 : (t - 0.6) * 4.6);
        b.rk = [0, 1].map(i => ({ x: b.x + Math.cos(ang + i * Math.PI) * rr, y: b.y + Math.sin(ang + i * Math.PI) * rr }));
        if (t > 0.6) for (const q of b.rk) for (const p of this.players) if (p.alive && dd(p, q) < 30 + R && !((hs.get(p) || -1) > this.fightT)) { hs.set(p, this.fightT + 0.5); this.dealDamage(b, p, 12, null); }
      }, end: () => { b.rk = null; } });
    }
    if (pat === 'punch') {      // 주먹: 가까이 있을 때만, 예고 0.6초 뒤 반경 90에 15
      b.busy = 1.1; b.cd = 0.6; const a = Math.atan2(tg.y - b.y, tg.x - b.x), x = b.x + Math.cos(a) * 110, y = b.y + Math.sin(a) * 110;
      this.sDanger.push({ x, y, r: 90, end: this.fightT + 0.6 });
      this.sfxAdd(0.6, (c, u) => { c.save(); c.strokeStyle = '#ff6b4a'; c.lineWidth = 3; c.setLineDash([8, 6]); c.beginPath(); c.arc(x, y, 90, 0, SV_TAU); c.stroke(); c.fillStyle = `rgba(255,90,60,${0.1 + 0.25 * u})`; c.beginPath(); c.arc(x, y, 90 * u, 0, SV_TAU); c.fill(); c.restore(); });
      this.sfxAdd(0.6, null, { upd: u => { b.hand = 0.6 * SV_EO(u); }, end: () => { b.hand = 0; } });
      this.later(0.6, () => { this.sfxAdd(0.4, (c, u) => { c.save(); c.globalAlpha = 1 - u; c.strokeStyle = '#ffd0a0'; c.lineWidth = 10 * (1 - u) + 2; c.beginPath(); c.arc(x, y, (110) * SV_EO(u), 0, SV_TAU); c.stroke(); c.restore(); }); for (const p of this.players) if (p.alive && dd(p, { x, y }) < 90 + R) this.dealDamage(b, p, 15, null); });
    }
  }
  sepMons(P) {      // 몬스터끼리, 몬스터와 사람이 겹치지 않게 (보스·포자꽃은 밀리지 않음)
    const M = this.mons.filter(m => m.alive); if (this.boss && this.boss.alive) M.push(this.boss);
    const W8 = m => m.k === 'boss' || m.k === 'flower' ? 0 : m.k === 'golem' ? 0.25 : 1;
    for (let i = 0; i < M.length; i++) {
      for (let j = i + 1; j < M.length; j++) { const a = M[i], b = M[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.01, ov = a.r + b.r - d; if (ov <= 0) continue; const wa = W8(a), wb = W8(b), s = (wa + wb) || 1; a.x -= dx / d * ov * wa / s; a.y -= dy / d * ov * wa / s; b.x += dx / d * ov * wb / s; b.y += dy / d * ov * wb / s; }
      for (const p of P) { const a = M[i], dx = a.x - p.x, dy = a.y - p.y, d = Math.hypot(dx, dy) || 0.01, ov = a.r + R - d; if (ov > 0) { const w = W8(a); a.x += dx / d * ov * w; a.y += dy / d * ov * w; } }
    }
    for (const m of M) this.monTo(m, m.x, m.y);
  }
  stepSurv(dt) {      // 매 틱: 보스 등장 → 구역 → 몬스터 → 보스 → 죽음 → 겹침 → 투사체·구슬·정수·예고
    const P = this.players.filter(p => p.alive), Z = this.zone;
    for (const p of this.players) if (p.sTch > 0) p.sTch -= dt;
    if (this.hs) for (const k of this.hs) {      // 온라인: 증강 고르는 동안에도 게임은 계속, 20초 안에 안 고르면 무작위
      const p = this.players[k];
      if (!p.sPick && p.sQ && p.sQ.length) { const kd = p.sQ.shift(), of = augOffers(p, kd); if (of.length) p.sPick = { kind: kd, offers: of, t: 20 }; }
      else if (p.sPick) { p.sPick.t -= dt; if (p.sPick.t <= 0) this.pickSurv(k, p.sPick.offers[Math.floor(Math.random() * p.sPick.offers.length)]); }
    }
    for (const p of this.players) {      // 웅덩이(둔화) · 풀숲(은신: 가까이 오거나 공격·피격하면 풀림)
      if (!p.alive) continue;
      p.inPond = svIn(SURV_MAP.pond, p.x, p.y, -8); if (p.grRv > 0) p.grRv -= dt;
      const gr = svIn(SURV_MAP.grass, p.x, p.y, -10); p.inGrass = gr;
      if (gr && !(p.grRv > 0) && p.stlI < 0 && !this.players.some(q => q !== p && q.alive && Math.hypot(q.x - p.x, q.y - p.y) < 120)) p.stl = Math.max(p.stl, 0.15);
      else if (p.stl > 0 && p.stlI < 0) p.stl = 0;
    }
    if (!this.boss && this.fightT >= SV_BOSS_T) {
      for (const m of this.mons) if (m.alive) { this.stones.push({ m: { ...m, aggro: null, st: null, rk: m.rk }, t: 0 }); m.alive = false; m.respawn = -1; m.hp = 0; }      // 보스가 나오면 다른 몬스터는 돌로 변했다가 1초 뒤 깨져 사라짐
      const b = this.boss = this.mkMon('boss', SURV_C, SURV_C); b.hx = SURV_C; b.hy = SURV_C; b.cd = 2;
      this.ev.push({ k: 'text', x: SURV_C, y: SURV_C - 200, txt: '고대 수호자 등장!', col: '#ffd24a' });
      this.sfxAdd(0.7, (c, u) => { c.save(); c.strokeStyle = '#ffd24a'; c.lineWidth = 12 * (1 - u) + 2; c.beginPath(); c.arc(b.x, b.y, 260 * SV_EO(u), 0, SV_TAU); c.stroke(); c.restore(); });
    }
    this.stepZone(dt);
    for (const s of this.stones) { s.t += dt; if (s.t >= 1 && !s.done) { s.done = true; this.ev.push({ k: 'shat', x: s.m.x, y: s.m.y, r: s.m.r, mk: s.m.k }); } }
    this.stones = this.stones.filter(s => !s.done);
    const Pm = P.filter(q => !(q.stl > 0));      // 풀숲에 숨은 사람은 몬스터가 알아채지 못함
    for (const m of this.mons) if (m.alive && m.hp <= 0) this.monDie(m);      // 죽음 판정을 먼저 (AI의 회복이 살려내지 않게)
    if (this.boss && this.boss.alive && this.boss.hp <= 0) this.monDie(this.boss);
    for (const m of this.mons) {
      if (!m.alive) { if (!this.boss && m.respawn > 0 && (m.respawn -= dt) <= 0) { m.alive = true; m.hp = m.max; m.x = m.hx; m.y = m.hy; m.aggro = null; m.st = null; m.respawn = -1; } continue; }
      this.monAI(m, dt, Pm);
    }
    if (this.boss && this.boss.alive) { const bb = this.boss; if (bb.fl > 0) bb.fl -= dt; if (bb.rc && (bb.rc.t -= dt) <= 0) bb.rc = null; this.bossAI(bb, dt, Pm); }      // 보스도 맞은 번쩍임·반동이 시간이 지나면 끝남
    this.sepMons(P);
    for (const s of this.sProj) { s.life -= dt; s.x += s.vx * dt; s.y += s.vy * dt; if (Math.hypot(s.x - SURV_C, s.y - SURV_C) > SURV_C) s.life = 0; for (const p of this.players) if (s.life > 0 && p.alive && Math.hypot(p.x - s.x, p.y - s.y) < R + s.r) { this.dealDamage(s.src, p, s.dmg, null); s.life = 0; } }
    this.sProj = this.sProj.filter(s => s.life > 0);
    for (const o of this.sOrb) { o.t += dt; o.x += o.vx * dt; o.y += o.vy * dt; o.vx *= 0.9; o.vy *= 0.9; for (const p of P) if (!o.dead && o.t > 0.6 && p.alive && Math.hypot(o.x - p.x, o.y - p.y) < R + 20) { o.dead = true; this.survGain(p, o.g); break; } }
    this.sOrb = this.sOrb.filter(o => !o.dead);
    this.sEssT += dt; if (this.sEssT >= 20) { this.sEssT = 0; if (this.sEss.filter(e => !e.drop && !e.gone).length < 3) { const a = Math.random() * SV_TAU, r = Math.sqrt(Math.random()) * Math.max(0, Z.r - 80); this.sEss.push({ x: SURV_C + Math.cos(a) * r, y: SURV_C + Math.sin(a) * r, t: Math.random() * 3, drop: false, gone: false }); } }
    for (const e of this.sEss) if (!e.gone) for (const p of P) if (p.alive && Math.hypot(e.x - p.x, e.y - p.y) < R + 14) { e.gone = true; const gd = Math.max(0, Math.min(20, p.maxHp - p.hp)); p.hp += gd; this.ev.push({ k: 'heal', to: p.idx, d: Math.round(gd), src: 'ess', fx: e.x, fy: e.y }); break; }
    this.sEss = this.sEss.filter(e => !e.gone);
    this.sDanger = this.sDanger.filter(z => z.end > this.fightT);
    const done = [];
    for (const s of this.sfx) { s.t += dt; if (s.upd) s.upd(Math.min(1, s.t / s.d)); if (s.t >= s.d) done.push(s); }
    this.sfx = this.sfx.filter(s => s.t < s.d);
    for (const s of done) if (s.end) s.end();
  }
  survDeaths() {      // 쓰러진 사람: 나를 잡은 사람이 체력 40 흡수, 가진 증강 절반(반올림)과 궁극기를 구슬로 떨굼
    for (const p of this.players) {
      if (p.alive || p.sDead) continue;
      p.sDead = true;
      const k = p.lastBy;
      if (k && !k.mon && k.alive) { const gd = Math.max(0, Math.min(40, k.maxHp - k.hp)); k.hp += gd; this.ev.push({ k: 'heal', to: k.idx, d: Math.round(gd), src: 'kill', fx: p.x, fy: p.y }); }
      const A = p.aug || {}, sN = (p.augExtra || []).length, n0 = sN + ((p.skList || []).length || (A.skill ? 1 : 0)), n = Math.round(n0 / 2), gs = [];
      for (let i = 0; i < n; i++) gs.push(Math.random() * n0 < sN ? 'stat' : 'skill');
      if (A.ult) gs.push('ult');
      if (!gs.length) gs.push('stat');
      gs.forEach((g, i) => { const a = i / gs.length * SV_TAU + 0.4; this.sOrb.push({ x: p.x, y: p.y, vx: Math.cos(a) * 200, vy: Math.sin(a) * 200, g, t: 0 }); });
      this.ev.push({ k: 'text', x: p.x, y: p.y - 40, txt: p.ch.name + ' 쓰러짐', col: '#ffffff' });
    }
  }
  survGain(p, g) {      // 구슬: 스탯은 쌓이고(최대 6개), 스킬·궁극기는 하나씩 교체. 사람은 3개 중 고르고, 컴퓨터는 무작위
    const kind = g === 'stat' ? 'stat' : g === 'skill' ? 'skill' : 'ult';
    if (kind === 'stat' && (p.augExtra || []).length >= 6) return;
    if (this.hs ? this.hs.has(p.idx) : (this.human0 && !this.remote && p.idx === 0)) { (p.sQ || (p.sQ = [])).push(kind); return; }      // 고르는 화면은 stepSurv에서 차례로 띄움
    const L = augOffers(p, kind), id = L[Math.floor(Math.random() * L.length)];
    if (id) this.survApply(p, kind, id);
  }
  survApply(p, kind, id) {      // 증강 적용 + 증강 하나마다 최대체력 증가 (스탯 10 · 스킬 15 · 궁극기 25)
    if (!p.aug) p.aug = {};
    if (kind === 'stat') p.augExtra = (p.augExtra || []).concat(id); else if (kind === 'skill') { p.aug.skill = id; p.skList = (p.skList || []).concat(id); } else p.aug.ult = id;
    p.svHp = (p.svHp || 0) + SV_HPUP[kind];
    augChar(p);
    const nm = p.ch.hp + (p.carryHp || 0) + p.svHp; p.hp = Math.min(nm, p.hp + Math.max(0, nm - p.maxHp)); p.maxHp = nm;      // 늘어난 최대체력만큼 현재 체력도 채움
    const info = augInfo(id); this.ev.push({ k: 'text', x: p.x, y: p.y - 64, txt: '✨ ' + ((info && info.name) || id), col: '#ffd24a' }, { k: 'text', x: p.x, y: p.y - 84, txt: '최대 체력 +' + SV_HPUP[kind], col: '#6bf0b0' });
  }
  pickSurv(k, id) { const p = this.players[k]; if (p && p.sPick && p.sPick.offers.includes(id)) { this.survApply(p, p.sPick.kind, id); p.sPick = null; } }
  stepSurvBots(dt) {      // 사람 자리도 컴퓨터: 구역·보스·위험 피하기·정수·구슬·몬스터 사냥은 여기서, 나머지 싸움은 엔진 AI가 함
    for (const p of this.players) { if (!p.alive || this.isHuman(p)) continue; if (!this.survOverride(p, dt)) this.ai(p, dt); }      // human0: 0번은 사람이 직접 조작
  }
  survOverride(p, dt) {      // 생존 우선: 구역 > 위험 피하기 > 쫓아오는 몬스터 받아치기(체력 낮으면 도망) > 보스 거리·후반 보스 사냥 > 정수·구슬 > 사람 피하기 > 몬스터 사냥 > 떠돌기
    const Z = this.zone, f = p.hp / p.maxHp, D = v => Math.hypot(v.x - p.x, v.y - p.y);
    const nz = SV_ZS[Z.st + 1], frz = this.boss && this.boss.alive;
    const safeR = Math.min(Z.r, nz && nz[0] - Z.zt < 10 && !frz ? nz[1] : 1e9);      // 곧 줄어들 구역까지 미리 생각함
    if (Math.hypot(p.x - Z.x, p.y - Z.y) > safeR - 90) { this.survGo(p, Z.x, Z.y); return true; }
    const hz = this.sDanger.find(z => z.end > this.fightT && Math.hypot(p.x - z.x, p.y - z.y) < z.r + R + 8);
    if (hz) { this.survAway(p, hz, 1.1); return true; }
    { const dg = this.survDodge(p); if (dg) return true; }      // 날아오는 투사체 옆으로 피함
    const b = this.boss, bossLate = this.fightT > SV_BOSS_T + 30;
    const chase = this.mons.find(v => v.alive && v.aggro === p && D(v) < 260);      // 나를 쫓아오는 몬스터
    if (chase) { if (f < 0.35) { this.survAway(p, chase); return true; } this.survAttack(p, chase); return true; }
    const fl = this.mons.find(v => v.alive && v.k === 'flower' && D(v) < 400 && f < 0.75);      // 포자꽃 사정거리는 피함
    if (fl && f < 0.75) { this.survAway(p, fl); return true; }
    if (b && b.alive) {
      if (bossLate && f >= 0.5 && Math.hypot(b.x - Z.x, b.y - Z.y) <= safeR - 60) { this.survAttack(p, b); return true; }      // 후반: 건강한 사람이 보스 사냥
      if (D(b) < Math.min(560, Math.max(260, safeR * 0.75))) { this.survAway(p, b); return true; }
    }
    if (f < 0.95) { const e = this.sEss.filter(e => !e.gone && Math.hypot(e.x - Z.x, e.y - Z.y) < safeR - 60).sort((a, c) => D(a) - D(c))[0]; if (e && D(e) < (f < 0.7 ? 1100 : 600)) { this.survGo(p, e.x, e.y); return true; } }      // 정수(회복 수정): 조금만 다쳐도 챙김
    const spd = p.ch.speed || 200, o = this.sOrb.filter(q => q.t > D(q) / spd + 0.6 && D(q) < 1000 && Math.hypot(q.x - Z.x, q.y - Z.y) < safeR - 40).sort((a, c) => D(a) - D(c))[0];      // 증강 구슬은 멀리 있어도 시간 안에 닿으면 주우러 감
    if (o) { this.survGo(p, o.x, o.y); return true; }
    const near = this.players.filter(v => v !== p && v.alive && D(v) < 320);      // 나보다 센 사람은 피함
    const scary = near.find(v => f < 0.4 || v.hp > p.hp + 50);      // 많이 다쳤거나 훨씬 센 사람만 피함
    if (scary) { if (f < 0.4 && p.hp < scary.hp) { this.survPanic(p, scary); } this.survAway(p, scary); return true; }
    const foe = this.players.filter(v => v !== p && v.alive && D(v) < 420 && !(v.stl > 0 && v.stlI < 0)).sort((a, c) => D(a) - D(c))[0];
    if (foe && f >= 0.5 && this.fightT > 35) return false;      // 가까운 사람과는 엔진 AI가 제대로 싸움 (스킬·궁극기·회피 포함)
    if (f >= 0.5) {      // 몬스터 사냥 (가장 가까운 것)
      let tg = null, bd = Infinity;
      for (const v of this.mons) { if (!v.alive || Math.hypot(v.x - Z.x, v.y - Z.y) > safeR - 60) continue; const cost = D(v) + 380 * this.players.filter(q => q !== p && q.alive && Math.hypot(q.x - v.x, q.y - v.y) < 260).length; if (cost < bd) { bd = cost; tg = v; } }      // 이미 다른 사람이 싸우는 몬스터는 피함
      if (tg && D(tg) < 420 && bd < 700) { this.survAttack(p, tg); return true; }
    }
    if (!p.wTx || Math.hypot(p.wTx - p.x, p.wTy - p.y) < 14 || Math.hypot(p.wTx - Z.x, p.wTy - Z.y) > safeR * 0.7) { const a = p.idx / 8 * SV_TAU + (Math.random() - 0.5) * 1.1, r = safeR * (0.25 + Math.random() * 0.4); p.wTx = Z.x + Math.cos(a) * r; p.wTy = Z.y + Math.sin(a) * r; }      // 각자 자기 방향으로 흩어져 떠돎
    this.survGo(p, p.wTx, p.wTy); return true;      // 할 일이 없으면 구역 안을 떠돎
  }
  survDodge(p) {      // 다른 사람의 투사체가 나한테 날아오면 옆으로 한 걸음 비킴
    let best = null, bt = 1e9;
    for (const b of this.bullets) {
      if (b.owner === p.idx || !b.vx && !b.vy) continue;
      const rx = p.x - b.x, ry = p.y - b.y, sp = Math.hypot(b.vx, b.vy) || 1, t = (rx * b.vx + ry * b.vy) / (sp * sp);
      if (t < 0.02 || t > 0.45) continue;
      const cx = b.x + b.vx * t - p.x, cy = b.y + b.vy * t - p.y; if (Math.hypot(cx, cy) > b.r + R + 14) continue;
      if (t < bt) { bt = t; best = { b, cx, cy, sp }; }
    }
    if (!best) {
      let tl = null;
      for (const f of this.fx) {      // 예고선(강타·돌진 등)
        if (f.k !== 'tele' || f.life <= 0 || f.life > 0.9) continue; if (this.players.some(q => q === p && Math.hypot(f.x - q.x, f.y - q.y) < 40)) continue;
        const c = Math.cos(f.a), sn = Math.sin(f.a), rx = p.x - f.x, ry = p.y - f.y, al = rx * c + ry * sn, pe = -rx * sn + ry * c;
        if (al >= -R && al <= f.len + R && Math.abs(pe) <= f.w / 2 + R + 8) { const sd = pe >= 0 ? 1 : -1; tl = { mx: -sn * sd, my: c * sd }; break; }
      }
      if (!tl) { const ch = this.players.find(q => q !== p && q.alive && q.charge && Math.hypot(q.x - p.x, q.y - p.y) < 380); if (ch) { const dx = p.x - ch.x, dy = p.y - ch.y, l = Math.hypot(dx, dy) || 1; tl = { mx: -dy / l, my: dx / l }; } }
      if (!tl) return false;
      p.inp = { mx: tl.mx, my: tl.my }; this.wallSteer(p);
      if (p.dashCd <= 0 && p.stun <= 0 && Math.random() < 0.05) p.want.dash = 1;      // 매 프레임 판정이라 낮은 확률로도 곧 대시함
      return true;
    }
    const nx = -best.b.vy / best.sp, ny = best.b.vx / best.sp, sg = (best.cx * nx + best.cy * ny) > 0 ? -1 : 1;      // 탄이 지나갈 선의 반대쪽 옆으로
    p.inp = { mx: nx * sg, my: ny * sg }; this.wallSteer(p);
    if (bt < 0.2 && p.dashCd <= 0 && p.stun <= 0 && p.want) p.want.dash = 1;
    return true;
  }
  survPanic(p, t) {      // 크게 다쳤을 때는 방어·도주 스킬도 씀
    const W = p.want, ang = Math.atan2(t.y - p.y, t.x - p.x);
    for (let i = 0; i < 3; i++) { if (W.sk[i]) break; const sk = skOf(p, i), u = (sk.ai || {}).use; if (!sk || !['defend', 'block', 'escape'].includes(u)) continue; if (p.skCd[i] > 0 && !this.skFree(p, i)) continue; if (!this.canUse(p, i, ang)) continue; W.sk[i] = 1; W.angs[i] = ang; W.dists[i] = 0.5; break; }
  }
  survCast(p, t, d, ang) {      // 싸울 때 쓸 수 있는 스킬·궁극기를 엔진의 want로 넘김 (방어·도주형 스킬은 제외)
    const W = p.want;
    for (let i = 0; i < 3; i++) {
      if (W.sk[i]) break;
      const sk = skOf(p, i), u = (sk.ai || {}).use;
      if (!sk || ['defend', 'block', 'escape'].includes(u) || d > 340) continue;
      if (p.skCd[i] > 0 && !this.skFree(p, i)) continue;
      if (!this.canUse(p, i, ang)) continue;
      W.sk[i] = 1; W.angs[i] = ang; W.dists[i] = Math.min(1, d / 340); break;
    }
    if (!W.sk[3] && p.ch.ult && d <= 420 && this.ultState(p)[0]) { W.sk[3] = 1; W.angs[3] = ang; }
  }
  survAttack(p, t) {      // t에게 다가가서 평타 (닿을 거리 안이면 때림), 스킬·궁극기도 함께
    const A = atkOf(p), reach = A.type === 'melee' ? A.range + t.r : 280, d = Math.hypot(t.x - p.x, t.y - p.y);
    this.survCast(p, t, d, Math.atan2(t.y - p.y, t.x - p.x));
    if (A.type !== 'melee' && d < 170 && d > 1 && !(t.k === 'golem')) { p.aim = Math.atan2(t.y - p.y, t.x - p.x); const sx = -(t.y - p.y) / d, sy = (t.x - p.x) / d, sg = p.idx % 2 ? 1 : -1; p.inp = { mx: -(t.x - p.x) / d * 0.8 + sx * sg * 0.5, my: -(t.y - p.y) / d * 0.8 + sy * sg * 0.5 }; this.wallSteer(p); if (p.atkCd <= 0) this.basicAttack(p); return; }      // 원거리는 가까워지면 물러나며 쏨
    if (d > reach) this.survGo(p, t.x, t.y);
    else {      // 때리는 동안 가만히 서 있지 않고 옆으로 조금씩 움직임
      const ang = Math.atan2(t.y - p.y, t.x - p.x), sg = Math.floor(this.fightT / 1.3 + p.idx) % 2 ? 1 : -1, k = A.type === 'melee' ? 0.45 : 0.8;
      p.aim = ang; p.inp = { mx: -Math.sin(ang) * sg * k, my: Math.cos(ang) * sg * k }; this.wallSteer(p); if (p.atkCd <= 0) this.basicAttack(p);
    }
  }
  survGo(p, x, y) {      // 목표로 이동: 다른 사람과 너무 붙지 않게 살짝 밀어내고, 벽을 돌아감
    let dx = x - p.x, dy = y - p.y; const l = Math.hypot(dx, dy);
    if (l <= 4) { p.inp = { mx: 0, my: 0 }; return; }
    dx /= l; dy /= l;
    if (l > 140) for (const q of this.players) { if (q === p || !q.alive) continue; const ex = p.x - q.x, ey = p.y - q.y, d = Math.hypot(ex, ey); if (d < 280 && d > 1) { const w = (1 - d / 280) * 0.7; dx += ex / d * w; dy += ey / d * w; } }
    const m = Math.hypot(dx, dy) || 1; p.inp = { mx: dx / m, my: dy / m }; this.wallSteer(p);
  }
  wallSteer(p) {      // 앞이 벽이면 옆으로 돌아감
    const WL = this.walls; if (!WL.length) return; const a0 = Math.atan2(p.inp.my, p.inp.mx);
    const blocked = a => { for (const d of [40, 80]) { const x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d; for (const w of WL) if (wallDist(w, x, y) < R + 6) return true; } return false; };
    if (!blocked(a0)) return;
    const s0 = p.wsd || (p.wsd = Math.random() < 0.5 ? 1 : -1);
    for (const k of [0.6, 1.2, 1.8, 2.4]) for (const sg of [s0, -s0]) { const a = a0 + sg * k; if (!blocked(a)) { p.inp = { mx: Math.cos(a), my: Math.sin(a) }; if (sg !== s0) p.wsd = sg; return; } }
  }
  survAway(p, v, k = 1) { const dx = p.x - v.x, dy = p.y - v.y, l = Math.hypot(dx, dy) || 1; this.survGo(p, p.x + dx / l * 200 * k, p.y + dy / l * 200 * k); }

  stepFight(dt) {
    if (this.remote) for (const p of this.players) { const H2 = p.posH || (p.posH = []); H2.push([this.fightT, p.x, p.y]); while (H2.length && this.fightT - H2[0][0] > 0.3) H2.shift(); }      // 최근 0.3초 위치(근접 평타 지연 보정)
    const P = this.players;
    if (this.surv) this.stepSurvBots(dt);
    else { if (!this.remote && !this.quad && !this.practice) this.ai(P[1], dt); if (this.auto0) this.ai(P[0], dt);  if (this.aiSeats) for (const k of this.aiSeats) if (P[k] && P[k].alive) this.ai(P[k], dt); }
    this.stepTq(dt); this.stepZones(dt); this.stepPools(dt); this.stepMapFx(dt);
    this.stepPWalls(dt);
    for (const p of P) this.stepPlayer(p, dt);
    this.stepMinions(dt);
    for (const p of P) if (p.orbSk >= 0) {      // 추적 구슬 쿨타임: 구슬이 모두 사라진 뒤부터 돎 (남아 있는 동안은 남은 수명만큼 더해 둠)
      const i = p.orbSk, orbs = this.minions.filter(m => m.owner === p.idx && m.kind === 'orb' && m.hp > 0), cd = p.ch.skills[i].cd;
      if (!orbs.length) { p.skCd[i] = cd; p.orbSk = -1; } else p.skCd[i] = cd + Math.max(...orbs.map(m => Math.max(0, m.life)));
    }
    this.stepBullets(dt);
    if (this.surv) this.stepSurv(dt);      // 서바이벌: 몬스터·보스·안전 구역·정수·구슬
    for (const p of P) if (p.hp <= 0 && p.alive && p.ch.revive && !p.revUsed) this.revive(p);      // 부활(천사 궁극기)
    for (const p of P) if (p.hp <= 0) p.alive = false;
    if (this.surv) {      // 서바이벌: 쓰러진 순서대로 등수(남은 사람 수 + 1). 한 명만 남으면 끝
      this.survDeaths();
      const left = P.filter(p => p.alive).length;
      const fresh = P.filter(p => !p.alive && p.place == null); fresh.forEach((p, i) => { p.place = left + 1 + i; });      // 같은 틱에 쓰러지면 등수를 나눠 줌
      if (left <= 1) {
        const win = P.find(p => p.alive) || null;
        if (win) win.place = 1;
        this.matchWinner = win ? win.idx : -1; this.res = { w: this.matchWinner }; this.ph = 'over'; this.timer = 0;
        this.pools = []; this.bullets = []; this.minions = [];
      }
      return;
    }
    const a0 = P.some(p => p.team === 0 && p.alive), a1 = P.some(p => p.team === 1 && p.alive);      // 한 팀이 모두 쓰러지면 라운드 종료
    if (!a0 || !a1) {
      let w = -1; if (a0 && !a1) w = 0; else if (a1 && !a0) w = 1;
      if (w >= 0) this.score[w]++;
      this.res = { w }; this.ph = 'end'; this.timer = ROUNDEND_TIME;
      this.pools = this.pools.filter(z => z.kind !== 'trap'); for (const f of this.fx) if (f.k === 'trap') f.life = 0;      // 라운드가 끝나면 닌자 덫도 바로 사라짐
    }
  }

  tpBehind(o, t, b) {
    const sp = Math.hypot(b.vx, b.vy) || 1, d = 2 * R + 4;
    this.fx.push({ k: 'ring', x: o.x, y: o.y, r: 30, life: 0.25, max: 0.25, col: o.ch.color });
    o.x = clamp(t.x + b.vx / sp * d, R, W - R); o.y = clamp(t.y + b.vy / sp * d, R, H - R);
    for (const w of WALLS) resolveCircleRect(o, R, w);
    o.x = clamp(o.x, R, W - R); o.y = clamp(o.y, R, H - R);
    this.fx.push({ k: 'ring', x: o.x, y: o.y, r: 30, life: 0.25, max: 0.25, col: o.ch.color });
  }
  stepBullets(dt) {
    for (const b of this.bullets) {
      b.life -= dt; let dead = false, boom = false;
      const ownP = this.players[b.owner], FO = this.foes(ownP);
      let tg = null, td = 1e9;      // 유도: 가장 가까운 적(상대 본체 또는 소환물)을 향함
      if (b.hom) {
        for (const t of FO) if (t.alive && !(t.stl > 0)) { const dd = Math.hypot(t.x - b.x, t.y - b.y); if (dd < td) { td = dd; tg = t; } }
        for (const m of this.minions) if (this.players[m.owner].team !== ownP.team && m.hp > 0) { const dd = Math.hypot(m.x - b.x, m.y - b.y); if (dd < td) { td = dd; tg = m; } }
      }
      if (tg) {      // 서서히 방향을 틂(벽은 못 돌아감)
        const sp0 = Math.hypot(b.vx, b.vy) || 1, cur = Math.atan2(b.vy, b.vx), da = normAng(Math.atan2(tg.y - b.y, tg.x - b.x) - cur), na = cur + clamp(da, -b.hom * dt, b.hom * dt);
        b.vx = Math.cos(na) * sp0; b.vy = Math.sin(na) * sp0;
      }
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.life <= 0) { dead = true; boom = b.aoe > 0; }
      else if (b.wp ? (b.x < 0 || b.x > W || b.y < 0 || b.y > H) : (b.x < b.r || b.x > W - b.r || b.y < b.r || b.y > H - b.r)) { dead = true; boom = b.aoe > 0; }
      for (const t of FO) {
        if (!dead && t.cnt && inTri(t.cnt, t, b.x, b.y, b.r)) {      // 반격: 삼각형 안으로 들어온 투사체를 막음
          dead = true; this.blockedBy(t);
        }
        if (!dead && t.guard) {      // 가로베기 같은 막기: 부채꼴 안으로 들어온 투사체는 사라짐
          const gx = b.x - t.x, gy = b.y - t.y;
          if (Math.hypot(gx, gy) <= t.guard.r + b.r && Math.abs(normAng(Math.atan2(gy, gx) - t.guard.a)) <= t.guard.arc / 2) {
            dead = true; this.fx.push({ k: 'ring', x: b.x, y: b.y, r: 20, life: 0.2, max: 0.2, col: '#ffffff' });
            if (t.ch.counterBonus) { t.cBonus = (t.cBonus || 0) + t.ch.counterBonus; this.ev.push({ k: 'text', x: t.x, y: t.y - 58, txt: '반격 +' + t.cBonus, col: '#ffd24a' }); }      // 반격(전사): 막을 때마다 다음 피해 +5
          }
        }
      }
      if (!dead && !b.pierce && !b.wp) for (const w of WALLS) { if (b.pass && w.own === b.owner) continue; if (resolveCircleRect(b, b.r, w)) { dead = true; boom = b.aoe > 0; break; } }
      if (!dead) for (const t of FO) {
        if (dead) break;
        if (t.alive && t.dashT <= 0 && t.inv <= 0 && !((b.pierce || b.torn || b.carry) && b.hs && b.hs.has(t.idx)) && !(t.stl > 0 && b.basic)) {      // 은신 중엔 기본공격 투사체에 맞지 않음
          const dx = t.x - b.x, dy = t.y - b.y, rr = (t.mon ? t.r : R) + b.r;
          let touch;
          if (b.carry) { const sp = Math.hypot(b.vx, b.vy) || 1, ux = b.vx / sp, uy = b.vy / sp, al = dx * ux + dy * uy, pe = Math.abs(-dx * uy + dy * ux); touch = al <= 10 + R && al >= -130 && pe <= b.r + R; }      // 밀물: 파도 앞의 하얀 선에 닿았을 때부터 (몸통 사각형 안)
          else touch = dx * dx + dy * dy < rr * rr;
          if (touch) {
            if (b.torn) { if (t.cnt) { dead = true; this.blockedBy(t); } else { this.tornPull(b, t); (b.hs || (b.hs = new Set())).add(t.idx); } continue; }
            const ok = this.dealDamage(ownP, t, b.dmg, b); b.hit = true; (b.hs || (b.hs = new Set())).add(t.idx);      // 직격 피해 (관통탄은 한 사람당 1번)
            if (ok && b.basic && ownP.ch.stackMax) ownP.hits = Math.min(ownP.ch.stackMax, ownP.hits + 1);      // 천사 평타 적중 스택
            if (ok && b.hom) { const o = ownP; if (o.ch.advent && !o.adv) o.hits = Math.min(o.ch.advent.hits, o.hits + 1); }      // 소환사 평타 적중 게이지
            if (ok && (b.push || b.pull)) this.knock(ownP, t, b);      // 밀물: 진행 방향으로 밀어냄 / 썰물: 내 쪽으로 끌어당김
            if (ok && b.tp) this.tpBehind(ownP, t, b);      // 단검투척: 맞힌 적의 바로 뒤로 순간이동
            if (ok && b.recyc) { const k0 = 0, cd0 = ownP.ch.skills[k0].cd; ownP.skCd[k0] = Math.max(0, ownP.skCd[k0] - cd0 / 2); this.ev.push({ k: 'text', x: ownP.x, y: ownP.y - 50, txt: '쿨타임 절반 회복', col: '#ffd24a' }); }      // 재활용
            if (b.aoe > 0) { dead = true; this.explode(b, true); }               // 폭발은 모양만, 추가 피해 없음
            else if (!b.pierce && !b.carry) dead = true;
          }
        }
      }
      if (!dead && !b.carry) for (const m of this.minions) {      // 상대 소환물(용·구슬)도 맞을 수 있음 (밀물 파도는 소환물을 그냥 통과)
        if (this.players[m.owner].team === ownP.team || m.hp <= 0 || (b.pierce && b.hm && b.hm.has(m.id))) continue;
        const dx = m.x - b.x, dy = m.y - b.y, rr = m.r + b.r;
        if (dx * dx + dy * dy < rr * rr) {
          this.hurtMinion(m, b.dmg);
          if (b.pierce) { (b.hm || (b.hm = new Set())).add(m.id); }
          else { dead = true; if (b.aoe > 0) { boom = false; this.explode(b, false); } break; }
        }
      }
      if (boom) this.explode(b);
      if (dead) { b.dead = true; if (b.torn) this.makeTornado(ownP, b.x, b.y, b.torn, b.hs && b.hs.size ? b.torn.hitDelay : b.torn.delay); if (b.pull && !b.pulled) this.fx.push({ k: 'tether', x: b.x, y: b.y, follow: ownP.idx, len: 9999, w: 0, life: 0.25, max: 0.25, col: '#7fd3ff' }); }
    }
    this.bullets = this.bullets.filter(b => !b.dead);
  }
}

export { Game, CHARS, CHAR_ORDER, W, H, MAPS, MAP_ORDER, resolveCircleRect };
export const BUILD = 116;
