#!/usr/bin/env python3
"""TIPNR 인물 → 개역한글 표기 연결 (Spike 16).

  python3 spikes/16-people/link_ko.py            전체 실행. data/derived/people.ko.json 을 쓴다
  python3 spikes/16-people/link_ko.py --check    다시 만들어 저장본과 같은지만 본다 (쓰지 않음)
  python3 spikes/16-people/link_ko.py --report   검토용 표(data/raw/work/people/*.tsv)도 쓴다

입력
  data/raw/stepbible/TIPNR.txt             git 에 없음. Spike 00 의 fetch.sh 가 받는다
  web/data/krv/books/*/*.json              배포본 본문과 지명 구간 (읽기만 한다)
  data/derived/people.ko.overrides.json    사람이 고친 것. 항목마다 근거 구절이 있다
출력
  data/derived/people.ko.json              인물 · 이름 표기 · 절별 표시 위치 · 통계

방법 (Spike 00 의 "절 단위 제약"을 그대로 잇고, 근거를 하나 더한다)
  1. TIPNR 은 이름꼴마다 그 사람이 나오는 절을 전부 적어 두었다. 그 절 안에서만 찾는다.
  2. 그 절의 어절 앞머리 가운데, 이름의 소리(영문·원어 표기)와 가장 닮은 것을 고른다 (translit.py).
  3. 닮음이 높으면(T_AUTO) 받아들이고, 어중간하면 그 이름꼴의 절 대부분에서 같은 표기가
     나올 때만 받아들인다. 그 밖은 보여주지 않는다.
  4. 그 표기가 성경 전체에서 주로 이름으로 쓰이는지 본다 (`우리`·`누가`·`있다` 같은 낱말 걸러내기).
  5. 절마다 표시 위치를 정한다. 지명 구간과 겹치면 건드리지 않고, 같은 절에 같은 표기의
     다른 사람이 있으면 보여주지 않는다.
"""
from __future__ import annotations

import hashlib
import json
import pickle
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import policy          # noqa: E402
import textdata        # noqa: E402
import tipnr           # noqa: E402
import translit        # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
DERIVED = ROOT / "data" / "derived"
OUT = DERIVED / "people.ko.json"
OVERRIDES = DERIVED / "people.ko.overrides.json"
WORK = ROOT / "data" / "raw" / "work" / "people"

HANGUL_RUN = re.compile(r"[가-힣]+")
MAX_SYL = 9            # 이름 표기 후보의 최대 음절 수 (느부갓네살 5, 므로닥발라단 6, 마헬살랄하스바스 8)


# ============================================================ 본문 색인

class Occ:
    """절 안의 후보 한 자리. [s, e) 는 이름만 (조사 제외)."""
    __slots__ = ("s", "e", "tail", "tok_e", "in_place")

    def __init__(self, s, e, tail, tok_e, in_place):
        self.s, self.e, self.tail, self.tok_e, self.in_place = s, e, tail, tok_e, in_place


class VerseIndex:
    def __init__(self, verses):
        self.verses = verses
        self._cache = {}
        self._starts = {}

    def cands(self, ref):
        """{표기: [Occ, …]} — 어절 앞머리이고 뒤가 조사·서술격으로 끝나는 모든 자리."""
        hit = self._cache.get(ref)
        if hit is not None:
            return hit
        v = self.verses.get(ref)
        if v is None:
            return None
        text, places = v["text"], v["places"]
        toks = [(m.start(), m.group()) for m in HANGUL_RUN.finditer(text)]
        out = defaultdict(list)

        def add(surface, s, e, tail, tok_e):
            in_place = any(s < pe and ps < e for ps, pe, _ in places)
            out[surface].append(Occ(s, e, tail, tok_e, in_place))

        for i, (s, run) in enumerate(toks):
            for n in range(1, min(len(run), MAX_SYL) + 1):
                if policy.tail_ok(run[n:]):
                    add(run[:n], s, s + n, run[n:], s + len(run))
            # 띄어 쓴 두 낱말 이름 (구산 리사다임 · 아도니 베섹 · 디글랏 빌레셀)
            if i + 1 < len(toks) and 2 <= len(run) <= 4:
                s2, run2 = toks[i + 1]
                if s2 == s + len(run) + 1 and text[s2 - 1] == " ":
                    for n in range(2, min(len(run2), MAX_SYL - len(run)) + 1):
                        if policy.tail_ok(run2[n:]):
                            add(run + " " + run2[:n], s, s2 + n, run2[n:], s2 + len(run2))
        out = dict(out)
        self._cache[ref] = out
        self._starts[ref] = {}
        for surface, occs in out.items():
            for o in occs:
                self._starts[ref].setdefault(o.s, []).append(o.e)
        return out

    def has_shorter(self, ref, occ):
        """같은 자리에서 시작하는 더 짧은 후보가 있는가 (= 이 후보의 끝부분이 조사로도 읽힌다)."""
        return any(e < occ.e for e in self._starts[ref].get(occ.s, ()))


# ============================================================ 이름꼴

class Form:
    __slots__ = ("pid", "fi", "sig", "names", "tagged", "orig", "refs", "excl", "variants",
                 "choice", "status", "kind")

    def __init__(self, pid, fi, raw, excl, kind="PERSON"):
        self.pid, self.fi, self.sig = pid, fi, raw["sig"]
        self.tagged = raw["names"]
        self.names = []
        for n, _ in raw["names"]:
            if n not in self.names:
                self.names.append(n)
        self.orig = raw["orig"]
        self.refs = Counter(r for r, _ in raw["refs"])       # 절 -> TIPNR 언급 수 (a, b, …)
        self.excl = excl
        self.kind = kind
        self.variants = translit.name_variants(self.names, self.orig)
        self.choice = {}       # 절 -> (표기, 닮음)
        self.status = {}       # 절 -> 판정 문자열


def build_forms(people):
    forms = []
    for p in people:
        pex = policy.person_exclusion(p)
        for fi, raw in enumerate(p["forms"]):
            forms.append(Form(p["id"] if not pex or pex[0] != "unnamed" else p["uname"], fi, raw,
                              pex or policy.form_exclusion(raw)))
    return forms


JOSA_PENALTY = 0.05
_SIM_CACHE = {}
SIM_CACHE_FILE = WORK / "simcache.pickle"      # data/raw 아래라 git 에 들어가지 않는다


def _cache_key():
    return hashlib.sha256(Path(translit.__file__).read_bytes()).hexdigest()


def load_sim_cache():
    """소리 닮음은 translit.py 만으로 정해진다. 그 파일이 그대로면 지난번 계산을 다시 쓴다
    (전체 실행 80초 → 10초쯤). 캐시가 없거나 낡았으면 조용히 새로 계산한다."""
    try:
        key, data = pickle.loads(SIM_CACHE_FILE.read_bytes())
    except (OSError, ValueError, EOFError, pickle.PickleError):
        return
    if key == _cache_key():
        _SIM_CACHE.update(data)


def save_sim_cache():
    WORK.mkdir(parents=True, exist_ok=True)
    SIM_CACHE_FILE.write_bytes(pickle.dumps((_cache_key(), _SIM_CACHE), protocol=4))


def choose(form, vindex):
    """이름꼴의 절마다 가장 닮은 표기를 고른다. form.choice[절] = (표기, 닮음)

    같은 어절을 두 가지로 읽을 수 있을 때가 있다 (`스데반이` = 스데반+이 / 스데반이).
    짧게 읽은 쪽도 후보이면 길게 읽은 쪽의 점수를 조금 깎는다. 진짜 이름이 조사처럼 끝나는
    경우(시므이 · 엘리야 · 예레미야)는 짧게 읽으면 닮음이 0.08 넘게 떨어지므로 그대로 이긴다.
    """
    sims = _SIM_CACHE.setdefault(tuple(form.variants), {})
    for ref in form.refs:
        c = vindex.cands(ref)
        if not c:
            continue
        best = None
        for surface, occs in c.items():
            sim = sims.get(surface)
            if sim is None:
                sim = sims[surface] = translit.best_similarity(form.variants, surface)
            if sim < policy.T_REVIEW:
                continue
            score = sim
            if any(o.e - o.s > 1 and vindex.has_shorter(ref, o) for o in occs):
                score -= JOSA_PENALTY
            key = (round(score, 4), -len(surface))
            if best is None or key > best[0]:
                best = (key, surface, sim)
        if best:
            form.choice[ref] = (best[1], best[2])


def syllables(surface):
    return sum(1 for ch in surface if policy.is_hangul(ch))


# ============================================================ 오버라이드

def load_overrides():
    if not OVERRIDES.exists():
        return {"names": [], "scopes": [], "verses": []}
    ov = json.loads(OVERRIDES.read_text(encoding="utf-8"))
    for key in ("names", "scopes", "verses"):
        for item in ov.get(key, []):
            ev = item.get("evidence")
            assert ev and isinstance(ev, list) and all(isinstance(x, str) for x in ev), \
                f"오버라이드에 근거 구절이 없습니다: {item}"
            assert item.get("note"), f"오버라이드에 설명이 없습니다: {item}"
    return {k: ov.get(k, []) for k in ("names", "scopes", "verses")}


def parse_range(spec):
    """'Gen.25.19-Gen.50.26' · 'Gen.29-Gen.50' · 'Matt.1' -> (정렬키 시작, 정렬키 끝)"""
    def key(s, hi):
        parts = s.split(".")
        book = tipnr.BOOK_ORDER[parts[0]]
        ch = int(parts[1]) if len(parts) > 1 else (999 if hi else 0)
        vs = int(parts[2]) if len(parts) > 2 else (999 if hi else 0)
        return (book, ch, vs)
    a, _, b = spec.partition("-")
    return key(a, False), key(b or a, True)


# ============================================================ 본 처리

def run(report=False):
    people = tipnr.load_people()
    by_id = {}
    for p in people:
        by_id.setdefault(p["id"], p)
    verses, chapters = textdata.load_version("krv")
    vindex = VerseIndex(verses)
    ov = load_overrides()

    forms = build_forms(people)
    named = [f for f in forms if f.sig in tipnr.NAME_SIGS and f.names]

    # ---- 1. 절마다 가장 닮은 표기
    for f in named:
        choose(f, vindex)

    # 인물이 아닌 TIPNR 항목(지명·신 이름 등)도 같은 방식으로 표기를 찾아 둔다.
    # 인물 표시에는 쓰지 않고, "이 낱말은 이름으로 설명된다"를 세는 데만 쓴다.
    others = []
    for r in tipnr.load_non_people():
        for fi, raw in enumerate(r["forms"]):
            if raw["names"]:
                o = Form(r["id"], fi, raw, ("non-person", r["kind"]), kind=r["kind"])
                choose(o, vindex)
                others.append(o)
    for f in forms:                  # 인물의 종족형(레위 사람 · 헷 족속)도 "이름으로 설명되는 자리"다
        if f.sig not in tipnr.NAME_SIGS and f.names:
            f.kind = "GROUPFORM"
            choose(f, vindex)
            others.append(f)

    # ---- 오버라이드: 이름 표기
    forced = defaultdict(list)      # pid -> [(ko, en 또는 None)]
    suppressed_names = []           # (pid, en 또는 None, ko 또는 None)
    for item in ov["names"]:
        if item["cat"] in ("add", "fix"):
            forced[item["id"]].append((item["ko"], item.get("en")))
        elif item["cat"] == "suppress":
            suppressed_names.append((item["id"], item.get("en"), item.get("ko")))
    for f in named:
        for pid, en, ko in suppressed_names:
            if f.pid == pid and (en is None or en in f.names):
                if ko is None:
                    f.excl = f.excl or ("override", "오버라이드로 숨김")
                else:
                    for ref in [r for r, (s, _) in f.choice.items() if s == ko]:
                        del f.choice[ref]
        for ko, en in forced.get(f.pid, []):
            if en is not None and en not in f.names:
                continue
            for ref in f.refs:
                c = vindex.cands(ref)
                if c and ko in c:
                    cur = f.choice.get(ref)
                    if cur is None or cur[0] != ko:
                        f.choice[ref] = (ko, 1.0)
    forced_set = {(pid, ko) for pid, lst in forced.items() for ko, _ in lst}

    # ---- 2. 이름꼴 단위 판정 (닮음 · 쓰임새)
    for f in named:
        cnt = Counter(s for s, _ in f.choice.values())
        n = len(f.refs)
        modal = max(cnt.items(), key=lambda kv: (kv[1], max(sim for s, sim in f.choice.values() if s == kv[0])))[0] if cnt else None
        modal_sim = max((sim for s, sim in f.choice.values() if s == modal), default=0.0)
        for ref, (surface, sim) in f.choice.items():
            if (f.pid, surface) in forced_set:
                f.status[ref] = "ok"
            elif syllables(surface) < 2:
                f.status[ref] = "short"                 # 1음절 이름은 사람이 확인한 것만 (Spike 01 의 규칙)
            elif sim >= policy.T_AUTO:
                # 이 이름꼴의 대표 표기보다 뚜렷이 덜 닮은 다른 낱말이면, 이름이 이 절에 없는 것으로 본다
                if surface != modal and cnt[modal] >= 2 and sim < modal_sim - 0.04:
                    f.status[ref] = "absent"
                else:
                    f.status[ref] = "ok"
            elif cnt[surface] >= policy.SUPPORT_MIN_VERSES and cnt[surface] / n >= policy.SUPPORT_MIN_COVER:
                f.status[ref] = "ok"                    # 닮음은 어중간하지만 쓰임새가 받쳐 준다
            else:
                f.status[ref] = "low"

    # ---- 3. 표기가 주로 이름으로 쓰이는가
    explained = defaultdict(set)     # 표기 -> TIPNR 이 이름으로 설명하는 절
    for f in named + others:
        for ref, (surface, sim) in f.choice.items():
            if f.kind != "PERSON":
                if sim >= policy.T_AUTO:
                    explained[surface].add(ref)
            elif f.status.get(ref) == "ok":
                explained[surface].add(ref)
    wanted = set(explained)
    occurs = defaultdict(set)        # 표기 -> 지명 구간 밖에 그 표기가 있는 절
    for ref in verses:
        c = vindex.cands(ref)
        for surface in c.keys() & wanted:
            if any(not o.in_place for o in c[surface]):
                occurs[surface].add(ref)
    precision = {}
    for surface in wanted:
        total = occurs[surface] | explained[surface]
        precision[surface] = (len(explained[surface]) / len(total), len(total) - len(explained[surface]))
    for f in named:
        for ref, (surface, sim) in f.choice.items():
            if f.status[ref] == "ok" and (f.pid, surface) not in forced_set:
                prec, unexplained = precision[surface]
                if prec < policy.PRECISION_MIN and unexplained > 2:
                    f.status[ref] = "common"

    # 알려진 이름 표기 전체 (더 긴 이름의 일부인지 가리는 데 쓴다)
    lexicon = set()
    for f in named + others:
        for ref, (surface, sim) in f.choice.items():
            if (f.kind != "PERSON" and sim >= policy.T_AUTO) or f.status.get(ref) == "ok":
                lexicon.add(surface)

    # ---- 오버라이드: 범위 · 절
    scopes = defaultdict(list)
    for item in ov["scopes"]:
        scopes[item["id"]].extend(parse_range(r) for r in item["only"])
    verse_ov = defaultdict(list)
    for item in ov["verses"]:
        verse_ov[item["ref"]].append(item)

    def in_scope(pid, ref):
        rs = scopes.get(pid)
        if not rs:
            return True
        k = tipnr.ref_key(ref)
        return any(a <= k <= b for a, b in rs)

    # ---- 4. 절마다 표시 위치
    by_verse = defaultdict(list)
    for f in named:
        if f.excl:
            continue
        for ref in f.choice:
            if f.status[ref] == "ok":
                by_verse[ref].append(f)

    marks = {}                       # 절 -> [(s, e, pid, fi)]
    unit_result = {}                 # (pid, fi, 절) -> 판정
    conflicts = []
    for ref, fs in by_verse.items():
        text = verses[ref]["text"]
        c = vindex.cands(ref)
        claims = defaultdict(dict)   # 표기 -> {pid: Form}
        for f in fs:
            claims[f.choice[ref][0]].setdefault(f.pid, f)
        spans = []
        for surface, owners in claims.items():
            if surface in policy.NEVER_MARK:
                for f in owners.values():
                    unit_result[(f.pid, f.fi, ref)] = "never"
                continue
            fixed = [it for it in verse_ov.get(ref, []) if it.get("ko") == surface]
            if fixed and fixed[0]["cat"] == "suppress":
                for f in owners.values():
                    unit_result[(f.pid, f.fi, ref)] = "override-hidden"
                continue
            occs = c[surface]
            if len(owners) > 1:
                if fixed and fixed[0]["cat"] == "assign" and len(fixed[0]["ids"]) == len(occs):
                    for o, pid in zip(occs, fixed[0]["ids"]):
                        if pid and pid in owners:
                            spans.append((o, surface, owners[pid]))
                    continue
                conflicts.append((ref, surface, sorted(owners), len(occs)))
                for f in owners.values():
                    unit_result[(f.pid, f.fi, ref)] = "homonym"
                continue
            (f,) = owners.values()
            for o in occs:
                spans.append((o, surface, f))
        # 자리별 거르기
        kept = []
        for o, surface, f in spans:
            key = (f.pid, f.fi, ref)
            if o.in_place:
                unit_result.setdefault(key, "place")
                continue
            if not in_scope(f.pid, ref):
                unit_result.setdefault(key, "scope")
                continue
            longer = False
            for j in range(1, len(o.tail) + 1):
                if (surface + o.tail[:j]) in lexicon and policy.tail_ok(o.tail[j:]):
                    longer = True
                    break
            if longer:
                unit_result.setdefault(key, "longer-name")
                continue
            if not o.tail and text[o.tok_e:o.tok_e + 1] == " " and \
                    text[o.tok_e + 1:].startswith(policy.GROUP_NEXT):
                unit_result.setdefault(key, "group")
                continue
            kept.append((o, surface, f))
        # 겹치면 긴 쪽
        kept.sort(key=lambda t: (-(t[0].e - t[0].s), t[0].s))
        taken = []
        for o, surface, f in kept:
            key = (f.pid, f.fi, ref)
            clash = [t for t in taken if o.s < t[0].e and t[0].s < o.e]
            if clash:
                unit_result.setdefault(key, "overlap")
                continue
            taken.append((o, surface, f))
            unit_result[key] = "linked"
        if taken:
            marks[ref] = sorted((o.s, o.e, f.pid, f.fi) for o, surface, f in taken)

    # ---- 5. 단위별 판정 정리
    units = []       # (pid, fi, 절, TIPNR 언급 수, 판정, 표기, 닮음)
    for f in forms:
        for ref, k in f.refs.items():
            if ref not in verses:
                res = "no-verse"
            elif f.excl:
                res = "excluded:" + f.excl[0]
            elif f.sig not in tipnr.NAME_SIGS or not f.names:
                res = "excluded:not-a-name"
            elif (f.pid, f.fi, ref) in unit_result:
                res = unit_result[(f.pid, f.fi, ref)]
            elif ref not in f.choice:
                res = "none"
            else:
                res = f.status[ref]
            surface, sim = f.choice.get(ref, (None, None)) if f.sig in tipnr.NAME_SIGS else (None, None)
            units.append((f.pid, f.fi, ref, k, res, surface, sim))

    return {
        "people": people, "by_id": by_id, "forms": forms, "named": named, "verses": verses,
        "chapters": chapters, "marks": marks, "units": units, "conflicts": conflicts,
        "precision": precision, "lexicon": lexicon, "overrides": ov, "vindex": vindex,
    }


# ============================================================ 출력

def scope_of(ref):
    b, c, _ = ref.rsplit(".", 2)
    return b, int(c)


SCOPES = [
    ("삿 6–9장 (탐침)", lambda b, c: b == "Judg" and 6 <= c <= 9),
    ("사사기", lambda b, c: b == "Judg"),
    ("룻기", lambda b, c: b == "Ruth"),
    ("사무엘상", lambda b, c: b == "1Sam"),
    ("구약", lambda b, c: tipnr.BOOK_ORDER[b] < 39),
    ("신약", lambda b, c: tipnr.BOOK_ORDER[b] >= 39),
    ("성경 전체", lambda b, c: True),
]


def tally(units, pred):
    t = Counter()
    for pid, fi, ref, k, res, surface, sim in units:
        b, c = scope_of(ref)
        if pred(b, c):
            t[res] += k
    return t


def summarize(units):
    rows = []
    for name, pred in SCOPES:
        t = tally(units, pred)
        total = sum(t.values())
        excluded = sum(v for k, v in t.items() if k.startswith("excluded:"))
        eligible = total - excluded - t.get("no-verse", 0)
        linked = t.get("linked", 0)
        rows.append({"scope": name, "tipnr": total, "excluded": excluded, "eligible": eligible,
                     "linked": linked, "rate": round(linked / eligible, 4) if eligible else None,
                     "detail": dict(sorted(t.items()))})
    return rows


def build_output(R):
    people, by_id = R["people"], R["by_id"]
    uname_to_id = {}
    for p in people:
        uname_to_id.setdefault(p["uname"], p["id"])
    used = Counter()
    names_of = defaultdict(Counter)      # pid -> {(표기, fi): 표시 수}
    for ref, ms in R["marks"].items():
        text = R["verses"][ref]["text"]
        for s, e, pid, fi in ms:
            used[pid] += 1
            names_of[pid][(text[s:e], fi)] += 1
    out_people = {}
    form_by = {(f.pid, f.fi): f for f in R["forms"]}
    for pid in sorted(used):
        p = by_id[pid]

        def parent(x):
            if not x or x["flag"] in ("?", "a", "d", "f"):
                return None
            return uname_to_id.get(x["uname"])
        names = []
        for (ko, fi), n in sorted(names_of[pid].items(), key=lambda kv: (-kv[1], kv[0])):
            f = form_by[(pid, fi)]
            hit = next((x for x in names if x["ko"] == ko), None)
            if hit:
                hit["n"] += n
                for en in f.names:
                    if en not in hit["en"]:
                        hit["en"].append(en)
            else:
                names.append({"ko": ko, "en": list(f.names), "n": n})
        out_people[pid] = {
            "tipnr": p["uname"], "en": p["en"].replace("_", " "), "sex": p["sex"][:1],
            "father": parent(p["father"]), "mother": parent(p["mother"]),
            "first": p["first"], "names": names, "n": used[pid],
        }
    summary = summarize(R["units"])
    return {
        "meta": {
            "source": "STEPBible TIPNR (CC BY 4.0), Tyndale House Cambridge — www.STEPBible.org",
            "tipnr_commit": "f33902054f5189c8ab64940b11b36e883d9c7bd3",
            "text": "web/data/krv (개역한글, 31,102절)",
            "note": "자동 결과에 people.ko.overrides.json 을 반영한 것. 이 파일을 손으로 고치지 않는다.",
            "thresholds": {"auto": policy.T_AUTO, "review": policy.T_REVIEW,
                           "support_min_verses": policy.SUPPORT_MIN_VERSES,
                           "support_min_cover": policy.SUPPORT_MIN_COVER,
                           "precision_min": policy.PRECISION_MIN},
            "overrides": {k: len(v) for k, v in R["overrides"].items()},
            "people": len(out_people), "marks": sum(len(v) for v in R["marks"].values()),
            "verses": len(R["marks"]),
            "summary": summary,
        },
        "people": out_people,
        "marks": marks_by_chapter(R["marks"]),
    }


def marks_by_chapter(marks):
    """{'Judg.6': [[절, s, e, 인물 ID], …]} — s, e 는 web/data/krv 의 절 본문 글자 위치."""
    out = {}
    for ref, ms in sorted(marks.items(), key=lambda kv: tipnr.ref_key(kv[0])):
        ch, v = ref.rsplit(".", 1)
        out.setdefault(ch, []).extend([int(v), s, e, pid] for s, e, pid, fi in ms)
    return out


def dump(obj):
    """한 줄에 인물 하나, 한 줄에 장 하나. 바뀐 곳을 git diff 로 볼 수 있게 한다."""
    def line(x):
        return json.dumps(x, ensure_ascii=False, separators=(",", ":"))
    parts = ['{"meta":' + json.dumps(obj["meta"], ensure_ascii=False, indent=1)]
    for key in ("people", "marks"):
        rows = ",\n".join(f"{line(k)}:{line(v)}" for k, v in obj[key].items())
        parts.append(f'"{key}":{{\n{rows}\n}}')
    return ",\n".join(parts) + "}\n"


def write_report(R):
    WORK.mkdir(parents=True, exist_ok=True)
    form_by = {(f.pid, f.fi): f for f in R["forms"]}
    with (WORK / "units.tsv").open("w", encoding="utf-8") as fh:
        fh.write("pid\tfi\tref\tk\tresult\tsurface\tsim\tnames\n")
        for pid, fi, ref, k, res, surface, sim in R["units"]:
            f = form_by[(pid, fi)]
            fh.write(f"{pid}\t{fi}\t{ref}\t{k}\t{res}\t{surface or ''}\t{'' if sim is None else round(sim, 3)}\t{'/'.join(f.names)}\n")
    with (WORK / "conflicts.tsv").open("w", encoding="utf-8") as fh:
        for ref, surface, owners, n in R["conflicts"]:
            fh.write(f"{ref}\t{surface}\t{','.join(owners)}\t{n}\t{R['verses'][ref]['text']}\n")
    with (WORK / "precision.tsv").open("w", encoding="utf-8") as fh:
        for surface, (prec, unexpl) in sorted(R["precision"].items(), key=lambda kv: kv[1][0]):
            fh.write(f"{surface}\t{prec:.3f}\t{unexpl}\n")


def main(argv):
    load_sim_cache()
    before = sum(map(len, _SIM_CACHE.values()))
    R = run()
    if sum(map(len, _SIM_CACHE.values())) != before:
        save_sim_cache()
    out = build_output(R)
    text = dump(out)
    for row in out["meta"]["summary"]:
        rate = "–" if row["rate"] is None else f"{row['rate'] * 100:.1f}%"
        print(f"  {row['scope']:<14} TIPNR 언급 {row['tipnr']:>6,} · 제외 {row['excluded']:>5,} · "
              f"대상 {row['eligible']:>6,} · 연결 {row['linked']:>6,} ({rate})")
    print(f"  인물 {out['meta']['people']:,}명 · 표시 {out['meta']['marks']:,}곳 · 절 {out['meta']['verses']:,}개 · "
          f"같은 절 동명이인 {len(R['conflicts'])}건")
    if "--report" in argv:
        write_report(R)
        print(f"  검토용 표: {WORK}")
    if "--check" in argv:
        if not OUT.exists() or OUT.read_text(encoding="utf-8") != text:
            print("FAIL: data/derived/people.ko.json 이 다시 만든 결과와 다릅니다", file=sys.stderr)
            return 1
        print("  OK: 저장본과 같음")
        return 0
    OUT.write_text(text, encoding="utf-8")
    print(f"  -> {OUT.relative_to(ROOT)} ({len(text.encode('utf-8')) / 1024:.0f} KB)")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
