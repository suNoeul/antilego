"""무엇을 인물로 다루지 않는가, 이름 뒤에 무엇이 붙어도 되는가 — 판단 규칙을 한곳에 모은다.

이 파일의 목록은 **코드가 아니라 결정**이다. 바꾸면 RESULT.md 의 수치가 달라진다.
"""
from __future__ import annotations

# ---------------------------------------------------------------- 인물로 다루지 않는 항목
# 지시: 하나님, 예수, 성령, 천사는 인물 항목으로 다루지 않는다 (순호 님의 결정).
# TIPNR 의 PERSON 구역에는 아래 항목이 "Male" 로 들어 있어서 따로 빼야 한다.
# (여호와·성령·가브리엘·사탄 등은 TIPNR 에서 OTHER 구역이라 애초에 읽지 않는다.)
EXCLUDED_PEOPLE = {
    "G2424G": ("divine", "예수 그리스도 (Jesus@Isa.7.14-Rev). 예수·그리스도·임마누엘 꼴 전부"),
    "H4317Q": ("divine", "천사장 미가엘 (Michael@Dan.10.13-Rev). TIPNR 은 Male 로 적었으나 천사다"),
    # 이방 신의 이름. TIPNR 의 PERSON 구역에 "Man" 으로 들어 있다.
    "H1176": ("deity", "바알세붑 (Baal-zebub@2Ki.1.2-). 본문이 `에그론의 신 바알세붑`이라 한다"),
    "H0152G": ("deity", "아드람멜렉 (Adrammelech@2Ki.17.31). 스발와임 사람의 신 (왕하 17:31)"),
    "H6048": ("deity", "아남멜렉 (Anammelech@2Ki.17.31). 스발와임 사람의 신 (왕하 17:31)"),
    # 비유나 책 이름 속의 이름. 실제로 산 사람이 아니다.
    "H0170": ("figure", "오홀라 (Oholah@Ezk.23.4-). 사마리아를 빗댄 이름 (겔 23:4)"),
    "H0172": ("figure", "오홀리바 (Oholibah@Ezk.23.4-). 예루살렘을 빗댄 이름 (겔 23:4)"),
    "H3477H": ("figure", "야살 (Jashar@Jos.10.13-2Sa). `야살의 책`이라는 책 이름"),
    # 사람인지 확실하지 않은 것
    "H7886": ("uncertain", "실로 (Shiloh@Gen.49.10). 사람 이름인지 갈리고 메시아 칭호로 읽히는 낱말"),
    "H0384H": ("uncertain", "이디엘 (Ithiel@Pro.30.1). 사람 이름인지 문장인지 갈린다"),
    "H0401": ("uncertain", "우갈 (Ucal@Pro.30.1). 이디엘과 같은 자리. 이름인지 문장인지 갈린다"),
    "H6430H": ("group", "블레셋 (Philistine@Gen.10.14-1Ch). 사람이 아니라 족속 이름이다"),
}

# 본문에 이 낱말로 적혀 있으면 누구를 가리키든 인물 표시를 붙이지 않는다.
# 개역한글은 눅 3:29 와 골 4:11 의 다른 사람도 `예수`로 적는다. 예수의 이름에 인물 카드를 다는 셈이 되므로 뺀다.
NEVER_MARK = {"예수", "그리스도", "여호와", "하나님"}

# TIPNR 설명(Description)의 첫머리가 아래와 같으면 사람인지 확실하지 않다.
UNCERTAIN_DESC_PREFIX = ("Man or town", "Woman or town", "Word sometimes translated as a name",
                         "Leader's title")

# 칭호만으로 불린 꼴. TIPNR 은 "바로"·"가이사"를 시대별 개인으로 나눠 놓았지만
# 본문은 이름을 말하지 않고, 어느 왕인지는 해석이 갈리는 곳이 있다 (출애굽의 바로).
# 이름이 함께 나오는 꼴(바로 느고, 가이사 아구스도)은 그 이름 쪽으로 연결된다.
TITLE_ONLY_NAMES = {"Pharaoh", "Caesar", "Cesar"}

# TIPNR 이 사람 항목 아래 넣어 둔 겨레 이름. 신약의 `헬라인`(Greek)이 야완(창 10:2) 항목에 들어 있다.
PEOPLE_GROUP_NAMES = {"Greek", "Gentile"}


def person_exclusion(p):
    """(분류, 사유) 또는 None."""
    if p["id"] in EXCLUDED_PEOPLE:
        return EXCLUDED_PEOPLE[p["id"]]
    if p["sex"] == "Group":
        return ("group", "TIPNR 유형이 Group (족속·무리)")
    if p["uname"].startswith("Unnamed") or p["id"] in ("H0000", "G0000"):
        return ("unnamed", "이름 없이 언급된 사람")
    if p["desc"].startswith(UNCERTAIN_DESC_PREFIX):
        return ("uncertain", "TIPNR 설명: " + p["desc"].split(" living")[0].split(" at the time")[0])
    return None


def form_exclusion(form):
    """이름꼴 단위의 제외. (분류, 사유) 또는 None."""
    from tipnr import NAME_SIGS
    if form["sig"] not in NAME_SIGS:
        return ("not-a-name", "이름꼴이 아님: " + form["sig"])
    names = [n for n, _ in form["names"]]
    if names and all(n in TITLE_ONLY_NAMES for n in names):
        return ("title", "칭호만으로 불린 꼴 (" + "/".join(names) + ")")
    if names and all(n in PEOPLE_GROUP_NAMES for n in names):
        return ("group", "겨레 이름 (" + "/".join(names) + ")")
    if not names:
        return ("not-a-name", "번역 이름이 없음")
    return None


# ---------------------------------------------------------------- 낱말 경계 (이름 뒤)
# Spike 01 의 F6 규칙을 인물용으로 좁혔다. 지명용 규칙은 "이/여/아/야로 시작하면 통과"라서
# `엘리` + `아김`(엘리아김) 같은 것도 통과한다. 인물은 이름끼리 앞부분이 겹치는 일이 훨씬 많아서
# (엘리·엘리야·엘리아김, 요나·요나단) 뒤에 붙을 수 있는 말을 **목록으로 못박는다**.
# 목록은 개역한글에서 인명 뒤에 실제로 붙는 꼴을 세어서 만들었다 (탐색 기록은 RESULT.md).
HANGUL_FIRST, HANGUL_LAST = "\uac00", "\ud7a3"

# 이름 + 보통명사가 한 낱말로 붙는 경우. 이름 구간에는 넣지 않는다 (`다윗왕` 의 `다윗`만 표시).
NOUN_SUFFIX = ("왕", "등")

VOCATIVE = {"아", "야", "여", "이여"}

# 겹쳐 쓸 수 있는 조사. 뒤에 다른 조사가 더 붙을 수 있다 (`다윗에게는`, `사울과도`).
STACKING = {
    "에", "와", "과", "로", "으로", "만", "나", "이나", "란", "이란", "께", "께서", "께로", "에게", "에게서",
    "에게로", "에게로서", "더러", "에서", "부터", "까지", "처럼", "보다", "같이", "마다", "조차", "마저",
    "밖에", "뿐", "로서", "으로서", "로부터", "으로부터", "서부터", "도",
}
# 끝에만 오는 말. 주격·목적격·관형격 조사 뒤에는 다른 조사가 붙지 않는다.
# 이 구분이 있어야 `시므이가`를 `시므`+`이`+`가`로 자르지 않고 `시므이`+`가`로 읽는다.
FINAL = {
    "이", "가", "은", "는", "을", "를", "의",
    # 서술격 조사와 그 활용 (… 이요 · … 이라 · … 이니라)
    "라", "이라", "요", "이요", "며", "이며", "니", "이니", "니라", "이니라", "더라", "이더라",
    "이었더라", "였더라", "이었느니라", "니이다", "이니이다", "로다", "이로다", "로소이다", "이로소이다",
    "냐", "이냐", "뇨", "이뇨", "라고", "이라고", "라고도", "이라고도", "라는", "이라는", "라도", "이라도",
    "인지", "인줄", "이심을", "이시니이다", "이오니", "시라", "이시라", "시요", "이시요", "시니", "이시니", "시니라", "시니이다", "신가",
    "든지", "이든지",
}
_PIECE_SET = STACKING | FINAL
_MAX_PIECE = max(map(len, _PIECE_SET))


def is_hangul(ch: str) -> bool:
    return HANGUL_FIRST <= ch <= HANGUL_LAST


def _pieces_ok(run: str, left: int = 3) -> bool:
    if not run:
        return True
    if left == 0:
        return False
    if run in _PIECE_SET:
        return True
    for n in range(min(len(run) - 1, _MAX_PIECE), 0, -1):
        if run[:n] in STACKING and _pieces_ok(run[n:], left - 1):
            return True
    return False


_TAIL_CACHE = {}


def tail_ok(run: str) -> bool:
    """이름 바로 뒤에 붙은 한글 덩어리(공백·문장부호 전까지)를 받아들일지."""
    hit = _TAIL_CACHE.get(run)
    if hit is None:
        hit = False
        for suf in ("",) + NOUN_SUFFIX:
            if run.startswith(suf):
                rest = run[len(suf):]
                if rest in VOCATIVE or _pieces_ok(rest):
                    hit = True
                    break
        _TAIL_CACHE[run] = hit
    return hit


# 이름 바로 다음 낱말이 아래로 시작하면 사람이 아니라 무리·땅을 가리킨다
# (`아비에셀 사람 요아스`, `에브라임 산지`, `므낫세 지파`). 이런 곳에는 인물 표시를 붙이지 않는다.
GROUP_NEXT = ("사람", "족속", "지파", "종족", "가족", "산지", "땅", "지경", "지계", "경내", "변경",
              "온 ", "거민", "성읍")

# ---------------------------------------------------------------- 문턱값
T_AUTO = 0.85      # 소리 닮음이 이 이상이면 자동 연결 후보
T_REVIEW = 0.60    # 이 이상 T_AUTO 미만은 "쓰임새가 받쳐 줄 때만" 연결, 아니면 검토 목록
SUPPORT_MIN_VERSES = 3      # 쓰임새로 받치려면 그 이름꼴의 절이 이만큼은 있어야 한다
SUPPORT_MIN_COVER = 0.8     # 그리고 그 절들의 이만큼에서 같은 표기가 나와야 한다
PARENT_NEAR = 4            # "누구의 자녀" 줄: 부모와 자녀의 이름이 이 절 수 안에 함께 나와야 적는다
PRECISION_MIN = 0.5         # 표기가 성경 전체에서 "TIPNR 이 이름이라고 한 절"에 나오는 비율 하한
