// 영어 본문(KJV · BSB)에서 단위 낱말을 찾는 규칙. 찾은 것을 바로 쓰지 않고, 같은 절의 개역한글 표시나 다른 영어 역본과
// 단위와 수량이 같을 때만 싣는다(build/marks-en.mjs).
//   units:  단위 후보. 개역한글의 같은 절 표시와 맞는 것으로 정하고, 없으면 첫째(에스겔서는 ezek)를 쓴다
//   strong: KJV USFX의 Strong 번호
//   exact:  다른 뜻으로도 쓰는 낱말(measure, pound, bath …). 같은 절의 KJV에 번호가 있어야 하고, KJV에서는 바로 그 낱말에 붙어 있어야 한다
//   ver:    이 역본에서만 찾는다. BSB가 오늘날의 단위로 옮긴 곳(miles, pounds, gallons …)은 찾지 않는다
//   books:  이 책들에서만      only:   이 절들에서만      qty: 정해 둔 수량      whole: 찾은 글자 전체가 표시 구간이다(앞뒤의 수를 읽지 않는다)
//   need:   수가 앞에 있을 때만(재는 도구가 아니라 길이일 때)      ordinal: 차례("the third hour")를 수로 읽는다      first: 그 절의 첫 번째만
const HOUR = ['G5610'], WATCH = ['G5438', 'H0821'];
export const FORMS_EN = [
  { units: ['cubit', 'cubitLong'], ezek: 'cubitLong', re: /\bcubits?\b(?! and a span| and an? hand ?breadth)/gi, strong: ['H0520', 'H0521', 'G4083'] },
  { units: ['cubit'], re: /\bsix cubits and a span\b/gi, strong: ['H0520', 'H2239'], only: ['1Sam.17.4'], qty: 6.5, whole: true },
  { units: ['span'], re: /(?<!cubits and a )\bspan\b/gi, strong: ['H2239'], exact: true },
  { units: ['handbreadth'], re: /\bhand ?breadths?\b/gi, strong: ['H2947', 'H2948'] },
  { units: ['finger'], re: /\bfour fingers\b/gi, strong: ['H0676'], only: ['Jer.52.21'], qty: 4, whole: true },
  { units: ['reed'], re: /\b(?:reeds?|rods?)\b/gi, strong: ['H7070'], books: ['Ezek'], exact: true, need: true },
  { units: ['fathom'], re: /\bfathoms\b/gi, strong: ['G3712'] },
  { units: ['stadion'], re: /\b(?:furlongs|stadia)\b/gi, strong: ['G4712'] },
  { units: ['milion'], re: /\bmile\b/gi, strong: ['G3400'], ver: 'kjv' },
  { units: ['sabbathWay'], re: /\bsabbath day[’']s journey\b/gi, only: ['Acts.1.12'], whole: true },
  { units: ['bowshot'], re: /\bbowshot\b/gi, only: ['Gen.21.16'], whole: true },
  { units: ['yoke'], re: /\bacres?\b/gi, strong: ['H6776'] },

  { units: ['shekelHoly'], re: /\bshekel of the sanctuary\b|\bsanctuary shekel\b/gi, strong: ['H8255'], whole: true },
  { units: ['shekel'], re: /(?<!\bsanctuary )\bshekels?\b(?! of the sanctuary)/gi, strong: ['H8255', 'H1235'] },
  { units: ['gerah'], re: /\bgerahs?\b/gi, strong: ['H1626'] },
  { units: ['beka'], re: /\bbekah?\b/gi, strong: ['H1235'] },
  { units: ['maneh', 'manehEzek'], re: /\b(?:pounds?|manehs?|minas?)\b/gi, strong: ['H4488'], exact: true },
  { units: ['talent', 'talentMoney'], re: /\btalents?\b/gi, strong: ['H3603', 'H3604', 'G5007', 'G5006'] },
  { units: ['litra'], re: /\bpound\b/gi, strong: ['G3046'], exact: true, ver: 'kjv' },
  { units: ['daric'], re: /\b(?:drams|darics)\b/gi, strong: ['H0150', 'H1871'] },
  { units: ['denarius'], re: /\b(?:penny|pence|pennyworth|denarius|denarii)\b/gi, strong: ['G1220'], exact: true },
  { units: ['mna'], re: /\b(?:pounds?|minas?)\b/gi, strong: ['G3414'], exact: true },
  { units: ['lepton'], re: /\bmites?\b/gi, strong: ['G3016'], ver: 'kjv' },
  { units: ['kodrantes'], re: /\bfarthing\b/gi, strong: ['G2835'], exact: true, ver: 'kjv' },
  { units: ['assarion'], re: /\bfarthings?\b/gi, strong: ['G0787'], exact: true, ver: 'kjv' },

  { units: ['ephah'], re: /\bephahs?\b/gi, strong: ['H0374', 'H6241'] },
  { units: ['ephah'], re: /(?<=\btenth )deals?\b/gi, strong: ['H6241'], ver: 'kjv', note: 'deal' },
  { units: ['omer'], re: /\bomers?\b/gi, strong: ['H6016'] },
  { units: ['homer'], re: /\bhomers?\b/gi, strong: ['H2563', 'H3963'] },
  { units: ['cor'], re: /\b(?:cors?|measures?)\b/gi, strong: ['H3734', 'G2884'], exact: true },
  { units: ['seah'], re: /\b(?:seahs?|measures?)\b/gi, strong: ['H5429', 'G4568'], exact: true },
  { units: ['bath'], re: /\b(?:baths?|measures?)\b/gi, strong: ['H1324', 'H1325', 'G0943'], exact: true },
  { units: ['modios'], re: /\bbushel\b/gi, strong: ['G3426'], ver: 'kjv' },
  { units: ['cab'], re: /\bcab\b/gi, strong: ['H6894'] },
  { units: ['hin'], re: /\bhin\b/gi, strong: ['H1969'] },
  { units: ['log'], re: /\blog\b/gi, strong: ['H3849'], exact: true },
  { units: ['choinix'], re: /\bmeasures?\b/gi, strong: ['G5518'], exact: true, ver: 'kjv' },
  { units: ['metretes'], re: /\bfirkins\b/gi, strong: ['G3355'], ver: 'kjv' },

  { units: ['hour', 'hourNight'], re: /\b(?:third|sixth|seventh|ninth|tenth|eleventh) hour\b/gi, strong: HOUR, ordinal: true, whole: true },
  { units: ['dayHours'], re: /\btwelve hours\b/gi, strong: HOUR, only: ['John.11.9'], whole: true },
  { units: ['hourSpan'], re: /\b(?:one|an) hour\b/gi, strong: HOUR, only: ['Matt.26.40', 'Mark.14.37', 'Luke.22.59'], qty: 1, whole: true },
  { units: ['hourSpan'], re: /\btwo hours\b/gi, strong: HOUR, only: ['Acts.19.34'], qty: 2, whole: true },
  { units: ['hourSpan'], re: /\bhalf an hour\b/gi, strong: ['G2256'], only: ['Rev.8.1'], qty: 0.5, whole: true },
  { units: ['watch3of1'], re: /\bbeginning of the watches\b|\bfirst watch of the night\b/gi, strong: WATCH, only: ['Lam.2.19'], whole: true },
  { units: ['watch3of2'], re: /\bmiddle watch\b/gi, strong: WATCH, only: ['Judg.7.19'], whole: true },
  { units: ['watch4of2'], re: /\bsecond watch\b/gi, strong: WATCH, only: ['Luke.12.38'], whole: true },
  { units: ['watch4of3'], re: /\bthird watch\b/gi, strong: WATCH, only: ['Luke.12.38'], whole: true },
  { units: ['watch4of4'], re: /\bfourth watch\b/gi, strong: WATCH, only: ['Matt.14.25', 'Mark.6.48'], whole: true },
  { units: ['watch'], re: /\b(?:night watches|watches of (?:the )?night|watch)\b/gi, strong: WATCH, only: ['Ps.90.4', 'Ps.119.148', 'Matt.24.43'], whole: true, first: true },
];
