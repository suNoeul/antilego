# Spike 17 — 가우시안 스플래팅 "현장 보기" 조사 (B3)

2026-12-24. 담당: Claude(Worker B3). Spike는 Codex 담당이지만, 순호 님의 2026-12-24 지시(Codex 한도 소진)로 Claude가 맡았다.

조사만 한 문서다. 코드와 화면은 만들지 않았고, 모델·장면 파일은 하나도 내려받지 않았다.
LEAD의 지시로 추가 조사를 멈추고 그때까지 확인한 내용만 정리했다. 확인하지 못한 항목은 **미확인**으로 남겼고, 맨 아래 "이어서 확인할 것"에 모았다.

## 읽는 법

주장마다 확인 수준을 적었다.

- **(원문)** 문서·라이선스 파일·공개 API 응답을 직접 받아서 읽었다.
- **(계산)** 원문에서 확인한 수치로 이 문서에서 계산했다.
- **(도구 경유)** 웹 가져오기 도구가 돌려준 내용만 봤다. 이 도구는 페이지를 가공해서 돌려주므로, 따옴표 안의 문장이라도 원문과 글자 단위로 대조하지 못했다. 뒤에서 원문 대조가 필요하다.
- **미확인** 확인하지 못했다.

조회일은 모두 2026-12-24다. 버전과 수치는 그날 기준이다.
후보 전체 목록(uid, 크기, 게시일)은 같은 폴더의 [`candidates.md`](candidates.md)에 있다.

## 결론 먼저

1. 라이선스가 분명하고 본문 장소와 바로 이어지는 **스플래팅 장면은 찾지 못했다.** SuperSplat 공개 장면 1,723개의 메타데이터를 훑었는데 76%가 내려받기 꺼짐이다. 성경 지명과 닿는 곳에서 내려받기가 허용된 것은 로마의 장면 몇 개(4세기의 막센티우스 바실리카, 팔라티노 언덕의 네로 시대 지하 회랑)와 데살로니가의 비잔틴 시대 유구 정도였다(모두 CC BY). 본문이 가리키는 자리가 아니거나 본문 시대 뒤의 건물이다.
2. 라이선스가 분명한 자료는 대부분 스플래팅이 아니라 **사진측량 메시**다(Sketchfab의 CC 모델). 가이사랴 총독 관저 터, 고린도 재판 자리, 아레오바고, 고린도 아폴론 신전이 있다. 메시는 스플래팅 뷰어 없이 Three.js만으로 보여 줄 수 있다.
3. 므깃도·하솔·라기스·가버나움·에베소 연극장은 3D 모델이 있지만 **보기 전용**이다(라이선스 없음). 링크만 걸 수 있다.
4. 뷰어는 Three.js와 한 화면에 섞으려면 Spark, 따로 띄우려면 SuperSplat Viewer가 현실적이다. 둘 다 MIT이고 빌드 없이 쓸 수 있으며, 뷰어 코드가 gzip 약 0.9~1.0MB다.
5. 휴대전화에서 무리 없는 크기는 문서들의 수치로 보면 가우시안 100만~200만 개다. SOG 형식으로 약 12~30MB에 해당한다. 실측은 하지 않았다.
6. **추천은 "외부 연결만"**(선택지 B)이다. 검수한 몇 곳의 링크를 지명 카드에 각주처럼 달고, `?lab=` 뒤에서 먼저 본다. 자체 호스팅 실험(선택지 C)은 순호 님이 권리를 가진 장면이 생길 때로 미룬다.

## 1. 자료

### 1.1 어디를 어떻게 찾았나

| 찾은 곳 | 방법 | 범위 |
|---|---|---|
| Sketchfab | 공개 검색 API로 메타데이터만 조회 (원문) | 검색어 약 260개. 내려받기 가능 여부, 라이선스, 게시일, 면 수, GLB 크기 |
| SuperSplat (superspl.at) | 검색 화면이 로그인 없이 부르는 주소로 메타데이터만 조회 (원문) | 검색어 약 190개, 중복 제거 1,723장면. 형식, 크기, 가우시안 수, 내려받기 설정 |
| Open Heritage 3D | 프로젝트 목록 598건과 개별 프로젝트 페이지 (원문) | 성경 관련 지역 17건 |
| 웹 검색 | 스플래팅 장면이 있는지 | 마사다, 에베소, 포로 로마노, 므깃도 |

주소와 조회 방법은 `candidates.md`의 "조회 방법"에 적었다.
Polycam, Luma, Scaniverse의 공개 장면은 조사하지 못했다(**미확인**).

### 1.2 라이선스 표시의 뜻

Sketchfab의 라이선스 정의는 API(`https://api.sketchfab.com/v3/licenses`)에서 읽었다(원문). 아래 "API의 설명"은 그 응답의 `requirements` 값을 그대로 옮긴 것이다. 라이선스가 없는 모델은 내려받을 수 없다(`isDownloadable=false`, 라이선스 값 없음).

| 표시 | 가리키는 라이선스 | API의 설명 (원문) | Antilego에서 (이 문서의 판단) |
|---|---|---|---|
| CC Attribution | CC BY 4.0 | "Author must be credited. Commercial use is allowed." | 가능. 만든이·출처·라이선스·변경 여부를 적는다 |
| CC Attribution-ShareAlike | CC BY-SA 4.0 | "Author must be credited. Modified versions must have the same license. Commercial use is allowed." | 가능. 고친 것은 같은 라이선스로 공개한다 |
| CC Attribution-NonCommercial | CC BY-NC 4.0 | "Author must be credited. No commercial use." | 가능(비상업 사이트) |
| CC Attribution-NonCommercial-ShareAlike | CC BY-NC-SA 4.0 | "Author must be credited. No commercial use. Modified versions must have the same license." | 가능. 고친 것은 BY-NC-SA로 공개한다 |
| CC Attribution-NoDerivs, CC Attribution-NonCommercial-NoDerivs | CC BY-ND 4.0, CC BY-NC-ND 4.0 | "… Modified versions can not be distributed. …" | 원본 그대로만. 줄이거나 잘라야 하면 쓰지 않는다 |
| CC0 Public Domain | CC0 1.0 | "Credit is not mandatory. Commercial use is allowed." | 가능 |
| Standard, Free Standard | Sketchfab 자체 라이선스 (https://sketchfab.com/licenses) | "Under basic restrictions, use worldwide, on all types of media, commercially or not, and in all types of derivative works" | 쓰지 않는다. "basic restrictions"의 조항 원문이 **미확인**이다 |
| Editorial | Sketchfab 자체 라이선스 | "Use only in connection with events that are newsworthy or of public interest" | 쓰지 않는다 |
| 표시 없음(보기 전용) | — | — | 재배포할 근거가 없다. 링크만 |

법률 문서를 직접 읽은 것은 CC BY-NC-SA 4.0 하나다. 다른 CC 라이선스는 위 한 줄 설명까지만 확인했고, 각 법률 문서는 읽지 않았다.

BY-NC-SA 4.0 법률 문서의 해당 조항이다(원문, https://creativecommons.org/licenses/by-nc-sa/4.0/legalcode.en).

- 개작물: "Adapted Material means material subject to Copyright and Similar Rights that is derived from or based upon the Licensed Material and in which the Licensed Material is translated, altered, arranged, transformed, or otherwise modified…"
- 형식 변환: "The Licensor authorizes You to exercise the Licensed Rights in all media and formats … and to make technical modifications necessary to do so. … simply making modifications authorized by this Section 2(a)(4) never produces Adapted Material."
- 표기 의무: 만든이 표시, 라이선스 고지, 원본 주소를 유지하고 "indicate if You modified the Licensed Material".
- 비상업: "NonCommercial means not primarily intended for or directed towards commercial advantage or monetary compensation."
- 동일조건: 개작물을 공유하면 "The Adapter’s License You apply must be a Creative Commons license with the same License Elements, this version or later, or a BY-NC-SA Compatible License."

이 문서의 판단(법률 검토가 아니다): 파일 형식만 바꾸는 것은 2(a)(4)의 기술적 변경으로 볼 여지가 있다. 그러나 면 수를 줄이거나, 일부를 잘라 내거나, 메시를 스플래팅으로 다시 만드는 것은 개작으로 보고 다룬다. 따라서 ND 표시 자료는 원본 그대로 쓸 수 있을 때만 후보가 된다.

### 1.3 내려받을 수 있고 CC 표시가 있는 후보 (모두 사진측량 메시)

본문에 이름이 나오는 곳을 먼저 골랐다. 주소는 `https://sketchfab.com/models/<uid>`이다. 전체 목록은 `candidates.md` A표.

| 장소 (본문) | 모델 | 올린이 | 라이선스 표시 | 형식·크기 | 게시일 / 촬영 시기 | 비고 | uid |
|---|---|---|---|---|---|---|---|
| 가이사랴 (행 23:35) | Caesarea - Praetorium - Pauls Trial | Crazymaverickdc | CC BY-NC-SA 4.0 | 메시 261,860면, GLB 39MB | 2022-12-29 / 미확인 | Scaniverse 태그, 좌표 표기. 이름의 "Pauls Trial"은 올린이의 해석 | `ed88d6e581d141a7aa6f8653ab7945a2` |
| 가이사랴 | Roman aqueduct to Caesarea | Yakov.Shmidov | CC BY 4.0 | 55,918면, 12MB | 2023-12-06 / 미확인 | 설명: "Uploaded with 3dScannerApp.com" | `727dd858829343d3b98773cf5a19f9a4` |
| 고린도 (행 18:12) | Corinth - Paul’s Bema | Crazymaverickdc | CC BY-NC-SA 4.0 | 372,732면, 45MB | 2022-12-29 / 미확인 | Scaniverse 태그, 좌표 표기 | `c6406a8f7d4b4773960f8808f23cf32a` |
| 고린도 | Corinth - Forum | Crazymaverickdc | CC BY-NC-SA 4.0 | 224,445면, 14MB | 2022-12-29 / 미확인 | Scaniverse 태그, 좌표 표기 | `c1475779e9184ec0aed50a34fa7a0bbb` |
| 고린도 | Temple Of Apollo at Corinth | jamesherbst | CC BY 4.0 | 99,999면, 9MB | 2020-04-29 / 미확인 | 가장 작다. 설명이 "Corinth" 한 단어라 촬영 방법 미확인 | `da12db140004405d96388f8948ab2cd1` |
| 아레오바고 (행 17:19, 22) | Athens - Areopagus Hill (Mars Hill) | Crazymaverickdc | CC BY-NC-SA 4.0 | 268,925면, 41MB | 2022-12-29 / 미확인 | Scaniverse 태그, 좌표 표기 | `66ff634cd6554e9a8642b71d49a028c1` |
| 빌립보 | Philippi - Via Egnatia | Crazymaverickdc | CC BY-NC-SA 4.0 | 219,731면, 35MB | 2024-07-15 / 미확인 | Scaniverse 태그, 좌표 표기 | `1c72835b59f44bb4b8ab4ada8613ed84` |
| 예루살렘 (기드론) | Kidron Valley | jerusalemheritage | CC BY 4.0 | 750,001면, 40MB | 2024-01-20 / 미확인 | 설명: 압살롬 무덤에서 스가랴 무덤까지 | `9f6304a36b074d36b8c950bb86deda4e` |
| 라오디게아 | North Theater of Laodikeia (Denizli - Turkey) | 3bats | CC BY 4.0 | 276,106면, 27MB | 2022-11-20 / 미확인 | 설명 없음 | `cb9d4d2a8fa9414295e7bb056cebd1bf` |
| 게셀 | Ruins of an elite four-room house, Gezer | SirCharlesWilson | CC BY 4.0 | 863,321면, 44MB | 2017-06-15 / 미확인 | 설명: 주전 734/733년경 파괴된 네 칸 집 | `33ef4ff0664b470cb9beec16928a7258` |
| 로마 (포로 로마노) | Temple Of Vesta | artfletch | CC BY 4.0 | 1,632,742면, 94MB | 2026-05-02 / **2026년 2월** | 설명: 사진 188장, Sony a7R V, RealityScan. 촬영 정보가 가장 분명하다. 포로 로마노는 성경에 이름이 나오지 않는다 | `d3cd0ec533b44d7eb981a267cabf77b8` |

촬영 시기는 대부분 **미확인**이다. 올린이의 설명에 적혀 있는 경우만 알 수 있었다. 비고의 "설명: …"은 올린이의 말을 옮긴 것이고, 따로 검증하지 않았다.
Sketchfab에서 내려받으려면 계정이 필요하다. 로그인 없이 내려받기 주소를 부르면 `401 {"detail":"Authentication credentials were not provided."}`가 온다(원문, API 응답). 가입은 금지 범위라 내려받지 않았다.

### 1.4 CC 표시가 있지만 쓰지 않을 것

표시만 보고 쓰면 안 되는 사례가 여럿 있었다. 모두 모델 설명·태그에서 읽었다(원문).

| 모델 | 올린이 | 표시 | 문제 |
|---|---|---|---|
| Masada | matousekfoto | CC BY | 설명: "Reconstructed from various drone footage found around internet (experimental)". 원 영상의 권리가 불명확 |
| Masada Fortress -RAWscan | spogna | CC BY-NC | 설명: "photogrammetry from video". 어떤 영상인지 미확인 |
| Fountain of Peirene - Corinth (CyArk Dataset) | vashar | CC BY | 설명에 원자료가 Open Heritage 3D의 Ancient Corinth라고 적혀 있다. 그 자료는 CC BY-NC-SA다. 표시가 어긋난다 |
| Ancient Corinth | 333DDD-oficial | CC BY | 태그에 `cyark`와 `gameart`가 함께 붙어 있다. 원자료가 CyArk 자료(CC BY-NC-SA)라면 표시가 어긋난다(출처 미확인). 보류 |
| Library of Celsus, Temple of Vesta in the Roman Forum | unhvrc | CC BY | 태그가 `sketchup`이다. 촬영물이 아니라 모델링으로 보인다(내용 미확인) |
| Library of Celsus - Crowdsourced photogrammetry | miguelbandera | CC BY | 여러 사람의 사진으로 만들었다. 원사진의 권리가 불명확 |
| "… 3D Terrain" 연작 | arizonaguide | CC BY | 위성영상을 입힌 지형으로 보인다. 바탕 영상의 권리가 불명확 |
| juanbrualla 계정 일부 | juanbrualla | CC BY 등 | 같은 계정에 "AI", "Virtual" 표기의 생성물이 섞여 있다. 장면마다 촬영물인지 확인해야 한다 |

### 1.5 보기 전용 (링크만 가능)

구약의 주요 텔과 갈릴리 유적은 거의 다 여기에 든다. 전체 목록은 `candidates.md` B표.

| 장소 | 모델 | 올린이 | 게시일 | 촬영 시기 (올린이 설명) | uid |
|---|---|---|---|---|---|
| 므깃도 | Tel Megiddo | jvrp | 2017-08-16 | 적혀 있지 않다 | `0482970de8e54471b33d9b84972d1e34` |
| 므깃도 | Tel Megiddo Gate Area and Tell Center | jvrp | 2018-07-20 | 2018-07-17 | `adccf70311c34c9fae9fbccb935f92b4` |
| 므깃도 | Tel Megiddo Area K/R/S/X/Z 2022 (5점) | jvrp | 2022-07-21~22 | 2022-07-20~21, 발굴 철 직후 | `candidates.md` |
| 하솔 | Tel Hazor 2023 Area M | mcimad | 2024-11-15 | 설명 없음(이름에 2023) | `db846371e6aa41c7a46038b8fb858de4` |
| 하솔 | Tel Hazor Area B | mcimad | 2024-11-16 | 설명 없음 | `cd31a38a2d2a47c6b53e5dfd227034de` |
| 라기스 | Lachish | jvrp | 2018-05-26 | 2018-05-21 | `f464f0ff9acc4af3b110937fd55b4ee1` |
| 라기스 | Tel Lachish 2018 | felixhoeflmayer | 2019-07-28 | 2018년 발굴 철 끝 | `993a67a2138d4e6782e71ad3275ead8c` |
| 가버나움 | Capernaum Synagogue | brerick | 2016-07-28 | 적혀 있지 않다. 설명은 "A 5th-6th c. CE synagogue" | `a4c62459e5b94405af5086c9c8376cc9` |
| 고라신 | Korazim Israel 2026 | Yakov.Shmidov | 2026-02-08 | 설명 없음(이름에 2026) | `384c3f4c48f548a0adf3a7988da19f32` |
| 벳새다 | Bethsaida gate (layer VI) | geodrones | 2016-07-29 | 설명 없음 | `07a77a5b0cca4598b3fd99978d2ac769` |
| 에베소 (행 19:29 연극장) | Ephesus Theatre | petaaerial | 2026-03-05 | 설명에 이름만 있다 | `2793c76b52a8492caa56bbe05832106d` |

`jvrp` 모델의 설명에는 만든 사람 이름("3D model by Matthew J. Adams" 등)과 발굴 구역 담당자가 적혀 있어 발굴단의 계정으로 보인다. 그러나 계정 소개를 확인하지 않았으므로 어느 기관인지는 **미확인**이다. 라기스의 두 모델은 설명에 오스트리아·이스라엘 라기스 발굴단이 적혀 있다(felixhoeflmayer 쪽은 발굴단이 만들었다고 명시).

### 1.6 이미 만들어진 스플래팅 장면 (SuperSplat)

플랫폼의 조건은 공식 문서에서 읽었다(원문).

- 올린이가 **Downloadable**을 켜야 내려받을 수 있다. 기본은 꺼짐이다. 켜면 CC 6종(`by`, `by-nd`, `by-sa`, `by-nc`, `by-nc-nd`, `by-nc-sa`) 가운데 하나를 골라야 한다. (https://developer.playcanvas.com/user-manual/supersplat/publishing/manage/)
- 방문자는 공개 장면 페이지에서 "view, share, embed, like, and (if you allow it) download" 할 수 있다. (https://developer.playcanvas.com/user-manual/supersplat/publishing/editor/)
- 임베드 코드는 `<iframe>`이고 "points back at the scene's public URL so any future Studio updates show up automatically". 임베드 선택지에 **Autoplay**(장면 애니메이션 자동 재생)가 있다. 장면 페이지에는 댓글란이 있다. (https://developer.playcanvas.com/user-manual/supersplat/viewing/scene-page/)
- 내려받기 단추는 올린이가 Downloadable을 켠 장면에만 보인다. 받을 수 있는 것은 "the original published format, a compressed PLY, a self-contained HTML viewer"이고, 라이선스 칸에 표기 문구를 복사하는 **Copy Credit** 단추가 있다. (같은 쪽)
- 올린 장면은 SOG로 압축되고, 가우시안 100만 개 이상이면 Streamed SOG가 된다. (https://developer.playcanvas.com/user-manual/supersplat/publishing/streaming/)
- 문서의 내려받기 API는 PlayCanvas 접근 토큰이 필요하다. (https://developer.playcanvas.com/user-manual/supersplat/developers/api-integrations/) 사이트 화면에서 내려받을 때 로그인이 필요한지는 문서에 적혀 있지 않았다(**미확인**. 댓글은 로그인이 필요하다고 적혀 있다).

성경 지명과 닿는 장면만 추렸다. 주소는 `https://superspl.at/scene/<hash>`다. 전체는 `candidates.md` C표.

| 장면 | 올린이 | 형식·크기 | 가우시안 수 | 게시일 | 내려받기 | 비고 | hash |
|---|---|---|---|---|---|---|---|
| Basilica Of Maxentius (포로 로마노) | artfletch | SOG 72.4MB | 4,999,995 | 2026-05-15 | **CC BY** | 올린이 설명: 308–312년 건물. 2026년 2월 사진 936장, RealityScan·Postshot | `6493092c` |
| Palatine Neronian Cryptoporticus Tunnel (로마) | artfletch | SOG 71.8MB | 4,999,996 | 2026-05-17 | **CC BY** | 올린이 설명: 54–68년. 2026년 사진 568장 | `096380c2` |
| City ruins inside a metro station - Venizelou, Thessaloniki | deybacsi | SOG 11.8MB | 757,996 | 2026-04-22 | **CC BY** | 올린이 설명: 비잔틴 시대 거리 유구 | `0a444d7a` |
| Acropolis of Athens, Greece | gorank | Streamed SOG 271MB | 8,279,352 | 2026-07-01 | CC BY 표시 | 설명에 원본이 YouTube 영상이라고 적었다. 권리 불명확, 제외 | `daf5c36e` |
| Library of Celsus (에베소) | aglidewell | Streamed SOG 372MB | 9,991,182 | 2026-09-24 | 꺼짐 | | `31313ee6` |
| Ephesus Terrace Houses (Upper) | aglidewell | Streamed SOG 183MB | 4,991,249 | 2026-09-24 | 꺼짐 | | `8c523776` |
| Jerusalem_D1 | scanthecity | SOG 109MB | 10,000,000 | 2025-09-23 | 꺼짐 | 올린이 설명: 드론 시험 촬영 | `9d8e0bdb` |
| Masada_Desert | scanthecity | Streamed SOG 506MB | 15,484,319 | 2026-10-01 | 꺼짐 | 마사다는 성경에 이름이 없다 | `b7dbda25` |
| Acropolis Parthenon (Synthetic scene) | flyoverzone | SOG 39MB | 2,767,233 | 2026-01-13 | 꺼짐 | 제목이 "Synthetic scene". 합성 장면, 제외 | `6c73f114` |
| Basilica Nova / Basilica of Maxentius (IV cent.) | team_3d_stoa | SOG 46MB | 3,000,000 | 2026-03-27 | 꺼짐 | 올린이 설명: "3D virtual reconstruction". 가상 복원, 제외 | `e85f4fba` |

읽을 점 세 가지.

- megiddo, hazor, lachish, caesarea, capernaum, qumran, corinth, areopagus, temple mount, mount of olives, gethsemane, bethlehem, nazareth, jericho로 찾은 결과는 **0건**이었다.
- 1,723장면 가운데 1,312개(76%)가 내려받기 꺼짐이다. CC BY는 352개다.
- 내려받기가 허용된 장면 중 촬영 정보가 분명한 것은 artfletch의 로마 장면들이다. 막센티우스 바실리카는 올린이 설명대로라면 4세기 초 건물로, 신약의 시대(1세기)보다 뒤다. 팔라티노 언덕의 지하 회랑은 설명대로라면 네로 시대(54–68년)의 것이지만 본문에 이름이 나오는 자리가 아니다. "현재의 유적"이라도 본문과 이을 근거가 약하다.

### 1.7 원자료 (Open Heritage 3D)

스플래팅도 메시도 아닌 LiDAR·사진측량 원자료다. 조건은 FAQ에서 읽었다(도구 경유, https://openheritage3d.org/faq). 아래 표의 값은 프로젝트 페이지를 직접 받아서 읽었다(원문).

- "All datasets available through Open Heritage are licensed under one of the Creative Commons licenses." "Most datasets are not available for commercial use, although this varies by dataset."
- "After hitting download on the relevant project page you will be asked for your name, organization and email address." "The average download size per site is approximately 25GB."

| 유적 | 자료와 크기 | 수집 시기 | 라이선스 | id |
|---|---|---|---|---|
| Ancient Corinth (페이레네 샘, 아폴론 신전) | 지상 LiDAR 17.24GB | 2015-06-13~17 | CC BY-NC-SA 4.0 | `h3r7-t916` |
| San Lorenzo in Miranda / Temple of Antoninus and Faustina (포로 로마노) | 항공 사진측량 1.78GB + LiDAR 164GB | 2022-09~2024-01 | CC BY-NC | `yf3n-hj29` |
| Church of the Nativity, Bethlehem | LiDAR 10.5GB, 상태 "Upcoming" | 2026-03-07 | CC BY-NC | `D6088K` |
| Ananias Chapel, Damascus | LiDAR 7.87GB | 2017-08-09~13 | CC BY-NC-SA | `j4g0-ek82` |

주소는 `https://openheritage3d.org/project.php?id=<id>`다. 나머지 13건은 `candidates.md` D표에 있다.
이름·소속·이메일을 적는 양식과 큰 파일 내려받기가 필요하므로 이번에는 받지 않았다. 꾸러미의 실제 내용은 **미확인**이다. 목록에서 므깃도, 하솔, 라기스, 쿰란, 마사다, 에베소, 아레오바고는 찾지 못했다.

## 2. 웹 뷰어

정적 사이트(빌드 없음, GitHub Pages)에서 쓸 수 있는지를 기준으로 봤다. 실행해 보지는 않았다. 아래는 모두 문서·꾸러미 정보다.

### 2.1 기본 사실

버전·배포일·라이선스는 npm 등록 정보(`https://registry.npmjs.org/<이름>`)와 저장소의 LICENSE 파일에서 읽었다(원문). 크기는 jsDelivr 파일 목록의 원본 바이트이고, gzip은 받아서 `gzip -9`로 잰 값, br은 jsDelivr 응답 길이다(원문·계산).

| 뷰어 | 확인한 버전 (배포일) | 라이선스 | 받는 크기 | 유지 상태 |
|---|---|---|---|---|
| Spark (`@sparkjsdev/spark`) | 2.4.0 (2026-10-20) | MIT | 2.85MB / gzip 979KB. Three.js가 따로 필요 | 저장소 마지막 푸시 2026-12-23. 활발 |
| SuperSplat Viewer (`@playcanvas/supersplat-viewer`) | 1.44.0 (2026-11-26). 2.0.0-beta.2 (2026-12-23) | MIT | `public/index.js` 4.08MB / gzip 929KB. 부속(css·html·wasm) 약 270KB. 엔진 포함 | 마지막 푸시 2026-12-23. 활발 |
| PlayCanvas 엔진 + 웹 컴포넌트 (`playcanvas`, `@playcanvas/web-components`) | 2.25.0, 0.33.0 (둘 다 2026-12-17) | MIT | 2.98MB / gzip 773KB + 149KB / gzip 42KB | 활발 |
| GaussianSplats3D (`@mkkellogg/gaussian-splats-3d`) | 0.4.7 (2025-01-25) | MIT | 617KB / gzip 106KB. Three.js가 따로 필요 | **개발 중단.** README: "this repo is no longer in active development", "I recommend checking out Spark as an alternative" |
| gsplat.js (`gsplat`) | 1.2.9 (2025-07-12) | MIT | 153KB / gzip 47KB | npm 배포는 2025-07 이후 없음. 저장소 푸시 2026-09 |
| antimatter15/splat | 저장소(꾸러미 없음) | MIT | `main.js` 51KB | README가 Spark를 권한다. 마지막 푸시 2025-11 |
| Babylon.js (`@babylonjs/core`) | 9.40.0 (2026-12-14) | Apache-2.0 | `babylon.js` 9.12MB / br 1.56MB + 로더 0.90MB / br 0.22MB | 활발 |
| CesiumJS (`cesium`) | 1.148.1 (2026-12-02) | Apache-2.0 | `Cesium.js` 6.11MB / br 1.73MB | 활발 |
| Reall3dViewer (`@reall3d/reall3dviewer`) | 3.3.0 (2026-11-28) | MIT | 4.05MB / br 1.04MB | 마지막 푸시 2026-12-07 |
| Visionary | 저장소 | Apache-2.0 | 미확인 | 마지막 푸시 2026-10-15 |
| Luma 웹 라이브러리 (`@lumaai/luma-web`) | 0.2.2 (2024-03-06) | MIT(꾸러미 표기) | 442KB / br 131KB | 2024-03 이후 배포 없음 |

참고로 Three.js 0.188.0(2026-12-21, MIT)은 두 파일을 합쳐 2.18MB / gzip 431KB이고, 지금 쓰는 MapLibre GL 5.20.0은 1.05MB / gzip 275KB다(Spike 10).

### 2.2 형식, 점진 로딩, 다른 라이브러리와의 관계

| 뷰어 | 읽는 형식 | 점진 로딩·LOD | Three.js | 빌드 없이 |
|---|---|---|---|---|
| Spark | `.ply`(압축 PLY 포함), `.spz`, `.splat`, `.ksplat`, `.sog`, `.zip`, `.rad` | 미리 만든 `.RAD` 파일 + `paged: true`로 나눠 받는다("paged splat streaming from a .RAD file"). `lod: true`만 주면 파일을 받은 뒤 브라우저의 WebWorker가 LoD를 만든다 | **Three.js 위에서 동작.** peer `three >=0.180.0`. 장면에 `SplatMesh`를 넣으면 메시와 함께 그린다 | 가능. README에 import map 예제가 있다 |
| SuperSplat Viewer | `.ply`, `.compressed.ply`, `.sog`, `.meta.json`, `.lod-meta.json`, `.spz`, `.lcc2` | Streamed SOG. 가장 거친 단계부터 보이고 예산 안에서 세밀도를 조절 | 별개 엔진(PlayCanvas 내장). `<iframe>`이나 별도 캔버스로 둔다 | 가능. 꾸러미의 `public/` 폴더가 완성된 정적 사이트이고 URL 매개변수로 장면을 지정한다 |
| PlayCanvas 엔진 + 웹 컴포넌트 | PLY, SOG, Streamed SOG, GLB(`KHR_gaussian_splatting`), SPZ(3·4판), LCC2 | Streamed SOG, LCC2 | 별개 엔진 | 가능. README에 "CDN (no install, no build)" import map 예제 |
| GaussianSplats3D | `.ply`, `.splat`, `.ksplat` | `progressiveLoad` 선택지 | Three.js 위에서 동작. peer `three >=0.160.0` | 미확인 |
| gsplat.js | `.splat`, `.ply`(변환) | 미확인 | 별개 | 미확인(README는 번들러를 전제로 설명) |
| antimatter15/splat | `.splat` (`.ply`는 끌어다 놓으면 변환) | 미확인 | 별개 | 가능(단일 페이지) |
| Babylon.js | `.ply`(압축 포함), `.splat`, `.spz`(v4), SOG/SOGS, glTF `KHR_gaussian_splatting`, Streamed SOG | Streamed SOG | 별개 엔진 | 미확인 |
| CesiumJS | 3D Tiles 타일셋(glTF `KHR_gaussian_splatting` + SPZ 압축 확장) (도구 경유) | 타일 단위 LOD (도구 경유) | 별개 엔진 | 타일셋을 만드는 과정이 따로 필요. Cesium ion은 계정이 필요 (도구 경유) |
| Reall3dViewer | `.ply`, `.splat`, `.spx`, `.spz`, `.sog`, `.glb`(KHR) | 자체 형식 `.spx`로 스트리밍 | Three.js 기반. peer `three ^0.171.0` | 미확인 |
| Visionary | PLY, SPLAT, KSplat, SPZ, SOG, ONNX(4DGS·아바타) | 미확인 | 별개(WebGPU 전용) | 미확인(README는 `npm run dev` 안내) |

출처(CesiumJS 행만 도구 경유, 나머지는 원문): Spark https://github.com/sparkjsdev/spark , https://sparkjs.dev/docs/splat-mesh/ · SuperSplat Viewer https://github.com/playcanvas/supersplat-viewer · PlayCanvas https://developer.playcanvas.com/user-manual/gaussian-splatting/formats/ , https://github.com/playcanvas/web-components · GaussianSplats3D https://github.com/mkkellogg/GaussianSplats3D · gsplat.js https://github.com/huggingface/gsplat.js · antimatter15 https://github.com/antimatter15/splat · Babylon.js https://doc.babylonjs.com/features/featuresDeepDive/mesh/gaussianSplatting · Cesium https://cesium.com/blog/2026/04/27/3d-gaussian-splats-lod/ · Reall3dViewer https://github.com/reall3d-com/Reall3dViewer · Visionary https://github.com/Visionary-Laboratory/visionary

### 2.3 모바일에 대해 문서가 말하는 것

| 뷰어 | 문서의 말 |
|---|---|
| Spark | (원문) "Portable: Works across almost all devices, targeting 98%+ WebGL2 support", "Renders fast even on low-powered mobile devices" (README). LoD 기본 예산은 "500K-750K for WebXR, 1-1.5M for mobile, and 2.5M for desktop" (https://sparkjs.dev/docs/spark-renderer/). (도구 경유) 권장 규모 "Android phone: 1-2 million splats", "iPhone: 1-3 million splats" (https://sparkjs.dev/docs/performance/) |
| SuperSplat Viewer | (원문) WebGPU가 기본이고 없으면 WebGL 2로 내려간다. 휴대전화·태블릿은 "Performance" 단계(예산 100만 개, 절반 해상도)에서 시작한다 (https://developer.playcanvas.com/user-manual/supersplat/publishing/streaming/) |
| Babylon.js | (원문) 스트리밍 예산 기본값 "2.5M on desktop, 1.5M on iOS, 1M on other mobile devices" |
| Reall3dViewer | (원문) 권장 기본값 `maxRenderCountOfMobile` 200만, `maxRenderCountOfPc` 300만 |
| GaussianSplats3D | (원문) 알려진 문제로 "Sub-optimal performance on mobile devices"를 든다. 기본 설정은 SharedArrayBuffer를 쓰며 "a couple of extra CORS HTTP headers"가 필요하다 |
| Visionary | (원문) "A recent version of Chrome (or Chromium-based browser) with WebGPU enabled is required". Windows에 외장 GPU를 권하고, Ubuntu는 지원하지 않으며, macOS는 권하지 않는다. 휴대전화에는 맞지 않는다 |

GitHub Pages에서 그 헤더(COOP/COEP)를 줄 수 없다는 점은 문서 근거를 찾지 않았다(**미확인**).

### 2.4 접근성

- 화면낭독기 지원이나 `prefers-reduced-motion` 대응을 설명한 뷰어 문서는 찾지 못했다(읽은 범위: Spark 문서 10여 쪽, SuperSplat 문서 전체, 각 README). 캔버스 안은 보조 기술에 보이지 않는다고 보고 **바깥에서 우리가 처리해야 한다.**
- **움직임**: SuperSplat Viewer는 장면을 열면 카메라가 스스로 움직인다. "The camera then starts moving. … otherwise the viewer plays a slow 20-second loop from the starting camera … Interacting with the scene stops it". (원문, https://developer.playcanvas.com/user-manual/supersplat/viewing/controls/) 움직임을 줄이라는 설정을 켠 사용자에게는 우리가 이것을 꺼야 한다. `noanim`이 이 20초 반복까지 멈추는지는 **미확인**이다.
- 키보드: SuperSplat Viewer는 단축키가 문서에 있다. `1`·`2`·`3`(궤도·비행·걷기), `W A S D`(이동), `F`(장면 맞춤), `R`(카메라 초기화), `Space`(재생·멈춤), `H`(조작 안내), `Esc`(패널 닫기). 터치 조작(한 손가락 끌기, 두 손가락 끌기, 오므리기, 두 번 두드리기)도 같은 쪽에 있다. (원문, 같은 쪽)
- 키보드: Spark는 `SparkControls`가 "keyboard + mouse, game pad, or mobile multi-touch"를 지원하고 WASD·방향키 매핑이 있다. (원문, https://sparkjs.dev/docs/controls/)
- SuperSplat Viewer의 URL 매개변수: `noanim`(카메라 애니메이션을 멈춘 채 시작), `lang`(`ko` 포함), `poster`(불러오는 동안 보일 그림), `budget`(가우시안 예산), `webgl`. (원문, https://developer.playcanvas.com/user-manual/supersplat/developers/embedding/)
- 전력: Spark 문서는 정적인 장면이면 바뀔 때만 그리라고 안내한다. "If your scene is mostly static, or you want to save power on mobile, you can instead render only when something changed." (원문, https://sparkjs.dev/docs/on-demand-rendering/)

### 2.5 MapLibre GL 5.20.0과의 관계

- MapLibre의 사용자 정의 레이어는 지도의 GL 컨텍스트에 직접 그린다. "Custom layers allow a user to render directly into the map's GL context using the map's camera." `renderingMode: "3d"`는 "to use the depth buffer and share it with other layers". 컨텍스트 형식은 `WebGL2RenderingContext`다. (원문, https://maplibre.org/maplibre-gl-js/docs/API/interfaces/CustomLayerInterface/ — 6판 문서다. 5.20.0에서 같은지는 대조하지 않았다)
- 읽은 뷰어 문서 가운데 MapLibre와의 연동을 설명한 것은 없었다.
- 제3자 플러그인 `maplibre-gl-splat` 0.3.0(2026-11-26, MIT)이 있다. peer가 `maplibre-gl >=3.0.0`, `three >=0.178.0`, `react >=18.0.0`이고, 의존이 `@sparkjsdev/spark ^0.1.10`(옛 0.1 계열), `@dvt3d/maplibre-three-plugin ^1.3.0`이다. 풀린 크기 6.18MB. (원문, https://registry.npmjs.org/maplibre-gl-splat , https://github.com/opengeos/maplibre-gl-splat) React와 옛 Spark에 묶여 있어 빌드 없는 사이트에 그대로 들이기 어렵다.
- 지형 지도 안에 스플래팅을 섞어 그렸을 때 지형과의 가림이 맞는지는 **미확인**이다(실행하지 않았다).

이 문서의 판단: 지형 지도 안에 섞지 않는다. 지명 카드에서 여는 별도 틀로 두는 편이 단순하고, "본문이 주인공, 지도는 각주"와도 맞다.

### 2.6 정리

| 쓰임 | 고를 것 | 이유 |
|---|---|---|
| B1의 Three.js 화면과 함께 | Spark 2.4.0 | Three.js 장면에 그대로 들어간다. 읽는 형식이 넓다. MIT. import map으로 빌드 없이 쓴다. B1이 Three.js를 0.180 이상으로 고정해야 한다 |
| 따로 띄우는 뷰어 | SuperSplat Viewer 1.44.0 | 정적 파일 묶음이고 한국어 UI·단축키·예산 조절이 이미 있다. MIT. 2.0 베타가 진행 중이라 버전 고정이 필요하다 |
| 메시(GLB)만 보여 줄 때 | Three.js와 그 glTF 로더 | 스플래팅 뷰어가 필요 없다 |
| 고르지 않을 것 | GaussianSplats3D, Luma 웹 라이브러리, CesiumJS, Babylon.js, Visionary | 차례로: 개발 중단 / 2024년 이후 멈춤 / 타일셋 제작과 계정이 필요 / 이 용도에는 너무 큼 / WebGPU·데스크톱 전용 |

## 3. 용량과 부하

### 3.1 형식별 크기

| 형식 | 가우시안 1개당 | 100만 개일 때 | 근거 |
|---|---|---|---|
| PLY (구면 조화 3차) | 약 236바이트 | 약 236MB | (계산) float32 속성 59개. 속성 목록은 https://developer.playcanvas.com/user-manual/gaussian-splatting/formats/ply/ . 같은 문서: "Typical Sizes: Can range from 50MB to several GB per scene" |
| `.splat` | 32바이트. 구면 조화 없음 | 32MB | (원문) antimatter15 `main.js`의 `rowLength = 3 * 4 + 3 * 4 + 4 + 4`. README: 3차 구면 조화는 "nearly 200 bytes per splat"이라 뺐다 |
| SPZ | 약 24바이트 | 약 24MB | (계산) README의 "typically around 10x smaller than the corresponding .ply files"로 어림했다(원문, https://github.com/nianticlabs/spz). 4판은 ZSTD, 1~3판은 gzip 압축이다(원문) |
| SOG | 0차 11.5바이트, 3차 15.1바이트(중앙값) | 약 12~15MB | (계산) SuperSplat 공개 장면 974개의 크기÷가우시안 수. 문서의 말은 "15-20× smaller than PLY" |
| Streamed SOG | 29.4바이트(모든 단계를 합친 크기 ÷ 가장 세밀한 단계의 가우시안 수, 중앙값) | 전체는 약 29MB지만 필요한 부분만 받는다 | (계산) 공개 장면 570개. 단계 수는 2~8, 가장 흔한 값 4 |
| Spark `.RAD` | **미확인** | 미확인 | 크기 수치를 문서에서 찾지 못했다 |
| GLB (`KHR_gaussian_splatting`, 압축 없음) | PLY와 비슷 | — | (원문) PlayCanvas 형식 문서 |
| KSPLAT | **미확인** | 미확인 | README: "Custom `.ksplat` file format still needs work, especially around compression" |

GPU 메모리 쪽: Spark는 가우시안 1개를 16바이트(`PackedSplats`) 또는 32바이트(`ExtSplats`)로 올린다. 구면 조화 계수는 따로 든다(원문, https://sparkjs.dev/docs/packed-splats/ , https://sparkjs.dev/docs/ext-splats/).

SuperSplat 공개 SOG 장면 974개의 분포(계산): 파일 크기는 하위 10% 6.8MB, 중앙 25.0MB, 상위 10% 99.6MB. 가우시안 수는 중앙 184만 개, 상위 10% 780만 개. 올라온 장면의 절반이 184만 개를 넘는다. 휴대전화 기본 예산(100만 개, 3.3)의 두 배에 가깝다.
이 통계는 검색어에 걸린 장면만의 값이고, API 응답의 `size`·`lodCounts`를 파일 크기·가우시안 수로 읽은 것이다(응답 필드 설명 문서는 확인하지 않았다).

### 3.2 점진 로딩

| 방식 | 받는 방법 | 쓰는 뷰어 | GitHub Pages에서 |
|---|---|---|---|
| Streamed SOG | `lod-meta.json` 색인 + 단계·조각별 SOG 자료. 형식 명세로는 조각마다 폴더 하나(`meta.json`과 WebP 텍스처 여러 장)다. 가장 거친 단계부터 보인다 (원문) | SuperSplat Viewer, PlayCanvas, Babylon.js | 보통 파일 요청이라 문제없어 보인다. 작은 파일이 많이 생긴다 |
| Spark `.RAD` | `paged: true`로 필요한 덩어리만 받는다(원문). 파일 하나에서 HTTP Range로 받고, `--rad-chunked`로 조각 파일(`.RADC`)로 나눌 수도 있다(도구 경유, https://sparkjs.dev/docs/new-features-2.0/ , https://sparkjs.dev/docs/lod-getting-started/) | Spark | GitHub이 운영하는 Pages 사이트(`https://pages.github.com/`)가 Range 요청에 `206`과 `accept-ranges: bytes`로 답하는 것을 확인했다(원문, 응답 헤더). 우리 사이트에서의 동작은 미확인 |
| 파일을 받으면서 그리기 | `progressiveLoad` (원문) | GaussianSplats3D | — |
| 한 덩어리 | SOG·SPZ 파일 하나를 다 받아야 보인다 | 전부 | 장면이 작으면 이것으로 충분하다 |

SuperSplat은 PLY·SPZ를 올릴 때 100만 개 이상이면 자동으로 Streamed SOG로 만들고, 단계마다 가우시안 수를 절반으로 줄인다. 100만 개 이상인 SOG 한 덩어리를 올리면 "may not run well on all devices"라고 경고한다. (원문, https://developer.playcanvas.com/user-manual/supersplat/publishing/upload/ , https://developer.playcanvas.com/user-manual/supersplat/publishing/streaming/)
Spark는 `lod: true`만 주면 브라우저에서 LoD를 만드는데, 100만 개당 1~3초가 걸린다고 한다(도구 경유, https://sparkjs.dev/docs/lod-getting-started/). 미리 `.RAD`로 만들어 두는 편이 휴대전화에 낫다.

### 3.3 모바일에서 무리 없는 가우시안 수 (발표된 수치)

| 출처 | 수치 | 확인 |
|---|---|---|
| Spark 렌더러 문서 (https://sparkjs.dev/docs/spark-renderer/) | LoD 기본 예산 "500K-750K for WebXR, 1-1.5M for mobile, and 2.5M for desktop". 나눠 받기용 메모리 기본값은 데스크톱 16,777,216개, iOS 6,291,456개, 그 밖의 모바일 8,388,608개 | 원문 |
| Spark 성능 안내 (https://sparkjs.dev/docs/performance/) | "Quest 3: 1 million splats or less", "Android phone: 1-2 million splats", "iPhone: 1-3 million splats", "Computer: 1-5 million splats (10-20+ million on some desktops)" | 도구 경유 |
| Spark LoD 안내 (https://sparkjs.dev/docs/lod-getting-started/) | 기본 예산 "500K for Oculus, 750K for Vision Pro, 1M for Android, 1.5M for iOS, and 2.5M for desktop" | 도구 경유 |
| SuperSplat Viewer 예산 (https://developer.playcanvas.com/user-manual/supersplat/publishing/streaming/) | 휴대전화·태블릿·헤드셋: Performance 100만 / Default 200만 / High 400만 / Max 800만. 데스크톱: 200만 / 400만 / 800만 / 1,600만. "Phones and tablets start at **Performance**". 스트리밍이 아닌 장면은 예산과 상관없이 전부 그린다 | 원문 |
| Babylon.js 스트리밍 예산 (https://doc.babylonjs.com/features/featuresDeepDive/mesh/gaussianSplatting) | "2.5M on desktop, 1.5M on iOS, 1M on other mobile devices" | 원문 |
| Reall3dViewer 권장 기본값 (https://github.com/reall3d-com/Reall3dViewer) | 모바일 200만, PC 300만 | 원문 |

Spark 문서 안에서 기본값이 쪽마다 다르게 적혀 있다. 렌더러 문서는 "1-1.5M for mobile", 새 렌더러 설명은 "defaults to 1.5 M on desktop, 500K on mobile"이다(원문, https://sparkjs.dev/docs/spark-renderer/ , https://sparkjs.dev/docs/new-spark-renderer/). 어느 쪽이 2.4.0의 실제 값인지는 **미확인**이다.

읽는 법: 여러 문서가 휴대전화 기본값을 **100만 개** 언저리에 둔다. 200만 개가 위쪽 한계다. 실측한 값이 아니라 문서의 수치다.

### 3.4 GitHub Pages의 한도

| 항목 | 문서의 말 (도구 경유) |
|---|---|
| 사이트 크기 | "Published GitHub Pages sites may be no larger than 1 GB." |
| 저장소 크기 | "GitHub Pages source repositories have a recommended limit of 1 GB." |
| 대역폭 | "GitHub Pages sites have a *soft* bandwidth limit of 100 GB per month." |
| 배포 시간 | "GitHub Pages deployments will timeout if they take longer than 10 minutes." |
| 파일 하나 | 50MiB를 넘으면 경고, "GitHub blocks files larger than 100 MiB." |

출처: https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits , https://docs.github.com/en/repositories/working-with-files/managing-large-files/about-large-files-on-github

- 지금 `web/`은 24MB다(자료 22MB).
- 릴리스 첨부 파일로 돌리는 길은 막혀 보인다. 다른 공개 저장소의 릴리스 파일 하나를 `Origin` 헤더와 함께 요청해 보니, 넘겨 받은 주소(`release-assets.githubusercontent.com`)의 응답에 `access-control-allow-origin`이 없었다(원문, 응답 헤더. 한 건만 확인). 이러면 브라우저의 스크립트가 다른 출처에서 읽을 수 없다. 장면 파일은 Pages 사이트 안에 두어야 한다.
- (계산) 월 100GB는 15MB 장면 약 6,600회, 30MB 장면 약 3,300회에 해당한다.
- 큰 파일은 바꿀 때마다 저장소 이력에 남는다. 장면을 자주 갈아 끼우면 저장소가 빨리 커진다.

### 3.5 이 문서가 제안하는 예산

| 항목 | 제안 | 근거 |
|---|---|---|
| 장면당 가우시안 | 100만 개 이하. 넘어도 200만 개까지 | 3.3 |
| 장면당 파일 | SOG 15MB 이하. 넘어도 30MB까지 | 3.1 |
| 누르기 전 | 0바이트. 그림 한 장과 크기 안내만 | 본문 읽기를 느리게 하지 않는다 |
| 뷰어 코드 | 약 1MB(gzip). 누를 때 불러온다 | 2.1, `?lab=` 규약 |
| 저장소에 싣는 장면 | 5개 이하, 합쳐 100MB 이하 | 3.4 |

## 4. 표시 방안

### 4.1 "현재의 유적이며 성경 시대의 모습이 아님"을 항상 보이게

지금 지형 화면에는 "현대 지형 참고 · 고대 지형 복원 아님"이 붙어 있다(`web/index.html:127`). 같은 결로 맞춘다.

| 자리 | 문구(안) | 조건 |
|---|---|---|
| 첫 줄 | 현재의 유적 · 성경 시대의 모습이 아님 | 항상 보인다. 접거나 숨길 수 없다 |
| 둘째 줄 | ○○○○년 촬영 · 보이는 것: ○○(○세기에 지음) | 촬영 연도를 모르면 "촬영 연도 미상(○○○○년 게시)". 연대에 논쟁이 있으면 범위로 쓴다 |
| 셋째 줄 | 만든이 ○○ · CC BY 4.0 · 원본 보기 · 크기를 줄이고 형식을 바꿈 | 라이선스가 요구하는 표기다. 고쳤으면 고쳤다고 적는다(1.2) |
| 외부 링크일 때 | 현재 유적의 3D 스캔 보기 (외부 사이트 · 성경 시대의 모습이 아님) | 문구를 링크 글자 안에 넣는다. 새 창으로 연다 |

지킬 것.

- 문구는 캔버스 안의 그림이 아니라 바깥의 글자로 둔다. 화면낭독기가 읽고, 확대해도 깨지지 않는다.
- 전체 화면에서도 문구가 함께 보여야 한다. 뷰어의 전체 화면 단추가 캔버스만 키우면 그 단추를 쓰지 않는다.
- 여는 단추를 누르기 전에는 정지 그림 한 장, 받을 크기("약 12MB"), 단추만 보인다. 자동으로 불러오지 않는다.
- 무엇이 보이는지 두세 문장의 글로도 적는다. 3D를 열 수 없는 사람도 같은 정보를 얻는다.
- 키보드로 열고, 움직이고, `Esc`로 닫을 수 있어야 한다.
- 움직임 줄이기 설정(`prefers-reduced-motion`)이 켜져 있으면 자동 회전과 카메라 애니메이션을 끈다. SuperSplat Viewer는 기본으로 카메라가 움직이므로(2.4) 따로 꺼야 한다.
- WebGL 2가 없거나 불러오다 실패하면 정지 그림과 글만 남긴다.
- 자리는 지명 카드 안의 각주다. 본문 화면에는 아무것도 더하지 않는다. 먼저 `?lab=` 뒤에 둔다.

### 4.2 보여주지 않을 장면

"모호하면 보여주지 않는다"를 장면에 옮긴 기준이다. 하나라도 걸리면 싣지 않는다.

| # | 기준 | 이번 조사에서 본 예 |
|---|---|---|
| 1 | 라이선스가 없다. 표시가 원자료와 어긋난다. 원 영상·사진의 권리가 불분명하다 | matousekfoto "Masada"(인터넷의 드론 영상), gorank "Acropolis of Athens"(YouTube 영상), vashar "Fountain of Peirene"(CC BY-NC-SA 자료를 CC BY로 표시), miguelbandera(여러 사람의 사진) |
| 2 | 변경 금지(ND)인데 줄이거나 잘라야 쓸 수 있다 | Open Heritage 3D의 Hippos NE Insulae(CC BY-NC-ND) |
| 3 | 촬영물이 아니다: 모델링 복원, 합성 장면, AI 생성물, 축소 모형, 복제품 | unhvrc(`sketchup` 태그), flyoverzone "Synthetic scene", team_3d_stoa "3D virtual reconstruction", mosheca의 1873년 예루살렘 모형 |
| 4 | 그 유적이 본문의 그곳이라는 근거를 확인하지 못했다. 전승으로만 붙은 이름이다 | "Philippi - Pauls Prison", "Corinth - Paul’s Bema", "Caesarea - Praetorium - Pauls Trial"은 올린이가 붙인 이름이다. 실으려면 발굴 보고나 공식 안내로 따로 확인한다 |
| 5 | 보이는 구조물이 본문 시대보다 뒤의 것인데 그 사실을 문구로 밝힐 수 없다 | 막센티우스 바실리카(올린이 설명 308–312년), 데살로니가 지하철역 유구(올린이 설명 비잔틴 시대) |
| 6 | 성경에 이름이 나오지 않는 곳이다 | 쿰란, 마사다 |
| 7 | 지금 예배가 이어지는 곳이거나 귀속을 두고 다툼이 있는 곳이다 | 성전산, 통곡의 벽 기도 구역, 성묘교회 내부 |
| 8 | 사람 얼굴이나 차량 번호판을 알아볼 수 있다 | 장면 내용을 보지 못해 예를 들 수 없다(미확인) |
| 9 | 촬영 연도를 모르는데, 발굴이 이어져 모습이 바뀌는 곳이다 | jvrp "Tel Megiddo" 전경 모델(촬영일이 적혀 있지 않다). 같은 계정의 구역 모델은 촬영일이 적혀 있어 문구로 밝힐 수 있다 |
| 10 | 품질이 낮다(구멍, 떠다니는 조각). 휴대전화 예산(3.5)을 넘는다 | SuperSplat 공개 SOG 장면의 절반이 184만 개를 넘는다 |
| 11 | 외부 임베드로만 볼 수 있다 | 보기 전용 Sketchfab 모델, 내려받기가 꺼진 SuperSplat 장면. 싣지 않고 링크만 건다 |

덧붙임.

- 4번은 지명 자료의 `conf` 값으로 판단할 수 없다. 그 값은 한글 지명 매핑의 확신도이지 유적 비정의 확신도가 아니다(`docs/03-prototype-spec.md`).
- 5번과 관련해, 가버나움 회당 모델은 올린이가 "A 5th-6th c. CE synagogue"라고 적었다. 설명대로라면 복음서 시대보다 뒤의 건물이다. 벧스안 극장도 올린이 설명으로는 지금 보이는 구조가 2세기 말의 것이다. 에베소 셀수스 도서관의 건립 연대는 이번에 출처를 확인하지 않았다(**미확인**). 모두 싣거나 연결하기 전에 문헌으로 확인해야 한다.
- 6번과 7번은 이 문서의 제안이다. 순호 님의 판정이 필요하다.

## 5. 순호 님의 연구 결과물을 싣는 경우

공개된 일반 기술만 정리했다. 순호 님의 연구 내용과 수치는 적지 않았다.

### 5.1 정적 3DGS

학습 결과가 표준 `.ply`로 나온다면 길이 열려 있다. 도구는 `@playcanvas/splat-transform` 3.13.1(MIT)이다.

| 단계 | 방법 | 확인 |
|---|---|---|
| 줄이기 | `splat-transform in.ply -d 25% out.ply`(고르게), `--decimate-adaptive`(오차 기준). 구면 조화 차수는 `-H <0~4>`로 낮춘다 | 원문, https://github.com/playcanvas/splat-transform |
| 한 덩어리로 묶기 | `splat-transform in.ply out.sog`. `.spz`, `.compressed.ply`, `.glb`(`KHR_gaussian_splatting`)로도 쓴다 | 원문, 같은 곳 |
| 나눠 받게 묶기 | 단계별 PLY를 먼저 만들고 `splat-transform lod0.ply -l 0 lod1.ply -l 1 … out/lod-meta.json` | 원문, https://developer.playcanvas.com/user-manual/splat-transform/streamed-sog/ |
| 뷰어까지 한 번에 | `splat-transform in.ply out.html`. `--unbundled`로 파일을 나누고 `--viewer-settings`로 설정을 넣는다 | 원문, 같은 README |
| Spark용 LoD | `npm run build-lod -- my-splats.ply`로 `.RAD`를 만든다 | 도구 경유, https://sparkjs.dev/docs/lod-getting-started/ |
| 보기 | Spark(Three.js 장면 안) 또는 SuperSplat Viewer(따로 띄움) | 2장 |

제약.

- **변환에 GPU를 쓴다.** SOG 압축은 WebGPU로 돌고, `-g cpu`로 CPU에서도 되지만 "often 5-10x slower"다(원문, README). 변환은 순호 님의 기기에서 하는 일이고, 이번 조사에서는 돌리지 않았다.
- **온라인 변환기.** `https://superspl.at/convert`는 "runs **entirely in your browser**. Your splats are never uploaded to a server"라고 적혀 있다(원문, https://developer.playcanvas.com/user-manual/supersplat/convert/). 그래도 발표 전 결과물은 로컬 CLI로 다루는 편이 확실하다.
- **변형 기법.** 안티에일리어싱 학습과 2DGS는 PLY 머리말에 `SplatRenderMode: mip | 2dgs` 주석이 있어야 변환 도구가 알아보고 보존한다(원문, README). Spark에는 `enable2DGS` 선택지가 있다(원문, https://sparkjs.dev/docs/spark-renderer/). 작은 신경망을 함께 쓰는 변형(Visionary README의 "MLP-based 3DGS", scaffold-GS)은 가우시안 속성만 담는 형식으로는 그대로 옮기기 어렵다. 확인한 길은 ONNX로 내보내 Visionary에서 돌리는 것 하나이고, 이 길은 데스크톱 전용이다(2.3).
- **구면 조화 차수와 크기.** SOG 중앙값이 3차 15.1바이트, 0차 11.5바이트다(계산, 3.1). 차수를 낮추면 작아지지만 보는 방향에 따른 색 변화가 사라진다.
- **좌표계.** 형식마다 축 방향이 다르다. SPZ는 "By default, SPZ stores data in an RUB coordinate system"이라고 밝힌다(원문, https://github.com/nianticlabs/spz). 옮길 때 축과 축척을 확인해야 한다.
- **공개 범위.** GitHub Pages에 올린 파일은 누구나 받을 수 있다. 발표 전 결과물은 올리지 않는다.
- **학습 자료의 라이선스.** 결과물을 공개하면 학습에 쓴 자료의 조건이 따라온다. 예: N3DV 자료는 "Attribution-NonCommercial 4.0 International"(원문, https://github.com/facebookresearch/Neural_3D_Video 의 LICENSE). QUEEN이 배포하는 N3DV 학습 모델은 CC BY-NC-SA 4.0이다(원문, https://github.com/NVlabs/queen). INRIA 기준 구현은 "The *Software* may be used "non-commercially", i.e., for research and/or evaluation purposes only."(원문, https://github.com/graphdeco-inria/gaussian-splatting 의 LICENSE.md). Antilego는 비상업이라 방향은 맞지만, 표기와 조건 승계는 장면마다 확인해야 한다. 다른 구현의 라이선스는 이번에 보지 않았다(**미확인**).

### 5.2 시간축이 있는 4DGS 계열

확인한 범위에서는 웹에서 바로 쓸 공통 형식이 없다. 계열마다 길이 다르다.

| 계열 | 공개 구현 | 웹으로 가는 길 | 확인 |
|---|---|---|---|
| 변형장 | 4DGaussians (CVPR 2024) https://github.com/hustvl/4DGaussians | 뷰어 안내는 SIBR이다. `export_perframe_3DGS.py`가 "get all 3D Gaussians point clouds at each timestamps"를 해 준다. 프레임마다 뽑은 3DGS를 프레임 묶음으로 재생하는 길이 있다 | 원문 |
| 변형장 | Deformable 3D Gaussians (CVPR 2024) https://github.com/ingra14m/Deformable-3D-Gaussians | README가 말하는 것은 GUI 뷰어다. 웹 뷰어 언급이 없다 | 원문 |
| 시공간 가우시안 | Spacetime Gaussians (CVPR 2024) https://github.com/oppo-us-research/SpacetimeGaussians | 공식 뷰어는 SIBR(Windows, CUDA). README가 제3자 웹 뷰어 splaTV를 소개한다. 코드는 MIT, `thirdparty/gaussian_splatting`은 INRIA 라이선스 | 원문 |
| ↳ 그 웹 뷰어 | splaTV https://github.com/antimatter15/splaTV (MIT, 마지막 푸시 2024-03-26) | `.splatv` 파일 하나(예제 22.2MB). 가우시안마다 운동 계수(`motion_0..8`), 회전 변화(`omega_0..3`), 시간 창(`trbf_center`, `trbf_scale`)을 담는다. 형식 문서는 없고 코드만 있다 | 원문(코드) |
| 4차원 가우시안 | 4D Gaussian Splatting (ICLR 2024) https://github.com/fudan-zvg/4d-gaussian-splatting | README에 웹 뷰어가 없다 | 원문 |
| 프레임별 스트리밍 | V³ (SIGGRAPH Asia 2024) https://github.com/AuthorityWang/VideoGS | 속성을 2D 동영상(`feature_video/…/%d.mp4`)으로 압축해 nginx로 내보낸다. README의 뷰어 링크는 비어 있고, iOS 뷰어 저장소가 따로 있다 | 원문 |
| 프레임별 스트리밍 | QUEEN (NeurIPS 2024) https://github.com/NVlabs/queen | "to just 0.7 MB per frame". README에 웹 뷰어가 없다 | 원문 |
| 프레임 묶음 | PlayCanvas 엔진 예제 `GSplatFlipbook` https://github.com/playcanvas/engine/tree/main/examples/src/examples/gaussian-splatting/flipbook | `{frame:03}.compressed.ply`를 차례로 불러 재생한다(예제: 15fps, 1~149프레임) | 원문(예제 코드) |
| 프레임 묶음(압축) | SuperSplat Viewer 1.44.0의 `.gsaf` | 코드 주석: "an animated, compressed splat sequence". "Whether the sequence plays: more than one frame, on WebGPU. WebGL shows the first frame only". 문서와 README에는 설명이 없다. 만드는 도구는 **미확인** | 원문(꾸러미 코드 주석) |
| 신경망 추론 | Visionary https://github.com/Visionary-Laboratory/visionary (Apache-2.0) | 4DGS를 ONNX로 내보내 WebGPU에서 돌린다. 데스크톱 Chrome과 외장 GPU를 권한다 | 원문 |

4D-Rotor-Gaussians, FreeTimeGS, Gracia 등은 README를 받지 못했다(**미확인**).

표준 쪽.

| 표준 | 상태 | 확인 |
|---|---|---|
| glTF `KHR_gaussian_splatting` | "Complete, Ratified by the Khronos Group". 정적 장면의 표현이다. 시간축에 대한 말은 찾지 못했다 | 도구 경유, https://github.com/KhronosGroup/glTF/tree/main/extensions/2.0/Khronos/KHR_gaussian_splatting |
| OpenUSD 26.03 (2026-02-24) | "Added the UsdVolParticleField schema family. In particular, added the UsdVolParticleField3DGaussianSplat schema for representing 3D Gaussian Splat data" | 원문, https://github.com/PixarAnimationStudios/OpenUSD/blob/release/CHANGELOG.md |
| MPEG | 가우시안 스플랫 부호화는 탐색 단계 | 도구 경유, https://www.mpeg.org/standards/Explorations/45 |

이 문서의 판단.

| 길 | 맞는 경우 | 걸리는 점 |
|---|---|---|
| 프레임 묶음 | 어떤 방법의 결과든 프레임별 3DGS로 뽑을 수 있을 때 | 용량이 프레임 수만큼 커진다. (계산, 어림) 프레임마다 가우시안 100만 개를 SOG 수준(12~15MB)으로 담는다고 치면 30프레임에 360~450MB다. GitHub Pages에 싣기 어렵다. 가우시안을 10만 개대로 줄여야 수십 MB가 된다 |
| `.splatv` | 결과가 시공간 가우시안의 매개변수로 표현될 때 | 뷰어가 2024-03 이후 멈췄다. 형식 문서가 없다. 휴대전화 동작은 미확인 |
| `.gsaf` | SuperSplat Viewer를 쓸 때 | WebGPU에서만 재생된다. 만드는 도구를 찾지 못했다 |
| 미리 그린 영상 | 3D로 돌려 볼 필요가 없을 때 | 조작할 수 없다. 대신 어디서나 재생되고 가장 싸다. 이번 조사 범위 밖의 대안이다 |

Antilego의 읽기 화면에 4D 장면을 얹을 근거는 찾지 못했다. 성경의 장소는 움직이지 않는 유적이다. 4D 결과물은 Antilego가 아니라 연구 소개 페이지에 두는 편이 맞아 보인다. 이것도 순호 님의 판정 사항이다.

## 6. 판정 제안

| | A. 채택하지 않음 | B. 외부 연결만 | C. 작은 장면 하나로 실험 |
|---|---|---|---|
| 무엇 | 지금 그대로 둔다 | 검수한 장소의 지명 카드에 외부 3D 페이지 링크를 한 줄 단다. `?lab=` 뒤에서 먼저 본다 | 라이선스가 분명한 장면 하나를 저장소에 싣고 `?lab=`에서 연다 |
| 비용 | 없음 | 작업 1구간. 순호 님의 링크 검수(6~10곳) | 작업 2~3구간. 순호 님의 가입·내려받기(Worker는 할 수 없다), 로컬 변환, 실기기 측정 |
| 사이트에 더해지는 것 | 0 | 링크 목록 수 KB | 뷰어 약 1MB(gzip) + 장면 9~30MB |
| 위험 | "현장 보기"가 없다 | 링크가 죽는다. 올린이가 바꾸거나 지운다. 외부 페이지의 내용과 동작(댓글란, 자동 재생 등)을 통제할 수 없다. 고정 문구가 우리 쪽에만 있다 | 권리·표기를 계속 관리해야 한다. 휴대전화 부하. 본문과의 연결이 약하다. 큰 파일이 저장소 이력에 남는다. BY-NC-SA 자료를 실으면 그 폴더만 라이선스가 달라진다 |
| 되돌리기 | — | 쉽다 | 보통(이력은 남는다) |

**추천: B.**

1. 라이선스가 분명하고 본문과 이어지는 스플래팅 장면이 없다. 지금은 자체 호스팅할 것이 없다.
2. 본문과 가장 잘 이어지는 구약의 텔(므깃도, 하솔, 라기스)은 보기 전용뿐이다. 링크가 유일한 길이다.
3. 비용이 작고 되돌리기 쉽다. 카드 안의 링크 한 줄은 "본문이 주인공"을 해치지 않는다.
4. C는 순호 님이 권리를 가진 장면(직접 촬영했거나 연구에서 나온 것)이 생길 때 한다. 그 전에 C를 한다면 스플래팅이 아니라 메시가 맞다. 고린도 아폴론 신전(CC BY, 9MB)은 B1의 Three.js만으로 열 수 있다.
5. 링크조차 읽기를 흩뜨린다고 보면 A다.

B를 고를 때 링크는 `<iframe>`으로 끼우지 않고 새 창으로 연다. 임베드는 외부 코드와 요청을 본문 화면에 들이고, 고정 문구를 우리가 통제할 수 없게 만든다.

B의 첫 후보(검수 전). 본문 구절은 저장소의 개역한글 자료에서 글자를 확인했다. 따옴표 안은 본문의 말이다.

| 장소 | 본문 | 연결할 것 | 라이선스 표시 | 걸리는 점 |
|---|---|---|---|---|
| 므깃도 | 왕하 23:29, 왕상 9:15 | jvrp "Tel Megiddo Gate Area and Tell Center"(촬영 2018-07-17) 또는 "Tel Megiddo"(전경, 2017 게시) | 없음(보기 전용) | 계정 주체 미확인. 전경 모델은 촬영일이 적혀 있지 않다 |
| 하솔 | 수 11:10, 왕상 9:15 | mcimad "Tel Hazor 2023 Area M" | 없음(보기 전용) | 발굴 구역 하나다. 설명이 없어 촬영일과 계정 주체가 미확인 |
| 라기스 | 왕하 18:14 | jvrp "Lachish"(촬영 2018-05-21) 또는 felixhoeflmayer "Tel Lachish 2018" | 없음(보기 전용) | 설명에 발굴단 이름이 적혀 있다. 보기 전용 후보 가운데 출처가 가장 분명하다 |
| 가이사랴 | 행 23:35("헤롯궁") | Crazymaverickdc "Caesarea - Praetorium - Pauls Trial" | CC BY-NC-SA 4.0 | 이름은 올린이의 해석이다. 비정 확인 필요 |
| 고린도 | 행 18:12("재판 자리") | Crazymaverickdc "Corinth - Paul’s Bema" | CC BY-NC-SA 4.0 | 비정 확인 필요 |
| 아레오바고 | 행 17:19, 22 | Crazymaverickdc "Athens - Areopagus Hill (Mars Hill)" | CC BY-NC-SA 4.0 | 언덕 자체를 찍은 것으로 보여 구조물 연대 문제가 작아 보인다(내용 미확인) |
| 에베소 | 행 19:29("연극장") | petaaerial "Ephesus Theatre" | 없음(보기 전용) | 지금 보이는 모습이 언제의 것인지 미확인 |
| 기드론 | 요 18:1, 삼하 15:23 | jerusalemheritage "Kidron Valley" | CC BY 4.0 | 보이는 것은 골짜기의 무덤 기념물이다. 같은 무덤을 올린 다른 계정의 설명은 주후 1세기의 것이라고 적었다. 문구에 밝혀야 한다 |

uid는 `candidates.md`에 있다. 보기 전용 모델에 링크를 거는 것 자체는 공개 페이지로 가는 일반 링크다. 다만 올린이가 재사용을 허락한 것은 아니므로 미리보기 그림을 가져다 쓰지 않는다.

## 하지 않은 것과 이유

| 하지 않은 것 | 이유 |
|---|---|
| 모델·장면 파일 내려받기 | 지시서의 금지. Sketchfab은 가입이, Open Heritage 3D는 이름·이메일 양식이 필요하다 |
| 장면의 실제 내용·품질 확인 | 내려받지 않았고 뷰어로 열어 보지도 않았다. 메타데이터와 올린이 설명만 읽었다 |
| 학습, 변환, GPU 사용, 서버 접속 | 지시서의 금지 |
| 뷰어 실행과 성능 측정 | 코드와 화면을 만들지 않는 트랙이다. 수치는 모두 문서의 말이다 |
| MapLibre 5.20.0 안에서의 연동 시험 | 같은 이유 |
| 외부 문의, 가입, 결제 | 지시서의 금지 |
| Polycam·Luma·Scaniverse 공개 장면 조사 | 시간 안에 닿지 못했다. Polycam 도움말은 403이었다 |
| 막힌 페이지 우회 | heritage.jmc.ac.il, Polycam 도움말, Sketchfab 개발자 문서 일부가 막혀 있었다. 다른 길로 돌아가지 않고 미확인으로 남겼다 |
| 저장소의 다른 파일 수정 | 지시서의 금지. `AGENTS.md`의 "현재 작업 중" 줄도 그대로 두었다 |
| Notion 기록 | 지시서의 금지. 아래 "노션 반영 필요"에 적었다 |

## 알려진 한계

- 하루 동안 검색어로 훑은 조사다. 빠진 자료가 있을 수 있다. 체계적으로 본 곳은 Sketchfab, SuperSplat, Open Heritage 3D 세 곳뿐이다.
- 라이선스는 올린이가 고른 표시를 읽은 것이다. 표시가 실제 권리와 맞는지는 설명에 드러난 경우만 걸러 냈다.
- 촬영 시기는 올린이의 설명에 적힌 경우만 안다. 나머지는 게시일만 있다.
- "도구 경유"로 적은 항목은 원문과 글자 단위로 대조하지 않았다. Spark의 성능·LoD 안내, GitHub Pages 한도, Open Heritage 3D의 FAQ, glTF 확장의 상태, Cesium, MPEG가 여기에 든다.
- 모바일 수치는 뷰어 문서의 권장값이지 측정값이 아니다. 기기와 장면에 따라 달라진다.
- SuperSplat 통계는 검색어에 걸린 1,723장면의 값이다. 사이트 전체의 통계가 아니다. API 응답의 `size`와 `lodCounts`를 파일 크기와 가우시안 수로 읽었는데, 그 필드의 공식 설명은 확인하지 않았다.
- 라이선스 해석(형식 변환은 기술적 변경, 줄이기·자르기는 개작)은 법률 검토가 아니다.
- 유적 비정과 구조물 연대는 올린이의 설명에 기대었다. 고고학 문헌으로 확인하지 않았다.
- 버전은 2026-12-24 기준이다. SuperSplat Viewer는 2.0 베타가 진행 중이라 곧 바뀔 수 있다.

## 혼자 내린 결정과 근거

| 결정 | 근거 |
|---|---|
| 공개 API의 메타데이터만 조회했다 | 가입·내려받기 금지를 지키면서 라이선스·크기·게시일을 정확히 얻는 길이었다 |
| SuperSplat은 사이트의 검색 화면이 로그인 없이 부르는 주소를 썼다 | 문서에 적힌 공식 API는 토큰(계정)이 필요하다. 쓴 주소는 방문자의 브라우저가 부르는 것과 같은 조회이고, 메타데이터만 받았다. 검색어 약 190개, 요청 수백 건 규모다. 이 방식이 마땅치 않으면 순호 님이 판단해 주시면 된다 |
| 요청에 개인 정보를 넣지 않았다 | 이름, 이메일, 저장소 이름 없이 일반적인 클라이언트 이름만 썼다 |
| ND 표시 자료를 후보에서 뺐다 | 휴대전화 예산에 맞추려면 줄이거나 잘라야 하는데, 그것을 개작으로 보았다(1.2) |
| 보기 전용 자료는 "링크만"으로 분류했다 | 라이선스가 없으면 재배포할 수 없다 |
| 성경에 이름이 없는 곳(쿰란, 마사다)을 제외 기준에 넣었다 | 지명 카드에서 여는 각주인데, 카드가 없는 곳이다. "본문이 주인공"을 따랐다 |
| 예배가 이어지는 곳과 다툼이 있는 곳을 제외 기준에 넣었다 | "모호하면 보여주지 않는다"를 따랐다. 판정이 필요하다 |
| 지형 지도 안에 스플래팅을 섞지 않는 쪽을 권했다 | 공식 연동이 없고, 제3자 플러그인은 React와 옛 Spark에 묶여 있다. 별도 틀이 단순하다 |
| 가우시안 1개당 바이트를 직접 계산했다 | 문서에는 배수("15-20×")만 있어서 장면 크기를 어림하기 어려웠다 |
| 확인 수준을 네 가지로 나눠 적었다 | 지시서가 "라이선스 조항은 원문을 확인한 것만 단정"하라고 했다. 가져오기 도구를 거친 내용을 원문과 구분했다 |
| 추천을 B로 했다 | 6장의 이유. 판단이 갈리는 곳에서 원칙을 따르는 쪽을 골랐다 |

## 순호 님에게 요청하는 판정

1. A, B, C 가운데 무엇으로 갈지. 추천은 B다.
2. B라면: 위 후보 8곳 가운데 무엇을 남길지. 보기 전용 모델에 링크를 걸어도 되는지. 새 창 링크만 쓸지(추천), `<iframe>` 임베드도 허용할지.
3. C라면: 누가 가입해서 내려받을지(Worker는 할 수 없다). 어떤 장면으로 할지. 장면당 크기 상한(제안: 15MB, 넘어도 30MB).
4. 고정 문구의 글자(4.1).
5. 제외 기준 6번(성경에 이름이 없는 곳)과 7번(예배가 이어지는 곳, 다툼이 있는 곳)을 그대로 둘지.
6. 순호 님의 연구 결과물을 Antilego에 둘지, 따로 둘지. 4D 장면은 Antilego에 두지 않는 쪽을 제안한다(5.2).
7. SuperSplat 메타데이터를 조회한 방식이 괜찮은지("혼자 내린 결정" 둘째 줄).

## 이어서 확인할 것 (다음 Worker)

미확인으로 남긴 것을 모았다. 위에서부터 판정에 영향이 큰 순서다.

| # | 확인할 것 | 어디서 |
|---|---|---|
| 1 | B 후보 8곳의 유적 비정과 지금 보이는 구조물의 연대(가이사랴 총독 관저 터, 고린도 재판 자리, 에베소 연극장, 기드론의 무덤들) | 발굴 기관·공원 당국의 공식 안내 |
| 2 | `jvrp`, `mcimad`, `jerusalemheritage`, `Crazymaverickdc`, `petaaerial` 계정이 누구인지, 계정 소개에 재사용 조건이 있는지 | Sketchfab 계정 페이지 |
| 3 | "도구 경유" 항목의 원문 대조: Spark 성능·LoD·2.0 안내, GitHub Pages 한도와 큰 파일 안내, Open Heritage 3D FAQ, glTF 확장 상태 | 각 주소(본문에 있다) |
| 4 | Sketchfab Standard·Free Standard·Editorial 라이선스의 조항 원문 | https://sketchfab.com/licenses |
| 5 | Polycam, Luma, Scaniverse 공개 장면의 재사용 조건과 성경 지명 장면의 유무 | 각 서비스의 약관과 탐색 화면 |
| 6 | 셀수스 도서관의 건립 연대. 올린이 설명에 기댄 연대(가버나움 회당 5~6세기, 벧스안 극장 2세기 말, 압살롬 무덤 1세기)의 확인. 아피아 가도 모델이 행 28:15의 장소와 맞는지 | 문헌 |
| 7 | "Ancient Corinth"(333DDD-oficial)의 원자료가 CyArk 자료인지. GitHub Pages가 COOP/COEP 헤더를 줄 수 없다는 근거(GaussianSplats3D에만 해당. 고르지 않을 뷰어라 급하지 않다) | 모델 페이지, GitHub 문서 |
| 8 | Spark 2.4.0의 휴대전화 LoD 기본값이 100만~150만 개인지 50만 개인지 | Spark 소스 |
| 9 | Spark `.RAD`의 가우시안 1개당 크기. `.gsaf`를 만드는 도구 | Spark·PlayCanvas 저장소 |
| 10 | SuperSplat 사이트에서 내려받을 때 로그인이 필요한지. `noanim`이 20초 반복 움직임도 멈추는지 | 문서나 뷰어 소스 |
| 11 | MapLibre 5.20.0의 사용자 정의 레이어 설명이 최신판 문서와 같은지 | 5.20.0 문서 |
| 12 | 4D-Rotor-Gaussians, FreeTimeGS, 상용 4D 스트리밍(Gracia 등)의 웹 뷰어 현황 | 각 저장소 |
| 13 | 다른 3DGS 구현(예: nerfstudio gsplat)의 라이선스 | 저장소의 LICENSE |

실행이 필요한 확인(뷰어를 실제 휴대전화에서 돌려 보기, MapLibre 안에서의 연동)은 조사 트랙의 범위 밖이다. C로 판정되면 그때 한다.

## 노션 반영 필요

- `Decisions`: Spike 17(B3) 조사 결과 한 줄과 판정 대기 상태. 추천은 B(외부 연결만).
- `Decisions`: 4.2의 제외 기준 11가지(판정되면).
- `Resources`: 판정에 따라 쓰게 될 자료와 라이브러리. B라면 링크를 거는 Sketchfab 모델과 올린이·라이선스 표시. C라면 뷰어(Spark 2.4.0 또는 SuperSplat Viewer 1.44.0, 둘 다 MIT), 변환 도구(splat-transform 3.13.1, MIT), 싣는 장면의 출처·라이선스.
- 설계 문서 "지도 레이어 & 렌더링": 스플래팅은 지형 지도에 섞지 않고 지명 카드의 각주로 둔다는 방침(판정되면).

## 출처: 자료·라이브러리의 버전과 라이선스

이번 조사로 저장소에 들어온 자료나 라이브러리는 없다. 아래는 본 것의 목록이다.

| 이름 | 확인한 버전 | 라이선스 | 출처 |
|---|---|---|---|
| Spark | 2.4.0 | MIT | https://github.com/sparkjsdev/spark , https://registry.npmjs.org/@sparkjsdev/spark |
| SuperSplat Viewer | 1.44.0 | MIT | https://github.com/playcanvas/supersplat-viewer |
| PlayCanvas 엔진 | 2.25.0 | MIT | https://github.com/playcanvas/engine |
| PlayCanvas 웹 컴포넌트 | 0.33.0 | MIT | https://github.com/playcanvas/web-components |
| splat-transform | 3.13.1 | MIT | https://github.com/playcanvas/splat-transform |
| GaussianSplats3D | 0.4.7 | MIT | https://github.com/mkkellogg/GaussianSplats3D |
| gsplat.js | 1.2.9 | MIT | https://github.com/huggingface/gsplat.js |
| antimatter15/splat, splaTV | 저장소 | MIT | https://github.com/antimatter15/splat , https://github.com/antimatter15/splaTV |
| Reall3dViewer | 3.3.0 | MIT | https://github.com/reall3d-com/Reall3dViewer |
| Visionary | 저장소 | Apache-2.0 | https://github.com/Visionary-Laboratory/visionary |
| Babylon.js | 9.40.0 | Apache-2.0 | https://registry.npmjs.org/@babylonjs/core |
| CesiumJS | 1.148.1 | Apache-2.0 | https://registry.npmjs.org/cesium |
| Luma 웹 라이브러리 | 0.2.2 | MIT(꾸러미 표기) | https://registry.npmjs.org/@lumaai/luma-web |
| maplibre-gl-splat | 0.3.0 | MIT | https://github.com/opengeos/maplibre-gl-splat |
| Three.js | 0.188.0 | MIT | https://registry.npmjs.org/three |
| MapLibre GL JS | 5.20.0(저장소 고정). 최신 6.23.1 | BSD-3-Clause | https://registry.npmjs.org/maplibre-gl |
| SPZ | 저장소(형식 4판) | MIT | https://github.com/nianticlabs/spz |
| Sketchfab 모델 메타데이터 | 2026-12-24 조회 | 모델마다 다름(`candidates.md`) | https://api.sketchfab.com/v3/search |
| SuperSplat 장면 메타데이터 | 2026-12-24 조회 | 장면마다 다름(`candidates.md`) | https://superspl.at |
| Open Heritage 3D 프로젝트 정보 | 2026-12-24 조회 | 자료마다 다름(`candidates.md`) | https://openheritage3d.org |
| CC BY-NC-SA 4.0 법률 문서 | 4.0 | — | https://creativecommons.org/licenses/by-nc-sa/4.0/legalcode.en |

## 검증

코드가 없는 트랙이라 자체 검사는 없다. 문서의 수치는 다음과 같이 다시 맞춰 보았다.

- 버전·배포일·라이선스·peer 의존: 받아 둔 npm 등록 정보와 대조했다(15개 꾸러미).
- 인용문: 문서 안의 영문 인용 86개를 받아 둔 README·문서·라이선스 파일·API 응답에서 문자열로 다시 찾았다. 71개가 있었다(마크다운 링크와 주석 기호는 걷어 내고 비교). 찾지 못한 15개는 모두 "도구 경유"로 적은 것이다.
- 본문 구절: 저장소의 개역한글 자료(`web/data/krv/books/`)에서 해당 절에 그 지명이나 자리를 가리키는 말이 나오는 것을 확인했다.
- 후보 표: 수집해 둔 API 응답에서 스크립트로 만들었다. uid가 응답에 없는 행은 없다.
- 기존 전체 검사: 아래 "검사 결과"에 적었다.

### 검사 결과

문서만 더했으므로 화면과 요청은 달라지지 않는다. 커밋 전에 기존 전체 검사를 돌려 확인했다(2026-12-24, 이 작업 폴더).

| 실행 | 결과 |
|---|---|
| `node spikes/11-reading-context/verify/run.mjs --unit` | 통과. 탐색 2,656건, 지도 8건, 지형 26건, 문맥 53건, 읽기 문맥 78건, 색인 점검 0건 갱신, CI 계약 12건 |
| `node spikes/11-reading-context/verify/run.mjs` (전용 브라우저, 외부망 없음) | 통과(종료 코드 0, 약 2분). 읽기 문맥 64/64, 접근성 실패 0건, 회귀 8묶음(53·49·6·58·27·16·49·17건) 실패 0건, 실험 기능 틀 10/10 |

지형 타일이 필요한 `--terrain` 검사는 돌리지 않았다. 이 트랙은 지형 코드를 건드리지 않았다.

