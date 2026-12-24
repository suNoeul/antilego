// 단위 사전. build/build.mjs 가 web/data/lab/units/dict.json 으로 옮긴다.
//   name: 화면에 적는 이름. 본문이 다른 말로 옮긴 곳("석", "근")에서는 "원문은 …"으로 알려 준다
//   kind: length | area | weight | volume | wage(돈) | hour(시각) | span(시간의 길이) | word(크기를 셈하지 않는 말)
//   lo·hi: 한 단위의 크기 범위. 길이 m, 넓이 m²(m2), 무게 g, 들이 L, 돈은 품꾼의 하루 품삯(=1)
//   digits: 유효 숫자(기본 2). 자료들이 거의 같은 값을 대는 단위만 3
//   value: 셈하지 않고 그대로 보여 줄 말
//   text: 한두 문장. 성경 안의 근거가 있으면 절을 함께 적는다
//   says: 이 단위를 옮긴 우리말("석", "근"). 풀이에 "석은 고르를 옮긴 말입니다"라고 적는다
//   orig: 본문의 수가 원문의 수와 다른 우리말("리", "간"). 풀이에 "원문은 60 스다디온입니다"라고 적고 원문의 수로 셈한다
//   one: "한 규빗은" 대신 쓸 말. bare: "한 규빗은 약 …입니다"를 덧붙이지 않는다. about: 돈의 값이 어림이면 "쯤"을 붙인다
//   src: SOURCES 의 이름. why: 범위를 정한 까닭(RESULT.md 에만 쓴다)
// 범위는 참고한 자료의 가장 작은 값과 가장 큰 값이다. 한 값으로 못 박지 않는다.

const IN = 0.0254, GR = 0.06479891;                 // 인치 → m, 그레인 → g
const r = (x, d = 3) => Number(x.toPrecision(d));

export const SOURCES = {
  isbe: { label: 'ISBE(1915)', full: 'International Standard Bible Encyclopedia, ed. James Orr, 1915', license: '저작권 만료', url: 'https://www.internationalstandardbible.com/' },
  easton: { label: 'Easton(1897)', full: "Easton's Bible Dictionary, 3rd ed., 1897", license: '저작권 만료', url: 'https://www.biblestudytools.com/dictionaries/eastons-bible-dictionary/' },
  mcs: { label: 'McClintock·Strong', full: 'Cyclopædia of Biblical, Theological and Ecclesiastical Literature, McClintock & Strong, 1867–1887', license: '저작권 만료', url: 'https://www.biblicalcyclopedia.com/' },
  bsb: { label: 'BSB 각주', full: 'Berean Standard Bible 본문 각주(eBible.org USFX)', license: 'CC0(퍼블릭 도메인)', url: 'https://ebible.org/engbsb/' },
  bible: { label: '성경 본문', full: '풀이에 적은 절', license: '', url: '' },
};

const CUBIT = [r(17.6 * IN), r(20.6 * IN)];          // 0.447 ~ 0.523
const LONG = [CUBIT[1], 0.533];
const SHEKEL = [r(160 * GR), r(224 * GR)];           // 10.4 ~ 14.5
const BATH = [22, 40];
const times = ([lo, hi], n) => ({ lo: r(lo * n), hi: r(hi * n) });

export const UNITS = {
  // ── 길이 ──
  cubit: { says: ['자'], orig: ['간'], name: '규빗', kind: 'length', lo: CUBIT[0], hi: CUBIT[1], text: '팔꿈치에서 가운뎃손가락 끝까지의 길이입니다.', src: ['isbe', 'bsb'],
    why: 'ISBE의 보통 규빗 17.6인치와 긴 규빗 20.6인치. 어느 규빗인지 밝히지 않은 곳이 많아 둘을 범위로 잡았다. BSB 각주는 45.7cm이다' },
  cubitLong: { says: ['척'], name: '긴 규빗', one: '긴 규빗은', kind: 'length', lo: LONG[0], hi: LONG[1], text: '보통 규빗에 손바닥 넓이를 더한 길이입니다(겔 40:5).', src: ['isbe', 'bsb', 'bible'],
    why: 'ISBE의 긴 규빗 20.6인치와 BSB 각주의 53.3cm. BSB는 에스겔 40~48장의 기본 단위가 긴 규빗이라고 적는다' },
  span: { name: '뼘', kind: 'length', ...times(CUBIT, 1 / 2), text: '손을 폈을 때 엄지 끝에서 새끼손가락 끝까지로, 반 규빗입니다.', src: ['isbe', 'bsb'], why: 'ISBE: 반 규빗, 약 9인치. BSB 각주는 22.9cm이다' },
  handbreadth: { name: '손바닥 넓이', kind: 'length', lo: 0.074, hi: 0.076, text: '네 손가락을 나란히 붙인 너비입니다.', src: ['isbe', 'bsb'], why: 'ISBE: 네 손가락, 약 3인치. BSB 각주는 7.4cm이다' },
  finger: { name: '손가락 너비', kind: 'length', lo: 0.0185, hi: 0.019, text: '네 손가락을 나란히 붙인 두께로, 손바닥 넓이와 같습니다.', bare: true, src: ['isbe', 'bsb'], why: '손바닥 넓이의 4분의 1. 예레미야 52:21에만 나온다' },
  reed: { name: '장대', kind: 'length', ...times(LONG, 6), text: '재는 장대로, 긴 규빗으로 여섯 규빗입니다(겔 40:5).', src: ['isbe', 'bsb', 'bible'], why: '긴 규빗의 6배. BSB 각주는 3.2m이다' },
  fathom: { says: ['길'], name: '오르귀아', kind: 'length', lo: 1.83, hi: 1.85, text: '두 팔을 벌린 길이로, 물 깊이를 재던 단위입니다.', src: ['isbe', 'easton', 'bsb'], why: 'ISBE·Easton: 약 6피트(1.83m). 스다디온의 100분의 1이면 1.85m이다' },
  stadion: { orig: ['리'], name: '스다디온', kind: 'length', lo: 185, hi: 185, digits: 3, text: '그리스의 거리 단위입니다.', src: ['isbe', 'easton', 'bsb'], why: 'ISBE·Easton 606피트 9인치, BSB 각주 모두 185m이다' },
  milion: { orig: ['리'], name: '밀리온', kind: 'length', lo: 1480, hi: 1480, digits: 3, text: '로마의 거리 단위(로마 마일)입니다.', src: ['isbe', 'easton', 'bsb'], why: 'ISBE·Easton 1,618야드, BSB 각주 1,480m이다' },
  sabbathWay: { name: '안식일에 가기 알맞은 길', kind: 'length', lo: 900, hi: 1100, text: '안식일에 걸어도 된다고 여기던 거리로, 이천 규빗쯤입니다.', bare: true, src: ['isbe', 'easton', 'bsb'], why: 'ISBE 1,000~1,200야드, BSB 각주 914m. 이천 규빗으로 셈한 890~1,050m와도 맞는다' },
  bowshot: { name: '살 한 바탕', kind: 'word', text: '활을 한 번 쏘아 화살이 닿을 만한 거리입니다. 정해진 길이는 없습니다.', src: ['isbe'], why: 'ISBE: 동방에서 거리를 나타내던 흔한 말' },

  // ── 넓이 ──
  yoke: { name: '겨리', kind: 'area', lo: 4047, hi: 4047, text: '소 한 겨리(두 마리)가 하루에 가는 넓이를 1에이커(약 4,000㎡)쯤으로 보고 셈했습니다.', bare: true, src: ['easton', 'mcs', 'bsb'], why: 'Easton: 약 1에이커. KJV·BSB 본문도 에이커로 옮겼다' },

  // ── 무게 ──
  shekel: { name: '세겔', kind: 'weight', lo: SHEKEL[0], hi: SHEKEL[1], text: '무게 단위입니다. 은이나 금을 이 무게로 달아 값을 치렀습니다.', src: ['isbe', 'bsb'],
    why: 'ISBE: 바벨론 가벼운 기준 160그레인(10.4g), 페니키아 기준 224그레인(14.5g). BSB 각주는 11.4g이다' },
  shekelHoly: { name: '성소의 세겔', kind: 'weight', lo: SHEKEL[0], hi: SHEKEL[1], text: '성소에서 기준으로 삼은 세겔로, 이십 게라입니다(출 30:13).', bare: true, src: ['isbe', 'bible'], why: '세겔과 같은 범위. 본문이 이십 게라로 정한다' },
  gerah: { name: '게라', kind: 'weight', ...times(SHEKEL, 1 / 20), text: '가장 작은 무게 단위로, 스무 게라가 한 세겔입니다(출 30:13).', src: ['isbe', 'bible'], why: '세겔의 20분의 1' },
  beka: { name: '베가', kind: 'weight', ...times(SHEKEL, 1 / 2), text: '반 세겔입니다(출 38:26).', src: ['isbe', 'bible'], why: '세겔의 2분의 1. BSB 각주는 5.7g이다' },
  maneh: { name: '마네', kind: 'weight', ...times(SHEKEL, 50), text: '오십 세겔의 무게로 봅니다.', src: ['isbe', 'bsb'], why: '세겔의 50배. BSB 각주는 570g이다' },
  manehEzek: { name: '마네', kind: 'weight', ...times(SHEKEL, 60), text: '이 절은 이십, 이십 오, 십 오 세겔을 더한 육십 세겔을 한 마네로 정합니다.', src: ['bible', 'bsb'], why: '에스겔 45:12의 60세겔. BSB 각주는 683.8g이다' },
  talent: { name: '달란트', kind: 'weight', ...times(SHEKEL, 3000), text: '가장 큰 무게 단위로, 삼천 세겔입니다(출 38:25-26).', src: ['isbe', 'bsb', 'bible'], why: '세겔의 3,000배. ISBE 31.1kg·43.6kg, BSB 각주 34.2kg이다' },
  litra: { says: ['근'], name: '리트라', kind: 'weight', lo: 321, hi: 340, text: '로마의 무게 단위(로마 파운드)입니다.', ko: '우리의 고기나 약재 한 근(600g)보다 가볍습니다.', src: ['isbe', 'mcs', 'bsb'], why: 'ISBE 4,950그레인(321g), McClintock·Strong 337g, BSB 각주 340g이다' },
  daric: { name: '다릭', kind: 'weight', lo: 8.3, hi: 8.4, text: '페르시아 금화입니다. 금화의 무게로 셈한 값입니다.', src: ['easton', 'mcs', 'bsb'], why: 'Easton·McClintock·Strong 약 128그레인(8.3g), BSB 각주 8.4g이다' },

  // ── 들이 ──
  ephah: { name: '에바', kind: 'volume', lo: BATH[0], hi: BATH[1], text: '곡식이나 가루를 되던 단위이자 그릇입니다.', src: ['bsb', 'mcs', 'isbe'],
    why: 'BSB 각주 22L. 요세푸스를 따른 셈은 McClintock·Strong 39.5L, ISBE 약 9갤런(41L)이다. 밧과 들이가 같다(겔 45:11)' },
  omer: { name: '오멜', kind: 'volume', ...times(BATH, 1 / 10), text: '에바의 십분의 일로(출 16:36), 한 사람이 하루에 거둔 만나의 양입니다(출 16:16).', src: ['bsb', 'isbe', 'bible'], why: '에바의 10분의 1. BSB 각주는 2.2L이다' },
  seah: { says: ['말'], name: '스아', kind: 'volume', ...times(BATH, 1 / 3), text: '곡식이나 가루를 되던 단위로, 에바의 삼분의 일입니다.', src: ['bsb', 'easton', 'mcs'], why: '에바의 3분의 1. BSB 각주는 7.3L이다' },
  cab: { name: '갑', kind: 'volume', ...times(BATH, 1 / 18), text: '마른 것을 되던 단위로, 에바의 십팔분의 일입니다.', src: ['easton', 'mcs', 'bsb'], why: '에바의 18분의 1' },
  homer: { name: '호멜', kind: 'volume', ...times(BATH, 10), text: '마른 것을 되던 가장 큰 단위로, 열 에바입니다(겔 45:11).', src: ['bsb', 'isbe', 'bible'], why: '에바의 10배. BSB 각주는 220L이다' },
  cor: { says: ['석'], name: '고르', kind: 'volume', ...times(BATH, 10), text: '호멜과 같은 들이로, 열 밧입니다(겔 45:14).', src: ['bsb', 'isbe', 'bible'], why: '밧의 10배. BSB 각주는 구약 220L, 신약 350L이다' },
  bath: { says: ['말'], name: '밧', kind: 'volume', lo: BATH[0], hi: BATH[1], text: '물이나 기름, 포도주를 되던 단위로, 에바와 들이가 같습니다(겔 45:11).', src: ['bsb', 'mcs', 'isbe'], why: '에바와 같다. BSB 각주는 구약 22L, 신약 33L이다' },
  hin: { name: '힌', kind: 'volume', ...times(BATH, 1 / 6), text: '기름이나 포도주를 되던 단위로, 밧의 육분의 일입니다.', src: ['bsb', 'isbe', 'mcs'], why: '밧의 6분의 1. BSB 각주는 3.7L이다' },
  log: { name: '록', kind: 'volume', ...times(BATH, 1 / 72), text: '기름을 되던 작은 단위로, 힌의 십이분의 일입니다.', src: ['bsb', 'easton', 'mcs'], why: '밧의 72분의 1. BSB 각주는 0.31L이다' },
  choinix: { says: ['되'], name: '코이닉스', kind: 'volume', lo: 0.91, hi: 1.1, text: '한 사람이 하루에 먹는 곡식의 양으로 보던 단위입니다.', src: ['isbe', 'mcs', 'bsb'], why: 'ISBE 약 1쿼트, BSB 각주 0.91L이다' },
  metretes: { says: ['통'], name: '메트레테스', kind: 'volume', lo: 39, hi: 41, text: '물이나 포도주를 되던 그리스의 단위입니다.', src: ['isbe', 'easton', 'bsb'], why: 'ISBE 약 9갤런(41L), BSB 각주 39.4L이다' },
  modios: { says: ['말'], name: '모디오스', kind: 'volume', lo: 8.7, hi: 9.1, digits: 1, text: '곡식을 되는 그릇입니다. 여기서는 등불을 그 그릇으로 덮는다는 뜻입니다.', bare: true, src: ['isbe'], why: 'ISBE: 약 1펙(9.1L)이며, 이 말씀에서는 들이보다 덮는 그릇의 뜻이다' },

  // ── 돈: 하루 품삯을 1로 셈한다. 오늘날의 돈으로 바꾸지 않는다 ──
  denarius: { name: '데나리온', kind: 'wage', lo: 1, hi: 1, text: '로마 은화입니다. 포도원 비유의 품꾼이 하루 품삯으로 받은 돈입니다(마 20:2).', bare: true, src: ['bible', 'isbe', 'mcs'], why: '마태복음 20:2의 하루 품삯' },
  drachma: { name: '드라크마', kind: 'wage', lo: 1, hi: 1, about: true, text: '그리스 은화로, 값이 데나리온과 비슷했습니다.', bare: true, src: ['mcs', 'bsb'], why: 'McClintock·Strong: 신약 때 데나리온과 같은 값. BSB 각주: 하루 품삯쯤' },
  mna: { name: '므나', kind: 'wage', lo: 100, hi: 100, about: true, text: '그리스의 돈으로, 백 드라크마입니다.', src: ['easton', 'mcs', 'bsb'], why: '100드라크마. BSB 각주: 약 100일 품삯' },
  talentMoney: { name: '달란트', kind: 'wage', lo: 20, hi: 20, years: true, about: true, text: '가장 큰 돈의 단위로, 약 육천 데나리온입니다.', src: ['mcs', 'bsb'], why: '60므나 = 6,000드라크마(McClintock·Strong). BSB 각주: 품꾼의 약 20년 품삯' },
  didrachma: { name: '두 드라크마', kind: 'wage', lo: 2, hi: 2, about: true, text: '원문은 두 드라크마로, 해마다 성전에 내던 세금입니다.', bare: true, src: ['isbe', 'mcs', 'bsb'], why: '두 드라크마 = 반 세겔(출 30:13의 성전세)' },
  stater: { name: '스타테르', kind: 'wage', lo: 4, hi: 4, about: true, text: '원문은 네 드라크마짜리 은화 스타테르로, 두 사람의 성전세입니다.', bare: true, src: ['isbe', 'easton', 'bsb'], why: '네 드라크마. 두 사람 몫의 성전세(마 17:24, 27)' },
  assarion: { name: '앗사리온', kind: 'wage', lo: 1 / 16, hi: 1 / 10, text: '로마의 작은 동전입니다.', bare: true, src: ['bsb', 'easton', 'isbe'], why: 'BSB 각주는 데나리온의 16분의 1, Easton·ISBE는 10분의 1이다' },
  kodrantes: { says: ['호리'], name: '고드란트', kind: 'wage', lo: 1 / 64, hi: 1 / 40, text: '로마의 작은 동전으로, 두 렙돈입니다(막 12:42).', bare: true, src: ['bible', 'bsb', 'easton'], why: '앗사리온의 4분의 1. BSB 각주는 데나리온의 64분의 1이다' },
  lepton: { says: ['호리'], name: '렙돈', kind: 'wage', lo: 1 / 128, hi: 1 / 80, text: '가장 작은 동전입니다. 두 렙돈이 한 고드란트입니다(막 12:42).', bare: true, src: ['bible', 'bsb', 'easton'], why: '고드란트의 2분의 1. BSB 각주는 데나리온의 128분의 1이다' },

  // ── 시간 ──
  hour: { name: '시', kind: 'hour', text: '해 뜰 때부터 해 질 때까지를 열둘로 나누어 세던 시각입니다. 철에 따라 조금씩 달랐습니다.', src: ['isbe', 'easton', 'bsb'], why: 'ISBE·Easton: 해 뜰 때부터 세며 여섯째 시가 정오. BSB 각주의 시각과 같다' },
  hourNight: { name: '시', kind: 'hour', night: true, text: '해 질 때부터 해 뜰 때까지를 열둘로 나누어 세던 시각입니다.', src: ['isbe'], why: '사도행전 23:23의 밤 시각' },
  dayHours: { name: '시', kind: 'word', value: '열두 시간', text: '낮의 길이입니다. 해 뜰 때부터 해 질 때까지를 열둘로 나누었습니다.', ko: '열두 시라는 시각이 아닙니다.', src: ['isbe', 'easton'], why: '요한복음 11:9 "낮이 열 두시가 아니냐"' },
  hourSpan: { name: '시', kind: 'span', text: '낮을 열둘로 나눈 하나로, 오늘의 한 시간과 비슷합니다.', src: ['easton'], why: '시각이 아니라 시간의 길이로 쓰인 곳' },
  watch3of1: { name: '초경', kind: 'word', value: '저녁 6시쯤부터 밤 9~10시쯤까지', text: '밤을 나누어 파수를 서던 첫 차례입니다.', src: ['isbe', 'mcs', 'bsb'], why: '구약의 세 차례로 보면 밤 10시까지, BSB 각주는 밤 9시까지이다' },
  watch3of2: { name: '이경', kind: 'word', value: '밤 10시쯤부터 새벽 2시쯤까지', text: '구약 때 밤을 셋으로 나눈 가운데 차례입니다.', ko: '우리 전통의 이경(밤 9~11시)과 다릅니다.', src: ['isbe', 'easton'], why: 'ISBE: 세 차례의 가운데(삿 7:19)' },
  watch4of2: { name: '이경', kind: 'word', value: '밤 9시쯤부터 자정쯤까지', text: '신약 때 밤을 넷으로 나눈 둘째 차례입니다.', ko: '우리 전통의 이경(밤 9~11시)과 다릅니다.', src: ['isbe', 'mcs', 'bsb'], why: 'ISBE: 네 차례. BSB 각주: 밤 9시~새벽 3시(이경과 삼경)' },
  watch4of3: { name: '삼경', kind: 'word', value: '자정쯤부터 새벽 3시쯤까지', text: '신약 때 밤을 넷으로 나눈 셋째 차례입니다.', ko: '우리 전통의 삼경(밤 11시~새벽 1시)과 다릅니다.', src: ['isbe', 'mcs', 'bsb'], why: 'ISBE: 네 차례. BSB 각주: 밤 9시~새벽 3시(이경과 삼경)' },
  watch4of4: { name: '사경', kind: 'word', value: '새벽 3시쯤부터 6시쯤까지', text: '신약 때 밤을 넷으로 나눈 마지막 차례입니다.', ko: '우리 전통의 사경(새벽 1~3시)과 다릅니다.', src: ['isbe', 'mcs', 'bsb'], why: 'ISBE: 네 차례. BSB 각주: 새벽 3~6시' },
  watch: { name: '경점', kind: 'word', value: '서너 시간쯤', text: '밤을 셋이나 넷으로 나누어 파수를 서던 한 차례입니다.', src: ['isbe', 'easton'], why: '밤 열두 시간을 셋이나 넷으로 나눈 길이' },
};

// 절에 따라 덧붙이는 말(dict/forms.mjs 의 note)
export const NOTES = {
  halfday: '반나절에 가는 넓이입니다.',
  deal: '원문은 에바의 10분의 1을 뜻하는 말입니다.',
  johnHour: '요한복음의 시각은 자정이나 정오부터 센 것으로 보는 견해도 있습니다.',
  num35: '히브리어 본문은 일천 규빗이고, 칠십인역은 이천 규빗입니다.',
  ezek40: '히브리어 본문은 육십 규빗이고, 칠십인역은 이십 규빗입니다.',
  shield: '역대하 9:16은 같은 방패를 삼백 세겔로 적어, 여기의 마네를 백 세겔로 보는 견해도 있습니다.',
  goliath: '한 뼘은 반 규빗입니다. 칠십인역과 사해사본에는 네 규빗 한 뼘(약 2~2.4m)으로 적혀 있습니다.',
};
