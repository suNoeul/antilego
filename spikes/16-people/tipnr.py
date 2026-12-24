"""STEPBible TIPNR 의 인물(PERSON) 항목을 읽는다.

TIPNR 한 항목의 모양 (탭으로 나뉜다):

    $========== PERSON(s)
    Gideon@Jdg.6.11-Heb=H1439 <TAB> 설명 <TAB> 아버지 + 어머니 <TAB> 형제 <TAB> 배우자 <TAB> 자녀 <TAB> 지파 <TAB> #요약 <TAB> Male
    – Named <TAB> Gideon@Jdg.6.11-Heb <TAB> H1439«H1439=גִּדְעוֹן <TAB> Gideon =ESV,NIV <TAB> Jdg.6.11; Jdg.6.13; …
    – Named <TAB> Jerubbaal|Gideon@Jdg.6.11-Heb <TAB> H3378«H3378=יְרֻבַּ֫עַל <TAB> Jerubbaal <TAB> Jdg.6.32; …
    – Total …
    @Briefest= … / @Brief= … / @Short= … / @Article= …

여기서 쓰는 것은 머리줄의 구조화된 칸(부모, 성별)과 이름꼴(sub-record)별 절 목록뿐이다.
`@Brief`·`@Short`·`@Article` 은 TIPNR 안내문에 "Claude 3 Opus 출력으로 다듬었다"고 적힌
서술문이라 읽지 않는다 (C1 지시: TIPNR 의 사실만, 평가·해설 없음).

본문은 고치지 않는다. 이 파일은 TIPNR 원본을 읽기만 한다.
"""
from __future__ import annotations

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
TIPNR_PATH = ROOT / "data" / "raw" / "stepbible" / "TIPNR.txt"

# TIPNR 책 약어 -> OSIS (Spike 00 build_places.py 와 같은 표)
TIPNR2OSIS = {
    "Gen": "Gen", "Exo": "Exod", "Lev": "Lev", "Num": "Num", "Deu": "Deut",
    "Jos": "Josh", "Jdg": "Judg", "Rut": "Ruth", "1Sa": "1Sam", "2Sa": "2Sam",
    "1Ki": "1Kgs", "2Ki": "2Kgs", "1Ch": "1Chr", "2Ch": "2Chr", "Ezr": "Ezra",
    "Neh": "Neh", "Est": "Esth", "Job": "Job", "Psa": "Ps", "Pro": "Prov",
    "Ecc": "Eccl", "Sng": "Song", "Isa": "Isa", "Jer": "Jer", "Lam": "Lam",
    "Ezk": "Ezek", "Dan": "Dan", "Hos": "Hos", "Jol": "Joel", "Amo": "Amos",
    "Oba": "Obad", "Jon": "Jonah", "Mic": "Mic", "Nam": "Nah", "Hab": "Hab",
    "Zep": "Zeph", "Hag": "Hag", "Zec": "Zech", "Mal": "Mal",
    "Mat": "Matt", "Mrk": "Mark", "Luk": "Luke", "Jhn": "John", "Act": "Acts",
    "Rom": "Rom", "1Co": "1Cor", "2Co": "2Cor", "Gal": "Gal", "Eph": "Eph",
    "Php": "Phil", "Col": "Col", "1Th": "1Thess", "2Th": "2Thess",
    "1Ti": "1Tim", "2Ti": "2Tim", "Tit": "Titus", "Phm": "Phlm", "Heb": "Heb",
    "Jas": "Jas", "1Pe": "1Pet", "2Pe": "2Pet", "1Jn": "1John", "2Jn": "2John",
    "3Jn": "3John", "Jud": "Jude", "Rev": "Rev",
}
OSIS_BOOKS = [
    "Gen", "Exod", "Lev", "Num", "Deut", "Josh", "Judg", "Ruth", "1Sam", "2Sam",
    "1Kgs", "2Kgs", "1Chr", "2Chr", "Ezra", "Neh", "Esth", "Job", "Ps", "Prov",
    "Eccl", "Song", "Isa", "Jer", "Lam", "Ezek", "Dan", "Hos", "Joel", "Amos",
    "Obad", "Jonah", "Mic", "Nah", "Hab", "Zeph", "Hag", "Zech", "Mal",
    "Matt", "Mark", "Luke", "John", "Acts", "Rom", "1Cor", "2Cor", "Gal", "Eph",
    "Phil", "Col", "1Thess", "2Thess", "1Tim", "2Tim", "Titus", "Phlm", "Heb",
    "Jas", "1Pet", "2Pet", "1John", "2John", "3John", "Jude", "Rev",
]
BOOK_ORDER = {b: i for i, b in enumerate(OSIS_BOOKS)}

REF_RE = re.compile(r"^([1-3]?[A-Za-z]{2,3})\.(\d+)\.(\d+)([a-z]?)$")
UNAME_REF_RE = re.compile(r"@([1-3]?[A-Za-z]{2,3})\.(\d+)\.(\d+)")
HEAD_RE = re.compile(r"^[^\s@=]+@[1-3]?[A-Za-z]{2,3}\.\d+\.\d+[^=]*=[HG]\d+[A-Za-z]?$")
# 이름꼴 종류 가운데 "그 사람을 이름으로 부른 자리"로 보는 것.
#   Group(…사람, 종족형) · Mentioned(이름 없이 가리킴) · LXX addition · Form(verb) 는 인물 표시에 쓰지 않는다.
NAME_SIGS = {
    "Named", "Greek", "Spelled", "Aramaic", "Name combined", "Spelled combined",
    "Aramaic combined", "(same form with Variant)", "(same form with alt. meaning)",
    "(same ref[s] with alt Tags)", "(same ref[s] with Variant)",
}


def ref_key(osis: str):
    """정경 순서 정렬 키. 'Judg.6.11' -> (6, 6, 11)"""
    b, c, v = osis.rsplit(".", 2)
    return (BOOK_ORDER[b], int(c), int(v))


def parse_refs(cell: str):
    """'Jdg.6.22a; Jdg.6.22b; Num.13.8,16; LXX.Est.3.1' -> [('Judg.6.22','a'), …] (LXX 전용 절은 뺀다)"""
    out = []
    for raw in cell.split(";"):
        raw = raw.strip()
        if not raw or raw.startswith("LXX"):
            continue
        parts = raw.split(",")
        m = REF_RE.match(parts[0].strip())
        if not m or m.group(1) not in TIPNR2OSIS:
            continue
        book, ch = TIPNR2OSIS[m.group(1)], int(m.group(2))
        out.append((f"{book}.{ch}.{int(m.group(3))}", m.group(4)))
        for extra in parts[1:]:            # 'Num.13.8,16' 처럼 절만 덧붙인 드문 표기
            extra = extra.strip()
            if extra.isdigit():
                out.append((f"{book}.{ch}.{int(extra)}", ""))
    return out


def parse_names(cell: str):
    """'Gideon =ESV,NIV; Gedeon =KJV' -> [('Gideon', {'ESV','NIV'}), ('Gedeon', {'KJV'})]

    꼬리표가 없으면 세 역본 공통으로 본다. 'Israel,Israelite' 처럼 쉼표로 이은 것은 따로 센다.
    '[ ]' (그 역본에 낱말이 없음) 는 버린다.
    """
    out = []
    for part in cell.split(";"):
        part = part.strip()
        if not part:
            continue
        if "=" in part:
            names, tags = part.rsplit("=", 1)
            tagset = {t.strip() for t in tags.split(",") if t.strip()}
        else:
            names, tagset = part, {"ESV", "KJV", "NIV"}
        for nm in names.split(","):
            nm = nm.strip()
            if not nm or nm == "[ ]":
                continue
            out.append((nm, tagset))
    return out


def _parent(cell: str):
    """'Joash@Jdg.6.11- + ' -> ({'uname': 'Joash@Jdg.6.11-', 'flag': ''}, None)

    꼬리표: (?) 불확실, (a) 실제 부모가 아니라 조상, (d) 후손 집단, (f) 창건자.
    """
    def one(s):
        s = s.strip()
        if not s:
            return None
        m = re.match(r"^(.*?)(\((\?|a|d|f)\))?$", s)
        name, flag = m.group(1).strip(), m.group(3) or ""
        name = name.split("=")[0].strip()
        return {"uname": name, "flag": flag} if name else None
    if "+" in cell:
        f, m = cell.split("+", 1)
    else:
        f, m = cell, ""
    return one(f), one(m)


def load_records(path: Path = TIPNR_PATH, kinds=("PERSON",)):
    """TIPNR 항목을 종류별로 읽는다. kinds 는 구역 이름의 앞부분 (PERSON · PLACE · OTHER · PLACE+PERSON …).

    [{kind, id, uname, en, first, desc, sex, father, mother, tribe, forms}]
    forms: [{sig, uniq, alt, dstrong, estrong, orig, names, refs}]
    """
    text = path.read_text(encoding="utf-8-sig", errors="replace")
    records, cur, kind = [], None, None
    for raw in text.split("\n"):
        line = raw.rstrip("\r")
        if line.startswith("$="):
            kind = line.split("\t")[0].lstrip("$=").strip()
            cur = None
            if kind.startswith(tuple(kinds)):
                cur = {"head": None, "forms": [], "kind": kind}
            continue
        if cur is None:
            continue
        cells = line.split("\t")
        if cur["head"] is None:
            # 머리줄은 `이름@책.장.절…=uStrong` 꼴이다. 파일 앞의 형식 설명문은 여기서 걸러진다.
            if not HEAD_RE.match(cells[0].strip()):
                continue
            cells += [""] * (9 - len(cells))
            uname, _, ustrong = cells[0].strip().partition("=")
            m = UNAME_REF_RE.search(uname)
            first = (f"{TIPNR2OSIS[m.group(1)]}.{int(m.group(2))}.{int(m.group(3))}"
                     if m and m.group(1) in TIPNR2OSIS else None)
            father, mother = _parent(cells[2])
            cur["head"] = True
            cur.update({
                "id": ustrong.strip(), "uname": uname.strip(), "en": uname.split("@")[0].strip(),
                "first": first, "desc": cells[1].strip(), "sex": cells[8].strip(),
                "father": father, "mother": mother, "tribe": cells[6].strip(),
            })
            records.append(cur)
            continue
        if line.startswith("– Total"):
            cur = None                     # @Brief 등 서술문은 읽지 않는다
            continue
        if line.startswith("–") and len(cells) >= 5:
            sig = cells[0].lstrip("–").strip()
            uniq = cells[1].strip()
            alt = uniq.split("|", 1)[0].strip() if "|" in uniq else None
            strongs = cells[2].strip()
            dstrong, _, rest = strongs.partition("«")
            estrong, _, orig = rest.partition("=")
            cur["forms"].append({
                "sig": sig, "uniq": uniq, "alt": alt,
                "dstrong": dstrong.strip(), "estrong": estrong.strip(), "orig": orig.strip(),
                "names": parse_names(cells[3]), "refs": parse_refs(cells[4]),
            })
    for p in records:
        p.pop("head", None)
    return records


def load_people(path: Path = TIPNR_PATH):
    """TIPNR 의 PERSON(s) 항목 전부 (PLACE+PERSON 겸용 항목은 들어가지 않는다)."""
    return load_records(path, kinds=("PERSON",))


def load_non_people(path: Path = TIPNR_PATH):
    """PERSON 이 아닌 항목 (PLACE · OTHER · EXCLUDED OTHER · PLACE+PERSON). 인물 표시에는 쓰지 않고,
    "이 절의 이 낱말은 TIPNR 이 지명·신 이름 등으로 이미 설명한다"를 가리는 데만 쓴다."""
    return load_records(path, kinds=("PLACE", "OTHER", "EXCLUDED"))


if __name__ == "__main__":
    ps = load_people()
    n_forms = sum(len(p["forms"]) for p in ps)
    n_refs = sum(len(f["refs"]) for p in ps for f in p["forms"])
    print(f"인물 항목 {len(ps):,}개 · 이름꼴 {n_forms:,}개 · 절 참조 {n_refs:,}건")
