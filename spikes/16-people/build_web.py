#!/usr/bin/env python3
"""연결 결과(data/derived/people.ko.json, people.en.json)를 화면이 읽는 책별 파일로 나눈다.

  python3 spikes/16-people/build_web.py            web/data/lab/people/<역본>/<책>.json 을 만든다
  python3 spikes/16-people/build_web.py --check    저장본과 같은지만 본다

책 파일 하나의 꼴 (사람 번호는 그 파일 안에서만 쓰는 차례다):
  marks   {장: [[절, 시작, 끝, 사람 번호], …]}      시작·끝은 그 역본 절 본문의 글자 위치
  people  [{id, sex, names, father, mother, first, same}]
            names   본문의 표기마다 다른 언어의 이름 {"기드온": "Gideon", "여룹바알": "Jerubbaal"} (나온 순서).
                    영어 역본에서는 거꾸로 {"Gideon": "기드온"}
            father  이 책을 읽는 사람이 볼 표기. 부모가 여러 이름으로 나오면 이 책에서 쓰인 것을 고른다
            first   성경에서 처음 표시된 절
            same    표기마다 이름이 같은 다른 사람 {"요아스": [모두 몇 명, [others 번호, …]]}
  others  [[성별, 아버지, 어머니, 그 표기로 처음 나오는 절]]
TIPNR 의 사실(이름·부모·성별·절)만 옮기고 설명문은 옮기지 않는다.
"""
import json
import sys
from collections import Counter, defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(HERE))
import policy   # noqa: E402
import tipnr    # noqa: E402

DERIVED = ROOT / "data" / "derived"
OUT = ROOT / "web" / "data" / "lab" / "people"
VERSIONS = ("krv", "kjv", "bsb")
SAME_MAX = 3        # "다른 요아스" 줄에 이름을 드는 사람 수. 나머지는 몇 명인지만 적는다


def chapter_key(key):
    b, c = key.split(".")
    return tipnr.BOOK_ORDER[b], int(c)


def build(ver):
    ko = json.loads((DERIVED / "people.ko.json").read_text(encoding="utf-8"))
    people = ko["people"]
    source = ko["marks"] if ver == "krv" else json.loads((DERIVED / "people.en.json").read_text(encoding="utf-8"))[ver]

    def other_name(pid, form):
        """개역한글 표기에는 영어 이름, 영어 표기에는 개역한글 이름"""
        names = people[pid]["names"]
        if ver == "krv":
            return next(n["en"][0] for n in names if n["ko"] == form)
        return next((n["ko"] for n in names if form in n["en"]), names[0]["ko"])

    at = defaultdict(list)                  # 사람 -> [(책 차례, 장, 절, 표기, 'Judg.6.11')]
    books = {b: {} for b in tipnr.BOOK_ORDER}   # 책 -> {장: [표시]}. 표시가 없는 책도 빈 파일을 둔다(404를 내지 않으려고)
    for key in sorted(source, key=chapter_key):
        book, ch = key.split(".")
        text = {v["v"]: v["text"] for v in
                json.loads((ROOT / f"web/data/{ver}/books/{book}/{ch}.json").read_text(encoding="utf-8"))["verses"]}
        books[book][ch] = source[key]
        for v, s, e, pid, *_ in source[key]:
            at[pid].append((tipnr.BOOK_ORDER[book], int(ch), v, text[v][s:e], f"{book}.{ch}.{v}"))
    holders = defaultdict(Counter)          # 표기 -> {사람: 표시 수}
    for pid, rows in at.items():
        for r in rows:
            holders[r[3]][pid] += 1

    def called(pid, child, book):
        """부모를 어느 이름으로 부를지: 이 책에서 자녀와 가까이 나온 표기 → 이 책의 표기 → 성경에서 자녀와 처음 가까이 나온 표기 → 가장 흔한 표기"""
        if not pid or pid not in at:
            return None
        rows, kids = at[pid], {(b, c, v + d) for b, c, v, *_ in at[child]
                               for d in range(-policy.PARENT_NEAR, policy.PARENT_NEAR + 1)}
        here = [r for r in rows if r[0] == tipnr.BOOK_ORDER[book]] if book else []
        for pick in ([r for r in here if r[:3] in kids], here, [r for r in rows if r[:3] in kids][:1], rows):
            if pick:
                n = Counter(r[3] for r in pick)
                return max(n, key=lambda w: (n[w], -next(i for i, r in enumerate(pick) if r[3] == w)))
        return None

    out = {}
    for book, chapters in books.items():
        order, seen = [], {}
        marks = {}
        for ch, ms in chapters.items():
            row = marks[ch] = []
            for v, s, e, pid, *_ in ms:
                if pid not in seen:
                    seen[pid] = len(order)
                    order.append(pid)
                row.append([v, s, e, seen[pid]])
        others, other_no, rows = [], {}, []
        for pid in order:
            p = people[pid]
            forms = list(dict.fromkeys(r[3] for r in at[pid]))
            item = {"id": pid, "sex": p["sex"], "names": {f: other_name(pid, f) for f in forms}, "first": at[pid][0][4]}
            for w in ("father", "mother"):
                name = called(p[w], pid, book)
                if name:
                    item[w] = name
            same = {}
            for f in dict.fromkeys(r[3] for r in at[pid] if r[0] == tipnr.BOOK_ORDER[book]):
                rest = [q for q in holders[f] if q != pid]
                if not rest:
                    continue
                rest.sort(key=lambda q: (q not in seen, -holders[f][q], at[q][0][:3], q))
                nos = []
                for q in rest[:SAME_MAX]:
                    o, ref = people[q], next(r[4] for r in at[q] if r[3] == f)     # 누른 이름이 실제로 적힌 절
                    if (q, ref) not in other_no:
                        other_no[q, ref] = len(others)
                        others.append([o["sex"], called(o["father"], q, None), called(o["mother"], q, None), ref])
                    nos.append(other_no[q, ref])
                same[f] = [len(rest), nos]
            if same:
                item["same"] = same
            rows.append(item)
        out[book] = {"book": book, "version": ver, "marks": marks, "people": rows, "others": others}
    return out


def dump(obj):
    """한 줄에 장 하나, 사람 하나. 바뀐 곳을 git diff 로 볼 수 있게 한다."""
    def line(x):
        return json.dumps(x, ensure_ascii=False, separators=(",", ":"))
    marks = ",\n".join(f"{line(c)}:{line(m)}" for c, m in obj["marks"].items())
    people = ",\n".join(line(p) for p in obj["people"])
    others = ",\n".join(line(o) for o in obj["others"])
    return (f'{{"book":{line(obj["book"])},"version":{line(obj["version"])},\n"marks":{{\n{marks}}},\n'
            f'"people":[\n{people}],\n"others":[\n{others}]}}\n')


def main(argv):
    files = {f"{v}/{b}.json": dump(o) for v in VERSIONS for b, o in build(v).items()}
    if "--check" in argv:
        have = {str(p.relative_to(OUT)): p.read_text(encoding="utf-8") for p in OUT.glob("*/*.json")}
        if have != files:
            bad = sorted(k for k in set(have) | set(files) if have.get(k) != files.get(k))
            print("FAIL: 다시 만든 결과와 다릅니다: " + " ".join(bad[:8]), file=sys.stderr)
            return 1
        print(f"OK: 저장본과 같음 ({len(files)}개)")
        return 0
    for old in OUT.glob("*/*.json"):
        if str(old.relative_to(OUT)) not in files:
            old.unlink()
    for name, text in files.items():
        (OUT / name).parent.mkdir(parents=True, exist_ok=True)
        (OUT / name).write_text(text, encoding="utf-8")
    for v in VERSIONS:
        sizes = sorted(((len(t.encode("utf-8")), n) for n, t in files.items() if n.startswith(v)), reverse=True)
        print(f"{v}: {len(sizes)}개 · 모두 {sum(s for s, _ in sizes) / 1024:.0f} KB · 큰 것 "
              + ", ".join(f"{n[4:-5]} {s / 1024:.0f} KB" for s, n in sizes[:3]))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
