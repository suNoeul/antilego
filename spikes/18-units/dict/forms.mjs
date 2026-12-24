// 개역한글 본문에서 단위 낱말을 찾는 규칙. 낱말 꼴(re)만으로는 표시하지 않는다.
// 같은 절의 KJV(Strong 번호·영어 낱말)나 BSB(영어 낱말)에 그 원어 단위가 있어야 표시한다(build/survey.mjs).
//   unit:   dict/units.mjs 의 단위 이름. 절마다 원어가 다르면 fixed 에서 바꾼다
//   strong: KJV USFX의 Strong 번호      kjv / bsb: 영어 본문 낱말
//   after:  단위 뒤에 오는 수도 읽는다("데나리온 둘", "다릭 일만")
//   only:   이 절들에서만 찾는다(우리 단위로 옮긴 말처럼 흔한 글자인 경우)
//   books:  이 책들에서만 찾는다        except: 이 절들은 뺀다(이유는 dict/excluded.mjs)
//   strict: 다른 낱말·이름과 글자가 같은 꼴. KJV의 Strong 번호가 반드시 있어야 한다
//   whole:  찾은 글자 전체가 표시 구간이다. 앞뒤의 수를 따로 읽지 않는다
//   bare:   이 절들에서는 앞뒤의 수를 읽지 않는다
//   unitIn: { 책: 단위 } 책에 따라 단위가 다르다(마태복음의 달란트는 돈이다)
//   fixed:  { 절: [{ unit, qty, note }, …] } 그 절에서 나오는 순서대로 단위·수량·덧붙이는 말을 직접 정한다(적은 것만 바꾼다)
//   allow:  { 절: 이유 } 같은 절에 영어 근거가 없어도 받아들이는 곳(문맥이 분명한 곳만, 이유를 적는다)
// 한 글자짜리 꼴은 앞뒤 글자를 좁게 잡아 다른 낱말(여호사밧, 기록, 갇힌 …) 속에서 찾지 않는다.

const NUM = '일이삼사오육륙칠팔구십백천만';
const B = '(?<=^|[\\s,.;:(])';                    // 낱말의 처음
const T = '(?=$|[\\s,.;:)]|[이을를은는과와의에도로씩라니요가인며만]|으로|까지|쯤)'; // 조사·어미가 뒤따르는 낱말 끝

export const FORMS = [
  // ── 길이 ──
  { id: '규빗', unit: 'cubit', re: /규빗(?! 한 뼘)/g, strong: ['H0520', 'H0521', 'G4083'], kjv: /\bcubits?\b/i, bsb: /\bcubits?\b/i, except: ['Judg.3.16'],
    fixed: { 'Num.35.4': [{ note: 'num35' }] } },
  // 한 뼘은 반 규빗이다. 둘을 이어 하나로 셈한다
  { id: '여섯 규빗 한 뼘', unit: 'cubit', re: /여섯 규빗 한 뼘/g, strong: ['H0520', 'H2239'], only: ['1Sam.17.4'], whole: true, fixed: { '1Sam.17.4': [{ qty: 6.5, note: 'goliath' }] } },
  // 에스겔의 척은 한 규빗에 손바닥 넓이를 더한 긴 규빗이다(겔 40:5, 43:13)
  { id: '척', unit: 'cubitLong', re: new RegExp(`(?<=[${NUM}반] ?)척(?![량수])`, 'g'), strong: ['H0520'], kjv: /\bcubits?\b/i, bsb: /\bcubits?\b/i,
    books: ['Ezek'], strict: true, except: ['Ezek.45.2'],
    allow: { 'Ezek.47.4': '47:3의 "일천척"(규빗)을 되풀이한 말이다', 'Ezek.47.5': '47:3의 "일천척"(규빗)을 되풀이한 말이다' },
    fixed: { 'Ezek.40.14': [{ note: 'ezek40' }] } },
  { id: '오십척(겔 45:2)', unit: 'cubitLong', re: /(?<=오십)척/g, strong: ['H0520'], only: ['Ezek.45.2'] },
  { id: '자', unit: 'cubit', re: /(?<=한 )자(?=나 )/g, strong: ['G4083'], only: ['Matt.6.27', 'Luke.12.25'] },
  { id: '간', unit: 'cubit', re: /오십 간(?=쯤)/g, strong: ['G4083'], only: ['John.21.8'], whole: true, fixed: { 'John.21.8': [{ qty: 200 }] } },
  { id: '뼘', unit: 'span', re: /(?<!규빗 한 )뼘/g, strong: ['H2239'], kjv: /\bspan\b/i, bsb: /\bspan\b/i },
  { id: '손바닥 넓이', unit: 'handbreadth', re: /손바닥 ?넓이|손 ?넓이/g, strong: ['H2947', 'H2948'], kjv: /hand ?breadth/i, bsb: /handbreadth/i },
  { id: '사지놓이', unit: 'finger', re: /사지 ?놓이/g, strong: ['H0676'], only: ['Jer.52.21'], whole: true, fixed: { 'Jer.52.21': [{ qty: 4 }] } },
  { id: '장대', unit: 'reed', re: new RegExp(`(?<=[한두세네${NUM}] )장대`, 'g'), strong: ['H7070'], books: ['Ezek'], strict: true },
  { id: '길', unit: 'fathom', re: /(?<=이십 |열다섯 )길(?=이)/g, strong: ['G3712'], only: ['Acts.27.28'] },
  { id: '스다디온', unit: 'stadion', re: /스다디온/g, strong: ['G4712'] },
  // 개역한글의 리 수는 원문의 거리와 같지 않다. 원문의 수로 계산한다
  { id: '리', unit: 'stadion', re: /이십 오리(?= 되는)|십여리(?=쯤)|오리(?=쯤|를)|십리(?=를)/g, strong: ['G4712', 'G3400'],
    only: ['Matt.5.41', 'Luke.24.13', 'John.6.19', 'John.11.18'], whole: true,
    fixed: {
      'Matt.5.41': [{ unit: 'milion', qty: 1 }, { unit: 'milion', qty: 2 }],
      'Luke.24.13': [{ qty: 60 }], 'John.6.19': [{ qty: [25, 30] }], 'John.11.18': [{ qty: 15 }],
    } },
  { id: '안식일에 가기 알맞은 길', unit: 'sabbathWay', re: /안식일에 가기 알맞은 길/g, kjv: /sabbath day[’']s journey/i, bsb: /sabbath day[’']s journey/i, only: ['Acts.1.12'], whole: true },
  { id: '살 한 바탕', unit: 'bowshot', re: /살 한 바탕(?=쯤)/g, kjv: /bowshot/i, bsb: /bowshot/i, only: ['Gen.21.16'], whole: true },

  // ── 넓이 ──
  { id: '반일경', unit: 'yoke', re: /반일경 지단/g, strong: ['H6776'], only: ['1Sam.14.14'], whole: true, fixed: { '1Sam.14.14': [{ qty: 0.5, note: 'halfday' }] } },
  { id: '열흘갈이', unit: 'yoke', re: /열흘갈이/g, strong: ['H6776'], only: ['Isa.5.10'], whole: true, fixed: { 'Isa.5.10': [{ qty: 10 }] } },

  // ── 무게 ──
  { id: '성소의 세겔', unit: 'shekelHoly', re: /성소[의에] 세겔/g, strong: ['H8255'], whole: true },
  { id: '세겔', unit: 'shekel', re: /(?<!성소[의에] )세겔(?:중)?/g, strong: ['H8255', 'H1235', 'G1323', 'G4715'], kjv: /\bshekels?\b/i, bsb: /\bshekels?\b/i,
    fixed: { 'Matt.17.24': [{ unit: 'didrachma', qty: null }, { unit: 'didrachma', qty: null }], 'Matt.17.27': [{ unit: 'stater', qty: null }] } },
  { id: '게라', unit: 'gerah', re: new RegExp(`${B}게라${T}`, 'g'), strong: ['H1626'], strict: true },
  { id: '베가', unit: 'beka', re: new RegExp(`${B}베가${T}`, 'g'), strong: ['H1235'], strict: true },
  { id: '마네', unit: 'maneh', re: new RegExp(`${B}마네${T}`, 'g'), strong: ['H4488'], strict: true,
    fixed: { 'Ezek.45.12': [{ unit: 'manehEzek' }], '1Kgs.10.17': [{ note: 'shield' }] } },
  { id: '달란트', unit: 'talent', re: /달란트/g, strong: ['H3603', 'H3604', 'G5007', 'G5006'], kjv: /\btalents?\b/i, bsb: /\btalents?\b/i,
    unitIn: { Matt: 'talentMoney' } },
  { id: '근', unit: 'litra', re: /(?<=[한백] )근(?=을|쯤)/g, strong: ['G3046'], only: ['John.12.3', 'John.19.39'] },

  // ── 화폐 ──
  { id: '다릭', unit: 'daric', re: /다릭/g, strong: ['H0150', 'H1871'], after: true },
  { id: '드라크마', unit: 'drachma', re: /드라크마/g, strong: ['G1406'] },
  { id: '데나리온', unit: 'denarius', re: /데나리온/g, strong: ['G1220'], after: true },
  { id: '므나', unit: 'mna', re: /므나(?!헴)/g, strong: ['G3414'] },
  { id: '렙돈', unit: 'lepton', re: /렙돈/g, strong: ['G3016'] },
  { id: '고드란트', unit: 'kodrantes', re: /고드란트/g, strong: ['G2835'] },
  { id: '앗사리온', unit: 'assarion', re: /앗사리온/g, strong: ['G0787'], after: true },
  { id: '호리', unit: 'kodrantes', re: /호리(?=라도)/g, strong: ['G2835', 'G3016'], only: ['Matt.5.26', 'Luke.12.59'], whole: true,
    fixed: { 'Luke.12.59': [{ unit: 'lepton' }] } },

  // ── 들이 ──
  { id: '에바', unit: 'ephah', re: new RegExp(`${B}에바(?![다브])`, 'g'), strong: ['H0374', 'H6241'], strict: true,
    bare: ['Zech.5.7'] },                          // "이 에바 가운데에는"의 "이"는 둘이 아니라 가리키는 말이다
  { id: '오멜', unit: 'omer', re: new RegExp(`${B}오멜`, 'g'), strong: ['H6016'], strict: true },
  { id: '호멜', unit: 'homer', re: /호멜/g, strong: ['H2563', 'H3963'], strict: true },
  { id: '고르', unit: 'cor', re: new RegExp(`${B}고르${T}`, 'g'), strong: ['H3734'], strict: true },
  { id: '석', unit: 'cor', re: new RegExp(`(?<=[${NUM}] ?)석${T}`, 'g'), strong: ['H3734', 'G2884'], strict: true,
    only: ['1Kgs.4.22', '1Kgs.5.11', '2Chr.2.10', '2Chr.27.5', 'Luke.16.7'] },
  { id: '스아', unit: 'seah', re: new RegExp(`${B}(?:스아|세아)${T}`, 'g'), strong: ['H5429'], strict: true },
  { id: '말', unit: 'seah', re: new RegExp(`(?<=[${NUM}서] ?)말${T}`, 'g'), strong: ['G4568', 'G0943', 'H1324'], strict: true,
    only: ['Matt.13.33', 'Luke.13.21', 'Luke.16.6', '2Chr.2.10'],
    fixed: { 'Luke.16.6': [{ unit: 'bath' }], '2Chr.2.10': [{ unit: 'bath' }, { unit: 'bath' }] } },
  { id: '말 아래', unit: 'modios', re: /말(?= 아래)/g, strong: ['G3426'], only: ['Matt.5.15', 'Mark.4.21', 'Luke.11.33'], whole: true },
  { id: '갑', unit: 'cab', re: /(?<=사분 일 )갑(?=에)/g, strong: ['H6894'], only: ['2Kgs.6.25'] },
  { id: '힌', unit: 'hin', re: new RegExp(`${B}힌${T}`, 'g'), strong: ['H1969'], strict: true },
  { id: '밧', unit: 'bath', re: new RegExp(`${B}(?:밧|바트)${T}`, 'g'), strong: ['H1324', 'H1325'], strict: true },
  { id: '록', unit: 'log', re: new RegExp(`${B}록${T}`, 'g'), strong: ['H3849'], strict: true },
  { id: '되', unit: 'choinix', re: /(?<=[한석] ?)되(?=요|로다)/g, strong: ['G5518'], only: ['Rev.6.6'] },
  { id: '통', unit: 'metretes', re: /(?<=두 세 )통(?= 드는)/g, strong: ['G3355'], only: ['John.2.6'] },

  // ── 시간 ──
  { id: '제 N시', unit: 'hour', re: /(?:밤 )?제 ?(?:십일|십이|[일이삼사오육칠팔구십]) ?시(?![가-힣]*간)/g, strong: ['G5610'], kjv: /\bhour\b/i, whole: true, hour: true,
    fixed: {
      'Acts.23.23': [{ unit: 'hourNight' }],
      'John.1.39': [{ note: 'johnHour' }], 'John.4.6': [{ note: 'johnHour' }], 'John.4.52': [{ note: 'johnHour' }], 'John.19.14': [{ note: 'johnHour' }],
    } },
  { id: '낮이 열 두시', unit: 'dayHours', re: /열 ?두 ?시(?=가 아니냐)/g, strong: ['G5610'], only: ['John.11.9'], whole: true },
  { id: 'N시 동안', unit: 'hourSpan', re: /(?:반|한|두) ?시(?= ?(?:동안|쯤))/g, strong: ['G5610', 'G2256'],
    only: ['Matt.26.40', 'Mark.14.37', 'Luke.22.59', 'Acts.19.34', 'Rev.8.1'], whole: true,
    fixed: { 'Matt.26.40': [{ qty: 1 }], 'Mark.14.37': [{ qty: 1 }], 'Luke.22.59': [{ qty: 1 }], 'Acts.19.34': [{ qty: 2 }], 'Rev.8.1': [{ qty: 0.5 }] } },
  // 경은 셋으로 나눈 밤(구약)과 넷으로 나눈 밤(신약)이 있어 절마다 단위를 정한다
  { id: '경', unit: 'watch', re: /밤 초경|이경|삼경|밤 사경|경점|야경/g, strong: ['G5438', 'H0821'], kjv: /\bwatch(?:es)?\b/i, whole: true,
    only: ['Judg.7.19', 'Lam.2.19', 'Matt.14.25', 'Mark.6.48', 'Luke.12.38', 'Ps.90.4', 'Ps.119.148', 'Matt.24.43'],
    fixed: {
      'Lam.2.19': [{ unit: 'watch3of1' }], 'Judg.7.19': [{ unit: 'watch3of2' }],
      'Luke.12.38': [{ unit: 'watch4of2' }, { unit: 'watch4of3' }], 'Matt.14.25': [{ unit: 'watch4of4' }], 'Mark.6.48': [{ unit: 'watch4of4' }],
    } },
];
