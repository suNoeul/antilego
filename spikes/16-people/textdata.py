"""배포된 본문(web/data/<역본>/books)을 읽는다.

인물 연결은 **화면에 실제로 나가는 본문**을 기준으로 해야 위치(s, e)가 맞는다.
그래서 `data/raw` 의 전자본이 아니라 `web/data/krv/books/*/*.json` 을 읽는다
(Spike 01 의 build.py 가 31,102절 전수 대조로 원문과 같음을 보증한 파일이다).
지명 구간(mentions)도 같은 파일에 있으므로 인물 구간이 지명과 겹치는지 여기서 판단한다.

이 모듈은 읽기만 한다. web/data 의 기존 파일을 고치지 않는다.
"""
from __future__ import annotations

import json
from pathlib import Path

from tipnr import OSIS_BOOKS

ROOT = Path(__file__).resolve().parents[2]
WEB_DATA = ROOT / "web" / "data"


def load_version(ver: str = "krv"):
    """{osisID: {"text": str, "places": [(s, e, place_id)]}} 와 장 목록 [(book, ch, [절번호])]"""
    verses, chapters = {}, []
    base = WEB_DATA / ver / "books"
    for book in OSIS_BOOKS:
        files = sorted((base / book).glob("*.json"), key=lambda p: int(p.stem))
        for path in files:
            obj = json.loads(path.read_text(encoding="utf-8"))
            nums = []
            for v in obj["verses"]:
                osis = f"{book}.{obj['chapter']}.{v['v']}"
                verses[osis] = {
                    "text": v["text"],
                    "places": [(m["s"], m["e"], m["p"]) for m in v.get("mentions", [])],
                }
                nums.append(v["v"])
            chapters.append((book, obj["chapter"], nums))
    return verses, chapters


def load_places():
    return json.loads((WEB_DATA / "places.json").read_text(encoding="utf-8"))


def load_index():
    return json.loads((WEB_DATA / "index.json").read_text(encoding="utf-8"))["books"]
