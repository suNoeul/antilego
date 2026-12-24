#!/usr/bin/env python3
"""개역한글에서 연결한 인물을 영어 역본(KJV, BSB)의 같은 절로 옮긴다.

  python3 spikes/16-people/link_en.py            data/derived/people.en.json 을 만든다
  python3 spikes/16-people/link_en.py --check    저장본과 같은지만 본다

누가 나오는지는 people.ko.json 이 이미 정했다. 여기서는 그 절의 영어 본문에서 그 사람의 TIPNR 영어 이름을 낱말 그대로 찾기만 한다.
다음 자리는 표시하지 않는다: 지명 표시와 겹치는 곳, 같은 절에 철자가 같은 다른 사람·장소가 있는 곳,
지파·나라를 가리키는 곳(children of Israel), 사람의 뜻인지 개역한글과 수가 맞지 않는 곳.
개역한글에서 숨기기로 한 이름과 절마다 정한 것(people.ko.overrides.json)은 영어에서도 지킨다.
"""
import json
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(HERE))
import policy   # noqa: E402
import tipnr    # noqa: E402

DERIVED = ROOT / "data" / "derived"
OUT = DERIVED / "people.en.json"
VERSIONS = ("kjv", "bsb")
NEVER = {"Jesus", "Christ", "Lord", "LORD", "God", "GOD", "Jehovah", "Immanuel", "Emmanuel"}     # KJV 는 여호수아도 Jesus 로 적는다(행 7:45, 히 4:8)
# 읽어 보고 뺀 자리
SKIP = {
    ("kjv", "2Sam.21.8", "Michal"),     # 본문은 미갈, TIPNR 은 메랍으로 읽는다
    ("bsb", "Luke.3.33", "Admin"),      # `Admin, the son of Arni` 의 둘을 TIPNR 은 한 사람(람)으로 적었다
}
# 지파나 나라의 뜻으로 쓰인 자리. 그런 뜻이 있는 이름에만 적용한다.
GROUP_BEFORE = re.compile(r"(?:children|sons|descendants|house|houses|tribes?|half-tribe|land|people|men|man|daughters|elders|princes|leaders|rulers|"
                          r"captains|cities|towns|kings?|queen|kingdom|congregation|assembly|community|camp|host|army|armies|families|clans?|border|"
                          r"territory|region|hill country|mount|mountains?|remnant|virgin|daughter|all|fathers|firstborn|judges|Levites|"
                          r"wilderness|coasts?|portion|lot|inheritance|gate|standard|seed)(?: of| from)?(?: the)?(?: tribe of| children of)? $", re.I)
GROUP_AFTER = re.compile(r"^(?:ites?\b|, and Benjamin\b)")
# 사람 이름을 딴 땅·성·바위. 모든 이름에 적용한다.
LANDMARK_BEFORE = re.compile(r"(?:city of|rock(?: of)?|winepress of|stone of) $", re.I)


def english_names(ko, ov):
    """그 절에서 그 사람을 부르는 영어 철자(그 역본의 것이 먼저), 그리고 절마다 철자가 같은 다른 기록

    TIPNR 의 이름꼴에는 그 꼴이 나오는 절이 따로 적혀 있다. 그 절의 꼴만 쓴다. 모세의 이름꼴에는 `Manasseh`(삿 18:30 의 이문)가,
    베드로의 이름꼴에는 `he` 가 들어 있어서, 사람 단위로 모으면 다른 사람을 잇는다. 절이 적히지 않은 자리(번역이 보탠 이름)는 가장 흔한 꼴을 쓴다.
    """
    by_ref, usual = defaultdict(list), {}
    for p in tipnr.load_people():
        forms = []
        for form in p["forms"]:
            if policy.form_exclusion(form):
                continue
            # 이름이 아닌 것(he, son)과 족속의 꼴(Zerahite)은 뺀다
            spell = [(0 if "KJV" in used else 1, n) for n, used in form["names"]
                     if n[:1].isupper() and n not in NEVER and not re.search(r"ites?$", n)]
            if not spell:
                continue
            forms.append((len(form["refs"]), spell))
            for ref, *_ in form["refs"]:
                by_ref[p["id"], ref] += spell
        if forms:
            usual[p["id"]] = max(forms, key=lambda f: f[0])[1]
    # 숨기기로 한 이름의 영어 철자: 근거 구절에 나오는 꼴 가운데, 표시하고 있는 다른 이름의 철자가 아닌 것
    hidden = set()
    for o in ov["names"]:
        if o["cat"] != "suppress" or o["id"] not in ko["people"]:
            continue
        shown = {e for n in ko["people"][o["id"]]["names"] for e in n["en"]}
        at = [n for line in o["evidence"] for _, n in by_ref.get((o["id"], line.split(" ")[0]), ())]
        hidden |= {(o["id"], n) for n in ([o["en"]] if "en" in o else at) if n not in shown}

    rivals = defaultdict(set)               # (절, 철자) -> 그 절에 나온다고 TIPNR 이 적은 기록들
    for rec in list(tipnr.load_people()) + list(tipnr.load_non_people()):
        for form in rec["forms"]:
            for ref, *_ in form["refs"]:
                for name, _ in form["names"]:
                    rivals[ref, name].add(rec["id"])

    def names(ver, pid, ref):
        spell = by_ref.get((pid, ref)) or usual.get(pid, [])
        return [n for n in dict.fromkeys(n for _, n in (sorted(spell, key=lambda x: x[0]) if ver == "kjv" else spell))
                if (pid, n) not in hidden]
    return names, rivals


def link(ver, ko, group_ids, ruled, names, rivals):
    marks, stat = {}, Counter()
    for key, kms in ko["marks"].items():
        book, ch = key.split(".")
        verses = {v["v"]: v for v in json.loads((ROOT / f"web/data/{ver}/books/{book}/{ch}.json").read_text(encoding="utf-8"))["verses"]}
        row = []
        for v in sorted({m[0] for m in kms}):
            here = [m for m in kms if m[0] == v]
            want = Counter(m[3] for m in here)
            plain = Counter(m[3] for m in here if len(m) == 4)      # 원문에도 이름이 있는 것
            stat["대상"] += sum(plain.values())
            verse = verses.get(v)
            if not verse:
                stat["절 없음"] += sum(plain.values())
                continue
            text, ref = verse["text"], f"{key}.{v}"
            spell = defaultdict(set)
            for pid in want:
                for n in names(ver, pid, ref):
                    if (ver, ref, n) not in SKIP:
                        spell[n].add(pid)
            if not spell:
                continue
            pat = re.compile(r"(?<![A-Za-z-])(?:" + "|".join(re.escape(n) for n in sorted(spell, key=len, reverse=True)) + r")(?![A-Za-z-])")
            got, why = defaultdict(list), {}
            for m in pat.finditer(text):
                who = spell[m.group()]
                if len(who) > 1 or rivals[ref, m.group()] - who:
                    for pid in who:
                        why[pid] = "철자가 같은 다른 이름"
                    continue
                pid = next(iter(who))
                if any(p["s"] < m.end() and m.start() < p["e"] for p in verse.get("mentions") or ()):
                    why.setdefault(pid, "지명 표시")
                    continue
                if LANDMARK_BEFORE.search(text[:m.start()]) or (pid in group_ids and (
                        GROUP_BEFORE.search(text[:m.start()]) or GROUP_AFTER.search(text[m.end():]))):
                    why.setdefault(pid, "지파·땅의 뜻")
                    continue
                got[pid].append((m.start(), m.end()))
            for pid, k in want.items():
                spots = got.get(pid, [])
                if (pid in group_ids or ref in ruled) and len(spots) > k:       # 어느 것이 그 사람인지 가릴 수 없다
                    why[pid], spots = "수가 맞지 않음", []
                stat["연결"] += min(len(spots), plain[pid])
                joined = []                                     # Simon Peter, Pontius Pilate 는 한 이름으로 잇는다
                for s, e in spots:
                    if joined and text[joined[-1][1]:s] == " ":
                        joined[-1][1] = e
                    else:
                        joined.append([s, e])
                row += [[v, s, e, pid] for s, e in joined]
                stat["표시"] += len(joined)
                if len(spots) < plain[pid]:
                    stat[why.get(pid, "영어 절에 이름이 없음")] += plain[pid] - len(spots)
        if row:
            marks[key] = sorted(row)
    return marks, stat


def main(argv):
    ko = json.loads((DERIVED / "people.ko.json").read_text(encoding="utf-8"))
    ov = json.loads((DERIVED / "people.ko.overrides.json").read_text(encoding="utf-8"))
    names, rivals = english_names(ko, ov)
    group_ids = {s["id"] for s in ov["scopes"]}
    ruled = {v["ref"] for v in ov["verses"]}                # 같은 표기 가운데 일부만 그 사람인 절
    out, lines = {}, []
    for ver in VERSIONS:
        out[ver], st = link(ver, ko, group_ids, ruled, names, rivals)
        lines.append(f"  {ver}: 대상 {st['대상']:,} · 연결 {st['연결']:,} ({st['연결'] / st['대상']:.1%}) · 표시 {st['표시']:,} · "
                     + " · ".join(f"{k} {n}" for k, n in st.most_common() if k not in ("대상", "연결", "표시")))
    row = lambda x: json.dumps(x, ensure_ascii=False, separators=(",", ":"))    # noqa: E731
    text = "{" + ",\n".join(f'"{v}":{{\n' + ",\n".join(f'"{k}":{row(m)}' for k, m in out[v].items()) + "}" for v in VERSIONS) + "}\n"
    if "--check" in argv:
        same = OUT.exists() and OUT.read_text(encoding="utf-8") == text
        print("OK: 저장본과 같음" if same else "FAIL: 다시 만든 결과와 다릅니다")
        return 0 if same else 1
    OUT.write_text(text, encoding="utf-8")
    print("\n".join(lines) + f"\n  -> {OUT.relative_to(ROOT)} ({len(text.encode('utf-8')) / 1024:.0f} KB)")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
