"""이름의 소리가 얼마나 닮았는지 잰다 (영문·히브리어·헬라어 ↔ 개역한글 표기).

Spike 00 은 "그 절들에 공통으로 나오는 한글 낱말"만으로 후보를 골랐고, 언급이 1~2건인
이름에서 같은 절의 아무 낱말이나 집는 오답이 났다. 인물은 1건짜리 이름이 절반을 넘으므로
(3,130명 중 1,679명) 두 번째 근거가 필요하다. 개역한글의 인명은 원어 음역이라
자음 뼈대가 영문·원어 표기와 거의 그대로 대응한다 (Gideon ↔ 기드온, Joash ↔ 요아스).

두 표기를 같은 기호열로 바꾼 뒤 가중 편집 거리로 잰다. 기호는
  자음류  K(ㄱㅋ · g k c q ch)  N  T(ㄷㅌ · d t th)  L(ㄹ · l r)  M  P(ㅂㅍ · b p f ph)
          S(ㅅㅈㅊ · s z sh ts)  H(ㅎ · h)  G(받침 ㅇ)  R(자음 앞·낱말 끝의 r)
  모음류  a e i o u, 그리고 ə(ㅡ: 자음 사이에 끼워 넣는 모음)
영문의 j·y·v·w 는 반모음으로 보아 모음류에 넣는다 (Joash → 요아스, Levi → 레위, Eve → 하와).

개역한글 표기의 버릇 몇 가지를 변형(variant)으로 함께 견준다. 가장 닮은 쪽을 쓴다.
  · 받침 ㅅ 은 뒤 자음을 겹쳐 적는 표시일 때가 많다   (웃시야 ← Uzziah, 잇사갈 ← Issachar)
  · ㅐ 는 원어의 ai 를 적을 때가 많다                 (학개 ← Haggai, 앗대 ← Attai)
  · 헬라어 이름의 끝 -s 는 떨어진다                    (바나바 ← Barnabas, 디도 ← Titus)
  · 자음 앞의 r 은 자주 떨어진다                        (마가 ← Markos, 더디오 ← Tertios)

이 점수는 **후보를 고르는 근거 가운데 하나**다. 이것만으로 연결을 확정하지 않는다
(link_ko.py 가 절 단위 제약, 낱말 경계, 표기의 쓰임새 통계를 함께 본다).
"""
from __future__ import annotations

import unicodedata
from functools import lru_cache

# ------------------------------------------------------------------ 한글 → 기호열
_CHO = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ"
_JUNG = "ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ"
_JONG = ["", "ㄱ", "ㄲ", "ㄳ", "ㄴ", "ㄵ", "ㄶ", "ㄷ", "ㄹ", "ㄺ", "ㄻ", "ㄼ", "ㄽ", "ㄾ", "ㄿ", "ㅀ",
         "ㅁ", "ㅂ", "ㅄ", "ㅅ", "ㅆ", "ㅇ", "ㅈ", "ㅊ", "ㅋ", "ㅌ", "ㅍ", "ㅎ"]
_CHO_CLASS = {"ㄱ": "K", "ㄲ": "K", "ㅋ": "K", "ㄴ": "N", "ㄷ": "T", "ㄸ": "T", "ㅌ": "T", "ㄹ": "L",
              "ㅁ": "M", "ㅂ": "P", "ㅃ": "P", "ㅍ": "P", "ㅅ": "S", "ㅆ": "S", "ㅈ": "S", "ㅉ": "S",
              "ㅊ": "S", "ㅇ": "", "ㅎ": "H"}
_JONG_CLASS = {"": "", "ㄱ": "K", "ㄲ": "K", "ㅋ": "K", "ㄴ": "N", "ㄷ": "T", "ㅅ": "T", "ㅆ": "T",
               "ㅈ": "T", "ㅊ": "T", "ㅌ": "T", "ㄹ": "L", "ㅁ": "M", "ㅂ": "P", "ㅍ": "P", "ㅇ": "G",
               "ㅎ": "H"}
_JUNG_CLASS = {"ㅏ": "a", "ㅑ": "ia", "ㅘ": "ua", "ㅐ": "e", "ㅒ": "ie", "ㅓ": "e", "ㅔ": "e", "ㅕ": "ie",
               "ㅖ": "ie", "ㅙ": "ue", "ㅚ": "ue", "ㅝ": "ue", "ㅞ": "ue", "ㅗ": "o", "ㅛ": "io",
               "ㅜ": "u", "ㅠ": "iu", "ㅡ": "ə", "ㅢ": "əi", "ㅣ": "i", "ㅟ": "ui"}
VOWELS = set("aeiouə")


def _squash(seq):
    """이웃한 같은 기호를 하나로 (한나 ↔ Hannah, 들릴라 ↔ Delilah)."""
    out = []
    for s in seq:
        if not out or out[-1] != s:
            out.append(s)
    return tuple(out)


def _hangul_seq(word: str, gem: bool, ai: bool):
    syl = []
    for ch in word:
        code = ord(ch) - 0xAC00
        if 0 <= code < 11172:
            syl.append((_CHO[code // 588], _JUNG[(code % 588) // 28], _JONG[code % 28]))
    seq = []
    for i, (cho, jung, jong) in enumerate(syl):
        if _CHO_CLASS[cho]:
            seq.append(_CHO_CLASS[cho])
        seq.extend("ai" if (ai and jung == "ㅐ") else _JUNG_CLASS[jung])
        nxt = syl[i + 1][0] if i + 1 < len(syl) else None
        if gem and jong == "ㅅ" and nxt and _CHO_CLASS[nxt]:
            continue                                  # 겹자음 표시로 본다 (웃시 = uzzi)
        if _JONG_CLASS.get(jong):
            seq.append(_JONG_CLASS[jong])
    return _squash(seq)


@lru_cache(maxsize=None)
def hangul_variants(word: str):
    out = []
    for gem in (False, True):
        for ai in (False, True):
            t = _hangul_seq(word, gem, ai)
            if t and t not in out:
                out.append(t)
    return tuple(out)


def hangul_tokens(word: str):
    v = hangul_variants(word)
    return v[0] if v else ()


# ------------------------------------------------------------------ 로마자 → 기호열
_DIGRAPHS = [("sch", "S"), ("sh", "S"), ("ch", "K"), ("th", "T"), ("ph", "P"), ("ts", "S"),
             ("tz", "S"), ("kh", "K"), ("ck", "K"), ("qu", "K"), ("gh", "K")]
_LATIN = {"b": "P", "p": "P", "f": "P", "c": "K", "k": "K", "g": "K", "q": "K", "d": "T", "t": "T",
          "l": "L", "m": "M", "n": "N", "s": "S", "z": "S", "h": "H",
          "a": "a", "e": "e", "i": "i", "o": "o", "u": "u", "y": "i", "j": "i", "v": "u", "w": "u"}
_LATIN_VOWEL = set("aeiouyjvw")


@lru_cache(maxsize=None)
def latin_tokens(name: str):
    s = "".join(c for c in unicodedata.normalize("NFD", name.lower()) if c.isalpha() and c.isascii())
    seq, i = [], 0
    while i < len(s):
        for dg, cls in _DIGRAPHS:
            if s.startswith(dg, i):
                seq.append(cls)
                i += len(dg)
                break
        else:
            c = s[i]
            nxt = s[i + 1] if i + 1 < len(s) else ""
            if c == "x":
                seq.extend("KS")
            elif c == "r":
                seq.append("L" if nxt in _LATIN_VOWEL and nxt else "R")
            elif c == "h" and i == len(s) - 1 and i > 0 and s[i - 1] in "aeiou":
                pass                                  # Sarah · Judah · Jonah 의 끝 h 는 소리가 없다
            elif c in _LATIN:
                seq.append(_LATIN[c])
            i += 1
    return _squash(seq)


# ------------------------------------------------------------------ 히브리어 · 헬라어 → 기호열
_HEB_CONS = {"ב": "P", "ג": "K", "ד": "T", "ז": "S", "ח": "H", "ט": "T", "כ": "K", "ך": "K",
             "ל": "L", "מ": "M", "ם": "M", "נ": "N", "ן": "N", "ס": "S", "פ": "P", "ף": "P",
             "צ": "S", "ץ": "S", "ק": "K", "ר": "L", "ש": "S", "ת": "T"}
_HEB_VOWEL = {"\u05b7": "a", "\u05b8": "a", "\u05b2": "a", "\u05b6": "e", "\u05b5": "e", "\u05b1": "e",
              "\u05b4": "i", "\u05b9": "o", "\u05ba": "o", "\u05b3": "o", "\u05bb": "u"}


def _is_heb(ch):
    return "\u05d0" <= ch <= "\u05ea"


@lru_cache(maxsize=None)
def hebrew_tokens(word: str):
    s = unicodedata.normalize("NFD", word)
    seq, n = [], len(s)
    i = 0
    while i < n:
        c = s[i]
        j = i + 1
        marks = ""
        while j < n and unicodedata.category(s[j]) == "Mn":
            marks += s[j]
            j += 1
        vowels = [_HEB_VOWEL[m] for m in marks if m in _HEB_VOWEL]
        last = not any(_is_heb(x) for x in s[j:])
        if c == "ר":
            seq.append("L" if vowels else "R")
            seq.extend(vowels)
        elif c in _HEB_CONS:
            seq.append(_HEB_CONS[c])
            seq.extend(vowels)
        elif c == "ו":                                 # 바브: 모음 글자(오·우)이거나 반모음
            if "\u05b9" in marks or "\u05ba" in marks:
                seq.append("o")
            elif "\u05bc" in marks and not vowels:
                seq.append("u")
            else:
                seq.append("u")
                seq.extend(vowels)
        elif c == "י":                                 # 요드: 반모음. 앞 모음이 이·에면 모음 글자
            if not (vowels == [] and seq and seq[-1] in ("i", "e")):
                seq.append("i")
            seq.extend(vowels)
        elif c == "ה":                                 # 헤: 낱말 끝에서는 소리가 없다
            if not (last and not vowels):
                seq.append("H")
            seq.extend(vowels)
        elif c in "אע":                                # 알렙·아인: 모음만 남는다
            seq.extend(vowels)
        i = j
    return _squash(seq)


_GRK = {"α": "a", "β": "P", "γ": "K", "δ": "T", "ε": "e", "ζ": "S", "η": "e", "θ": "T", "ι": "i",
        "κ": "K", "λ": "L", "μ": "M", "ν": "N", "ξ": "KS", "ο": "o", "π": "P", "ρ": "L", "σ": "S",
        "ς": "S", "τ": "T", "υ": "u", "φ": "P", "χ": "K", "ψ": "PS", "ω": "o"}
_GRK_VOWEL = set("αεηιουω")


@lru_cache(maxsize=None)
def greek_tokens(word: str, drop_ending: bool = False):
    s = [c for c in unicodedata.normalize("NFD", word.lower()) if c in _GRK or c == "\u0314"]
    seq = []
    for i, c in enumerate(s):
        if c == "\u0314":                              # 거친 숨표 = h. 첫 모음 뒤에 붙어 온다
            seq.insert(max(len(seq) - 1, 0), "H")
        elif c == "ρ":
            nxt = next((x for x in s[i + 1:] if x != "\u0314"), "")
            seq.append("L" if nxt in _GRK_VOWEL and nxt else "R")
        else:
            seq.extend(_GRK[c])
    if drop_ending and len(seq) > 3 and seq[-1] == "S":   # -ος · -ας · -ης 의 끝 ς 는 한글에서 떨어진다
        seq = seq[:-1]
    return _squash(seq)


def original_tokens(orig: str, drop_ending: bool = False):
    """TIPNR 의 원어 표기(히브리어 또는 헬라어)를 기호열로. 합성 이름은 '+' 로 이어져 온다."""
    parts = []
    for piece in orig.replace("־", " ").replace("+", " ").replace(",", " ").split():
        piece = piece.split("«")[-1].split("=")[-1]
        if any(_is_heb(ch) for ch in piece):
            parts.extend(hebrew_tokens(piece))
        elif any("\u0370" <= ch <= "\u03ff" or "\u1f00" <= ch <= "\u1fff" for ch in piece):
            parts.extend(greek_tokens(piece, drop_ending))
            break                                      # 이형(Ματθίας, Μαθθίας)은 첫 꼴만 본다
    return _squash(parts)


# ------------------------------------------------------------------ 거리
_W = {"H": 0.4, "ə": 0.1, "G": 0.5, "R": 0.35}
_NEAR = {frozenset("KH"): 0.4, frozenset("NL"): 0.6, frozenset("TS"): 0.6, frozenset("NG"): 0.5,
         frozenset("PM"): 0.8, frozenset("NM"): 0.5, frozenset("LR"): 0.0, frozenset("NR"): 0.6}


def _weight(t):
    if t in _W:
        return _W[t]
    return 0.3 if t in VOWELS else 1.0


def _sub(a, b):
    if a == b:
        return 0.0
    av, bv = a in VOWELS, b in VOWELS
    if av and bv:
        return 0.1 if "ə" in (a, b) else 0.25
    if av != bv:
        return max(_weight(a), _weight(b))
    return _NEAR.get(frozenset((a, b)), 1.0)


@lru_cache(maxsize=400000)
def distance(a: tuple, b: tuple) -> float:
    prev = [0.0]
    for t in b:
        prev.append(prev[-1] + _weight(t))
    for x in a:
        cur = [prev[0] + _weight(x)]
        for j, y in enumerate(b, 1):
            cur.append(min(prev[j] + _weight(x), cur[j - 1] + _weight(y), prev[j - 1] + _sub(x, y)))
        prev = cur
    return prev[-1]


def similarity(a: tuple, b: tuple) -> float:
    """0(전혀 다름) ~ 1(같음)."""
    if not a or not b:
        return 0.0
    wa, wb = sum(map(_weight, a)), sum(map(_weight, b))
    return max(0.0, 1.0 - distance(a, b) / max(wa, wb))


def name_variants(names, orig: str = ""):
    """이름꼴 하나의 비교용 기호열들: 영문 표기(ESV·KJV·NIV) + 원어 표기.

    헬라어식 어미는 개역한글에서 여러 모양으로 줄어든다. 세 꼴을 다 견준다.
        Στέφανος  STePaNoS  그대로
                  STePaNo   끝 s 만 뗌   (베드로 ← Petros, 디도 ← Titos)
                  STePaN    어미를 다 뗌 (스데반 ← Stephanos, 빌립 ← Philippos)
    """
    out = []

    def add(t):
        if t and t not in out:
            out.append(t)

    def with_endings(t):
        add(t)
        if len(t) > 3 and t[-1] == "S":
            add(t[:-1])
            if len(t) > 4 and t[-2] in VOWELS:
                add(t[:-2])

    for nm in names:
        with_endings(latin_tokens(nm.replace("/", " ")))
    if orig:
        with_endings(original_tokens(orig, False))
    return out


def best_similarity(variants, hangul: str) -> float:
    best = 0.0
    for k in hangul_variants(hangul):
        for v in variants:
            s = similarity(v, k)
            if s > best:
                best = s
    return best


if __name__ == "__main__":
    pairs = [("Gideon", "גִּדְעוֹן", "기드온"), ("Joash", "יוֹאָשׁ", "요아스"), ("Abimelech", "אֲבִימֶלֶךְ", "아비멜렉"),
             ("Jerubbaal", "יְרֻבַּעַל", "여룹바알"), ("Zebul", "זְבֻל", "스불"), ("Gaal", "גַּעַל", "가알"),
             ("Eve", "חַוָּה", "하와"), ("James", "Ἰάκωβος", "야고보"), ("Luke", "Λουκᾶς", "누가"),
             ("Peter", "Πέτρος", "베드로"), ("Moses", "מֹשֶׁה", "모세"), ("Jephthah", "יִפְתָּח", "입다"),
             ("Nebuchadnezzar", "נְבוּכַדְנֶאצַּר", "느부갓네살"), ("Uzziah", "עֻזִּיָּהוּ", "웃시야"),
             ("Haggai", "חַגַּי", "학개"), ("Barnabas", "Βαρνάβας", "바나바"), ("Mark", "Μάρκος", "마가"),
             ("Tertius", "Τέρτιος", "더디오"), ("Issachar", "יִשָּׂשכָר", "잇사갈"), ("Bathsheba", "בַּת־שֶׁבַע", "밧세바"),
             ("Gideon", "גִּדְעוֹן", "미디안"), ("Joash", "יוֹאָשׁ", "오브라"), ("Zebul", "זְבֻל", "세겜"),
             ("Judah", "יְהוּדָה", "있다"), ("Sarah", "שָׂרָה", "살아"), ("Herod", "Ἡρῴδης", "헤롯")]
    for en, orig, ko in pairs:
        v = name_variants([en], orig)
        print(f"{en:16s} {ko:8s} {best_similarity(v, ko):.2f}  en={''.join(latin_tokens(en))} "
              f"orig={''.join(original_tokens(orig))} ko={'/'.join(''.join(x) for x in hangul_variants(ko))}")
