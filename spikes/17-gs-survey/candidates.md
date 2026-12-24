# Spike 17 보조 표 — 자료 후보 목록

`RESULT.md`의 1번 질문(자료)에 딸린 목록이다. 2026-12-24에 공개 메타데이터만 조회해서 만들었다.
모델·장면 파일은 하나도 내려받지 않았으므로, **실제 내용·품질·촬영 연도는 대부분 미확인**이다.

## 읽는 법

- 주소: Sketchfab은 `https://sketchfab.com/models/<uid>`(정식 주소로 넘어간다. 확인함), SuperSplat은 `https://superspl.at/scene/<hash>`(확인함), Open Heritage 3D는 `https://openheritage3d.org/project.php?id=<id>`.
- 라이선스 표시는 올린이가 고른 값이다. 표시가 맞는지(원자료의 권리)는 비고에 적은 것만 확인했다.
- "게시일"은 올린 날짜다. 촬영 날짜가 아니다. 촬영 시기는 올린이의 설명에 적혀 있을 때만 비고에 옮겼다("설명: …"). 설명은 올린이의 말이고, 따로 검증하지 않았다.
- GLB 크기 "미표기"는 검색 API 응답에 크기가 없었다는 뜻이다(0이 아니다).
- 장소 이름은 `web/data/places.json`의 개역한글 표기를 따랐다. 성경에 이름이 나오지 않는 곳은 그렇게 적었다.

## 조회 방법 (다시 해 볼 수 있게)

| 대상 | 주소 | 비고 |
|---|---|---|
| Sketchfab 검색 | `https://api.sketchfab.com/v3/search?type=models&q=<검색어>` | 로그인 없이 응답. `downloadable=true`를 붙이면 내려받기 가능한 것만. 검색어 약 260개를 3회에 나눠 조회 |
| Sketchfab 모델 하나 | `https://api.sketchfab.com/v3/models/<uid>` | 설명·태그·라이선스 |
| Sketchfab 라이선스 정의 | `https://api.sketchfab.com/v3/licenses` | |
| Sketchfab 내려받기 | `https://api.sketchfab.com/v3/models/<uid>/download` | 로그인 없이는 `401 {"detail":"Authentication credentials were not provided."}`. 가입이 필요하므로 쓰지 않았다 |
| SuperSplat 탐색 | `https://playcanvas.com/api/splats/explore?search=<검색어>&sort=views&limit=32&skip=<n>` | superspl.at 검색 화면이 로그인 없이 부르는 주소. 검색어 약 190개, 중복 제거 1,723장면. 문서에 적힌 공식 API(토큰 필요)는 쓰지 않았다 |
| Open Heritage 3D | `https://openheritage3d.org/data`, `https://openheritage3d.org/project.php?id=<id>` | 목록 598건 |

Sketchfab 검색은 이름이 비슷한 엉뚱한 결과가 많다("hazor"→"haze", "magdala"→"mandala"). 이름으로 거른 뒤 눈으로 확인했다. 빠진 모델이 있을 수 있다.

## A. Sketchfab — 내려받기 가능하고 CC 라이선스가 표시된 모델

| 장소 | 모델 이름 | 올린이(계정) | 라이선스 표시 | 면 수 | GLB 크기 | 게시일 | 비고 | uid |
|---|---|---|---|---|---|---|---|---|
| 가이사랴 | Caesarea - Praetorium - Pauls Trial | Crazymaverickdc | CC BY-NC-SA 4.0 | 261,860 | 39MB | 2022-12-29 | Scaniverse 태그, 좌표 표기 | `ed88d6e581d141a7aa6f8653ab7945a2` |
| 가이사랴 | Caesarea - Hippodrome | Crazymaverickdc | CC BY-NC-SA 4.0 | 349,636 | 39MB | 2022-12-29 | Scaniverse 태그 | `32e997acc9854bc5a4c5439196249284` |
| 가이사랴 | Caesarea - Aqueduct | Crazymaverickdc | CC BY-NC-SA 4.0 | 313,546 | 39MB | 2022-12-29 | Scaniverse 태그 | `211bd3ad4ed347508a48888a69c650f3` |
| 가이사랴 | Caesarea - Bathhouse Complex | Crazymaverickdc | CC BY-NC-SA 4.0 | 297,330 | 40MB | 2022-12-29 | Scaniverse 태그 | `03f58eed37c847f88307fcfc7ed8a617` |
| 가이사랴 | Caesarea - Bathhouse Complex Calderium | Crazymaverickdc | CC BY-NC-SA 4.0 | 431,487 | 45MB | 2022-12-29 | Scaniverse 태그 | `27a27ac908254c229323c0ac54eb999c` |
| 가이사랴 | Caesarea - Administrative Area | Crazymaverickdc | CC BY-NC-SA 4.0 | 327,575 | 43MB | 2022-12-29 | Scaniverse 태그 | `ddee6b766c3240c9a403bc8cc021b6d4` |
| 가이사랴 | Roman aqueduct to Caesarea | Yakov.Shmidov | CC BY 4.0 | 55,918 | 12MB | 2023-12-06 | 설명: "Uploaded with 3dScannerApp.com" | `727dd858829343d3b98773cf5a19f9a4` |
| 가이사랴 | Caesarea North Gate | Yakov.Shmidov | CC BY-NC-SA 4.0 | 217,950 | 35MB | 2023-06-26 |  | `1df4d3088adb425b802adde20d1b3238` |
| 고린도 | Corinth - Paul’s Bema | Crazymaverickdc | CC BY-NC-SA 4.0 | 372,732 | 45MB | 2022-12-29 | Scaniverse 태그, 좌표 표기 | `c6406a8f7d4b4773960f8808f23cf32a` |
| 고린도 | Corinth - Forum | Crazymaverickdc | CC BY-NC-SA 4.0 | 224,445 | 14MB | 2022-12-29 | Scaniverse 태그, 좌표 표기 | `c1475779e9184ec0aed50a34fa7a0bbb` |
| 고린도 | Temple Of Apollo at Corinth | jamesherbst | CC BY 4.0 | 99,999 | 9MB | 2020-04-29 | 설명은 "Corinth" 한 단어. 촬영 방법 미확인 | `da12db140004405d96388f8948ab2cd1` |
| 고린도 | Acrocorinth / GREECE | juanbrualla | CC BY 4.0 | 1,650,000 | 80MB | 2024-02-04 | 아크로고린도. 같은 계정에 AI 생성물이 섞여 있어 확인 필요 | `c4775129cf8b4bb49217dfa559421a71` |
| 고린도 | Ancient Corinth | 333DDD-oficial | CC BY 4.0 | 999,968 | 117MB | 2021-05-02 | 태그에 `cyark`, `gameart`가 섞여 있다. 원자료가 CyArk 자료(CC BY-NC-SA)라면 표시가 어긋난다(미확인). 보류 | `d44e108cdbf644a492330e94ca20dfc7` |
| 고린도 | Fountain of Peirene - Corinth (CyArk Dataset) | vashar | CC BY 4.0 | 1,426,879 | 208MB | 2021-09-29 | **표시 어긋남**: 설명에 원자료가 Open Heritage 3D(CC BY-NC-SA)라고 적음 | `47aba312ea00406d84b1b90f216da90e` |
| 아레오바고 | Athens - Areopagus Hill (Mars Hill) | Crazymaverickdc | CC BY-NC-SA 4.0 | 268,925 | 41MB | 2022-12-29 | Scaniverse 태그, 좌표 표기 | `66ff634cd6554e9a8642b71d49a028c1` |
| 아덴 | Roman Agora | mwintersberger | CC BY 4.0 | 975,080 | 47MB | 2025-03-19 | 로마 아고라. 내용 미확인 | `3c8098cadaf44b85929d6236916033f7` |
| 빌립보 | Philippi - Pauls Prison | Crazymaverickdc | CC BY-NC-SA 4.0 | 191,250 | 29MB | 2024-07-15 | 이름의 "Pauls Prison"은 올린이가 붙인 이름. 비정 미확인 | `0b23cc37619245d6b51a4002a0514bc0` |
| 빌립보 | Philippi - Via Egnatia | Crazymaverickdc | CC BY-NC-SA 4.0 | 219,731 | 35MB | 2024-07-15 | 에그나티아 가도 | `1c72835b59f44bb4b8ab4ada8613ed84` |
| 빌립보 | Philippi - Theater Entrance | Crazymaverickdc | CC BY-NC-SA 4.0 | 220,505 | 31MB | 2024-07-15 |  | `8f50aa62b8034af99646bfb1e78c1901` |
| 데살로니가 | Thessaloniki - Forum Bath | Crazymaverickdc | CC BY-NC-SA 4.0 | 319,581 | 23MB | 2024-07-15 |  | `69e173e416c8445191ba955183ebef4a` |
| 데살로니가 | Thessaloniki - Via Egnatia Milestone | Crazymaverickdc | CC BY-NC-SA 4.0 | 35,533 | 16MB | 2024-07-15 | 에그나티아 가도 이정표 | `7345818c4bf94e3ab2f83ed41d558ff3` |
| 데살로니가 | Thessaloniki - Arch of Galerius | Crazymaverickdc | CC BY-NC-SA 4.0 | 410,907 | 35MB | 2024-07-15 | 갈레리우스 개선문. 건립 연대는 채택 전에 확인(미확인) | `993436236e0e4687986fb0f08c2a54c3` |
| 예루살렘 | Kidron Valley | jerusalemheritage | CC BY 4.0 | 750,001 | 40MB | 2024-01-20 | 기드론 골짜기. 설명: 압살롬 무덤~스가랴 무덤 구간 | `9f6304a36b074d36b8c950bb86deda4e` |
| 예루살렘 | Avshalom Tomb | jerusalemheritage | CC BY 4.0 | 515,685 | 54MB | 2023-09-20 | 기드론 골짜기 압살롬 무덤 | `e233f465ba884194b5c0101feacca5e9` |
| 예루살렘 | Kidron Burial cave | jerusalemheritage | CC BY 4.0 | 630,784 | 38MB | 2023-09-18 | 기드론 골짜기 | `286efe9404fd48eebaa4cbe1f8a41f44` |
| 예루살렘 | Pillar holy Sepulchre Jerusalem | jerusalemheritage | CC BY 4.0 | 674,239 | 41MB | 2023-10-06 | 성묘교회 기둥(부분) | `78230c160ab14856bdfcf2656eb48d6c` |
| 예루살렘 | Western wall (Kotel), Jerusalem | archeomatique | CC BY-NC 4.0 | 281,911 | 22MB | 2019-07-22 | 통곡의 벽. 현재 기도 장소(§4 기준 7) | `8d49c7f42ae644a693558219ecc46c9f` |
| 예루살렘 | Damascus gate, Jerusalem | archeomatique | CC BY-NC 4.0 | 255,625 | 23MB | 2019-07-26 | 다메섹 문(오스만 시대 성벽) | `4aec33d0f3f14e86936bae5242460a32` |
| 예루살렘 | The Old City Jerusalem | middleasset | CC BY 4.0 | 857,740 | 395MB | 2024-03-04 | 내용 미확인(촬영물인지 모델링인지) | `b95472ba76a74c7dac4b9a8d482b6055` |
| 로마(포로 로마노) | Temple Of Vesta | artfletch | CC BY 4.0 | 1,632,742 | 94MB | 2026-05-02 | 설명: 2026년 2월 사진 188장, Sony a7R V, RealityScan | `d3cd0ec533b44d7eb981a267cabf77b8` |
| 로마(포로 로마노) | Basilica Of Maxentius | artfletch | CC BY 4.0 | 1,452,681 | 112MB | 2026-05-08 | 막센티우스 바실리카(메시). 같은 올린이의 스플래팅은 SuperSplat 6493092c | `6379df4cdb75480ba843129804060095` |
| 로마(포로 로마노) | Forum Romanum 1 | Ikohh | CC BY 4.0 | 100,000 | 25MB | 2021-12-27 | 설명·태그 없음. 내용 미확인 | `261b7593b05b49429b32f6535438f692` |
| 로마(포로 로마노) | Temple of Vesta in the Roman Forum | unhvrc | CC BY 4.0 | 3,641,484 | 321MB | 2022-04-14 | 태그 `sketchup` → 모델링으로 보임(촬영물 아님) | `8bdf295b9ff04e3a9fe0f62a0017c120` |
| 에베소 | Library of Celsus | unhvrc | CC BY 4.0 | 1,720,366 | 128MB | 2024-04-30 | 태그 `sketchup` → 모델링으로 보임(촬영물 아님) | `765d86f2269049029484801a5e14832c` |
| 에베소 | Library of Celsus - Crowdsourced photogrammetry | miguelbandera | CC BY 4.0 | 1,097,107 | 68MB | 2018-06-17 | 여러 사람의 사진으로 제작(이름에 Crowdsourced) → 원사진 권리 불명 | `1cc6ad6af508422398f60f902cb70e88` |
| 라오디게아 | North Theater of Laodikeia (Denizli - Turkey) | 3bats | CC BY 4.0 | 276,106 | 27MB | 2022-11-20 |  | `cb9d4d2a8fa9414295e7bb056cebd1bf` |
| 라오디게아 | Propylene, Laodikeia (Denizli - Turkey) | 3bats | CC BY 4.0 | 683,506 | 48MB | 2022-11-20 |  | `4523bcde0bc04f15a99025c79b30c6ed` |
| 히에라볼리 | Hierapolis Theatre - TURKEY | juanbrualla | CC BY 4.0 | 1,678,983 | 59MB | 2022-08-14 | 같은 계정에 AI 생성물이 섞여 있어 확인 필요 | `98b7346d378e4bdf98309596dc7c4761` |
| 게셀 | Ruins of an elite four-room house, Gezer | SirCharlesWilson | CC BY 4.0 | 863,321 | 44MB | 2017-06-15 | 설명: 주전 734/733년경 파괴된 네 칸 집 | `33ef4ff0664b470cb9beec16928a7258` |
| 게셀 | Gezer Stratum 6, Mid-Eighth Century BCE | SirCharlesWilson | CC BY 4.0 | 2,953,690 | 126MB | 2017-06-24 | 설명: 성문, 포곽 성벽, 행정 건물, 네 칸 집 | `16dfe8ced4b6491a8b3a7b037e7e9bda` |
| 벧스안 | Beit She'an Theater Columns | agancz | CC BY 4.0 | 1,223,114 | 58MB | 2016-06-07 | 극장 기둥. 설명: 극장은 1세기에 지었고 지금 보이는 구조는 2세기 말의 것 | `e06cf1ec2fbe42b5a51b2b442937f6cf` |
| 가이사랴 빌립보(바니아스) | Temple Of Augustus Ruins | agancz | CC BY 4.0 | 550,135 | 39MB | 2016-06-04 | 설명: 바니아스의 판 동굴 곁, 헤롯이 아우구스투스에게 바친 신전 터라고 적음. 비정 미확인 | `a974316de2454609aa841790844e3571` |
| 쿰란(성경에 없음) | Caves Qumran - PALESTINE | juanbrualla | CC BY 4.0 | 1,600,000 | 67MB | 2022-09-05 | §4 기준 6 | `1d453db43e01420ba03359a0c96d4f9e` |
| 쿰란(성경에 없음) | Dead Sea Qumran | hermes3 | CC BY-NC 4.0 | 211,261 | 30MB | 2017-06-05 | §4 기준 6 | `bf4bd5df05134faea2c86bc85cb90a3d` |
| 마사다(성경에 없음) | Masada | matousekfoto | CC BY 4.0 | 465,384 | 38MB | 2020-09-28 | 설명: "Reconstructed from various drone footage found around internet (experimental)" → 원 영상 권리 불명 | `17b256653dc74c80ad03f2c7d4036742` |
| 마사다(성경에 없음) | Masada Fortress  -RAWscan | spogna | CC BY-NC 4.0 | 1,067,401 | 51MB | 2018-06-14 | 설명: "photogrammetry from video" → 원 영상 출처 미확인 | `3fc3f3a6f0ad4c6e955254bbd0d9643e` |
| 마사다(성경에 없음) | Masada fortress | belkessam.amine | CC BY 4.0 | 941,160 | 31MB | 2023-11-22 | 내용 미확인 | `ca7e382a071744baa6a0918fc7b04b90` |
| 마르 사바(성경에 없음) | Mar Saba Monastery  -RAWscan | spogna | CC BY-NC 4.0 | 1,179,668 | 64MB | 2018-04-07 |  | `65cd2eee84544eea856c0215dd67bc3d` |
| 제라시(요르단) | Jerash | Jurassi | CC BY 4.0 | 점군 | 31MB | 2026-05-31 | 점군 | `d0cd98857a1e4bb59163566ebb7c3d5b` |

## B. Sketchfab — 보기 전용(라이선스 없음) 또는 내려받기 불가

| 장소 | 모델 이름 | 올린이(계정) | 라이선스 표시 | 면 수 | GLB 크기 | 게시일 | 비고 | uid |
|---|---|---|---|---|---|---|---|---|
| 므깃도 | Tel Megiddo | jvrp | 없음(보기 전용) | 912,975 | 120MB | 2017-08-16 | 설명: "3D model by Adam B. Prins". 촬영일은 적혀 있지 않다 | `0482970de8e54471b33d9b84972d1e34` |
| 므깃도 | Tel Megiddo Gate Area and Tell Center | jvrp | 없음(보기 전용) | 1,184,881 | 47MB | 2018-07-20 | 성문 구역과 텔 중앙. 설명: 촬영 2018-07-17, "3D model by Matthew J. Adams" | `adccf70311c34c9fae9fbccb935f92b4` |
| 므깃도 | Tel Megiddo Area J, after 2008 Excavations | jvrp | 없음(보기 전용) | 4,296,981 | 166MB | 2018-07-26 | 설명: 풍선에서 찍은 보관 항공사진으로 구성, "Data aquired 2018-07-30" | `8cfdd59ec88f456e94426e65eb441753` |
| 므깃도 | Tel Megiddo Area K 2022 | jvrp | 없음(보기 전용) | 7,255,416 | 261MB | 2022-07-22 | 설명: 2022년 발굴 철 뒤, 촬영 2022-07-21 | `563217d3669948cd8aa342cd32be4ed2` |
| 므깃도 | Tel Megiddo Area R 2022 | jvrp | 없음(보기 전용) | 7,896,983 | 296MB | 2022-07-22 | 설명: 2022년 발굴 철 뒤, 촬영 2022-07-21 | `28ac40e815ba4128b73eafc392763255` |
| 므깃도 | Tel Megiddo Area S 2022 | jvrp | 없음(보기 전용) | 3,306,413 | 139MB | 2022-07-22 | 설명: 2022년 발굴 철 뒤, 촬영 2022-07-20 | `b0c30b31318c4c749e06527aa7ce4c26` |
| 므깃도 | Tel Megiddo Area X 2022 | jvrp | 없음(보기 전용) | 6,104,077 | 240MB | 2022-07-21 | 설명: 2022년 발굴 철 뒤, 촬영 2022-07-21 | `dbc3ac069cda4a578f67fbb401904fb1` |
| 므깃도 | Tel Megiddo Area Z 2022 | jvrp | 없음(보기 전용) | 9,164,429 | 321MB | 2022-07-22 | 설명: 2022년 발굴 철 뒤, 촬영 2022-07-21 | `3b63d30f29cd41f582cba6096f1043a8` |
| 므깃도 | Tel Megiddo - תל מגידו | geodrones | 없음(보기 전용) | 19,776 | 미표기 | 2016-01-24 |  | `346ead30db6d4092911cc25a421c8fba` |
| 므깃도 | Tel Megiddo Israel 🇮🇱 2026 | Yakov.Shmidov | 없음(보기 전용) | 1,366,929 | 미표기 | 2026-06-17 |  | `b2fcd12e35684b609563e2545fbd9f66` |
| 므깃도 | The water system –Megiddo's Israel | Yakov.Shmidov | 없음(보기 전용) | 654,306 | 미표기 | 2024-07-24 | 수로 | `239a49cb5c3c48a196e82d897aa07d43` |
| 하솔 | Tel Hazor 2023 Area M | mcimad | 없음(보기 전용) | 3,678,187 | 미표기 | 2024-11-15 |  | `db846371e6aa41c7a46038b8fb858de4` |
| 하솔 | Tel Hazor Area B | mcimad | 없음(보기 전용) | 3,316,420 | 미표기 | 2024-11-16 |  | `cd31a38a2d2a47c6b53e5dfd227034de` |
| 하솔 | Podium Complex in Area M of Tel Hazor (Israel) | vasaroph | 없음(보기 전용) | 999,999 | 미표기 | 2018-09-15 | 설명: 후기 청동기(주전 14~13세기) 구조물 | `d18195c8e107451083f0dc4ac12a0952` |
| 라기스 | Lachish | jvrp | 없음(보기 전용) | 3,051,877 | 109MB | 2018-05-26 | 설명: 촬영 2018-05-21, 오스트리아·이스라엘 라기스 발굴단 | `f464f0ff9acc4af3b110937fd55b4ee1` |
| 라기스 | Tel Lachish 2018 | felixhoeflmayer | 없음(보기 전용) | 1,000,000 | 미표기 | 2019-07-28 | 설명: 2018년 발굴 철 끝에 발굴단이 만듦 | `993a67a2138d4e6782e71ad3275ead8c` |
| 라기스 | Tel Lachish Isarel 2023 | Yakov.Shmidov | 없음(보기 전용) | 258,698 | 미표기 | 2026-05-11 |  | `ccb066591d634a9c8a403b0c39dceb04` |
| 가버나움 | Capernaum Synagogue | brerick | 없음(보기 전용) | 1,005,743 | 미표기 | 2016-07-28 | 설명: "A 5th-6th c. CE synagogue". 설명대로라면 복음서 시대보다 뒤의 건물이다 | `a4c62459e5b94405af5086c9c8376cc9` |
| 고라신 | Korazim Israel 2026 | Yakov.Shmidov | 없음(보기 전용) | 68,503 | 미표기 | 2026-02-08 |  | `384c3f4c48f548a0adf3a7988da19f32` |
| 벳새다 | Bethsaida gate (layer VI) | geodrones | 없음(보기 전용) | 555,073 | 미표기 | 2016-07-29 |  | `07a77a5b0cca4598b3fd99978d2ac769` |
| 벳새다 | Bethsaida (area C) | geodrones | 없음(보기 전용) | 656,046 | 미표기 | 2016-07-31 |  | `1064f99628a243eaac3738b037425949` |
| 막달라 | Magdala_ Synagouge | adamhavkin | 없음(보기 전용) | 975,798 | 288MB | 2024-12-19 |  | `1d205557a016478080d8ae99f0abd8e2` |
| 에베소 | Ephesus Theatre | petaaerial | 없음(보기 전용) | 1,994,489 | 256MB | 2026-03-05 | 연극장(행 19:29) | `2793c76b52a8492caa56bbe05832106d` |
| 에베소 | Ephesus Curetes Street | petaaerial | 없음(보기 전용) | 1,771,567 | 미표기 | 2026-03-08 |  | `7a329f947b5e472da9ba11ff27a790e4` |
| 에베소 | Ephesus Harbour Street | petaaerial | 없음(보기 전용) | 1,500,000 | 미표기 | 2026-03-14 |  | `3d5e1afd21994bb8942c39df779ce553` |
| 에베소 | Theather Ephesus / TURKEY | juanbrualla | Standard · 내려받기 불가 | 1,500,000 | 66MB | 2022-11-18 | Sketchfab Standard 표시(조항 원문 미확인) | `888e61f079d8444b92ef19cfdbe3c6aa` |
| 가이사랴 | Caesarea Rome Aqueduct  2026 Israel | Yakov.Shmidov | 없음(보기 전용) | 203,467 | 미표기 | 2026-02-23 |  | `e0f4fc3f1c3b48fab8d760683e2fa025` |
| 가이사랴 | Hadrianic Aqueduct of Caesarea | Yakov.Shmidov | 없음(보기 전용) | 55,586 | 미표기 | 2024-06-24 |  | `12a214f48fd14bb1b3a9325f4a68f9c4` |
| 예루살렘 | Tomb of Avshalom, Kidron Valley, Jerusalem | doron_altaratz | 없음(보기 전용) | 999,999 | 79MB | 2023-08-16 | 압살롬 무덤. 설명: 주후 1세기의 무덤이고 압살롬의 것이라는 이름은 전승 | `1c075c2bf7eb4aaa8440c8f956e2cada` |
| 예루살렘 | Herodian Tunnel Section, Jerusalem | doron_altaratz | 없음(보기 전용) | 2,381,552 | 117MB | 2021-12-04 | 헤롯 시대 터널 구간 | `33050aaa3cf44f0986d42df725297ff7` |
| 예루살렘 | Ophel Cistern Jerusalem | Yakov.Shmidov | 없음(보기 전용) | 1,355,317 | 미표기 | 2025-09-06 | 오벨 저수조 | `cdb6eb59c6144289b63ee48238a3d124` |
| 히포스(데가볼리) | Hippos (Sussita) of the Decapolis | HipposExcavations | 없음(보기 전용) | 1,866,877 | 미표기 | 2019-08-10 | 설명: 2019년 발굴 철 뒤의 드론 모델 | `a3d05a4abe31470284930e04ced059e8` |
| 브엘세바 | Tel Be'er Sheva / ISRAEL | juanbrualla | Standard · 내려받기 불가 | 1,499,999 | 66MB | 2022-10-20 | Sketchfab Standard 표시(조항 원문 미확인) | `4ddff8a467c74285a3fbff34b1d43af2` |
| 쿰란(성경에 없음) | Qumran Caves 4Q 10Q Israel 2026 | Yakov.Shmidov | 없음(보기 전용) | 1,627,659 | 미표기 | 2026-10-17 |  | `00c4b776b81346cda68d2e184a774f1c` |
| 마사다(성경에 없음) | Masada_ Israel | Yakov.Shmidov | 없음(보기 전용) | 430,112 | 미표기 | 2024-06-17 |  | `ece6cb58c278477992cad999454f5b24` |

현장 스캔을 찾지 못한 곳: 겟세마네, 실로암 못, 히스기야 터널, 베데스다, 다윗 망대, 로빈슨 아치(검색 결과는 조각·교회 이름 등 관계없는 것뿐이었다).
버가모·서머나는 유물과 조각만 나왔고, 사데는 아데미 신전 모델이 있으나 내려받을 수 없다.
세겜(텔 발라타)·사마리아(세바스티아)·기브온·벧세메스는 `mycenaean-atlas-project` 계정의 저다각형 지형 조각(CC BY-NC-SA)과 보기 전용 모델만 있었다.

계정별로 본 것: `Crazymaverickdc` 288개 전부 CC BY-NC-SA, `Yakov.Shmidov` 210개 중 137개 CC, `jvrp` 72개 중 7개만 라이선스 표시, `jerusalemheritage` 47개 중 19개 CC BY, `doron_altaratz` 209개 중 26개 라이선스 표시, `moshecaine` 288개 중 178개 CC BY.
`jvrp` 계정이 어느 기관인지는 계정 소개를 확인하지 않았다(미확인).

## C. SuperSplat — 이미 만들어진 스플래팅 장면

| 장소 | 장면 이름 | 올린이(계정) | 형식 | 크기 | 가우시안 수(가장 세밀한 단계) | LOD 단계 | SH | 게시일 | 내려받기 설정 | 비고 | hash |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 로마(포로 로마노) | Basilica Of Maxentius | artfletch | SOG | 72.4MB | 4,999,995 | 1 | 3 | 2026-05-15 | CC BY | 올린이 설명: 308–312년 건물. 2026년 2월 사진 936장, Sony a7R V, RealityScan·Postshot | `6493092c` |
| 로마(팔라티노 언덕) | Palatine Neronian Cryptoporticus Tunnel | artfletch | SOG | 71.8MB | 4,999,996 | 1 | 3 | 2026-05-17 | CC BY | 올린이 설명: 54–68년. 2026년 사진 568장 | `096380c2` |
| 로마(판테온 내부) | The Pantheon Interior | artfletch | SOG | 58.9MB | 3,999,998 | 1 | 3 | 2026-05-15 | CC BY | 올린이 설명: 2세기 건물, 609년부터 성당. "Floor recreated as could not be photographed" | `dac6e508` |
| 데살로니가 | City ruins inside a metro station - Venizelou, Thessaloniki | deybacsi | SOG | 11.8MB | 757,996 | 1 | 3 | 2026-04-22 | CC BY | 올린이 설명: 지하철역 안의 비잔틴 시대 거리 유구 | `0a444d7a` |
| 사해 부근(와디 지형) | Zohar Riverbad, Dead sea, Israel | barak9177 | Streamed SOG | 98.1MB | 2,999,888 | 3 | 3 | 2026-07-06 | CC BY | 유적이 아닌 지형. 드론 촬영(올린이 설명) | `7aa4d3d4` |
| 아덴(아크로폴리스) | Acropolis of Athens, Greece | gorank | Streamed SOG | 271.4MB | 8,279,352 | 5 | 3 | 2026-07-01 | CC BY | **제외**: 설명에 원본이 YouTube 영상이라고 적음 → 원 영상 권리 불명 | `daf5c36e` |
| 아덴(파르테논 조각, 대영박물관) | Parthenon Sculptures East Pediment | artfletch | Streamed SOG | 61.7MB | 2,683,205 | 3 | 3 | 2026-12-18 | CC BY | 박물관 소장품 | `071c39af` |
| 이집트 룩소르(메디네트 하부) | Medinet Habu Royal Treasure 2 - Reconstructed with LuluSplat | liquiduslabs | SOG | 65.4MB | 4,896,063 | 1 | 3 | 2026-10-18 | CC BY | 이름에 "Reconstructed with…" → 내용 미확인 | `06145dc7` |
| 이집트 룩소르(멤논의 거상) | Colossi of Memnon, Luxor, Egypt | blmndy | Streamed SOG | 17.5MB | 885,815 | 1 | 3 | 2026-10-01 | CC BY |  | `55a8592e` |
| 에베소(셀수스 도서관) | Library of Celsus | aglidewell | Streamed SOG | 372.3MB | 9,991,182 | 5 | 3 | 2026-09-24 | 꺼짐 |  | `31313ee6` |
| 에베소(셀수스 도서관) | Library of Celsus | nicolasdiolez | 미표기 | 34.2MB | 미표기 | 미표기 | 미표기 | 2025-03-15 | 꺼짐 |  | `976a9dac` |
| 에베소(테라스 하우스) | Ephesus Terrace Houses (Upper) | aglidewell | Streamed SOG | 183.2MB | 4,991,249 | 4 | 3 | 2026-09-24 | 꺼짐 |  | `8c523776` |
| 마사다(성경에 없음) | Masada_Desert | scanthecity | Streamed SOG | 506.2MB | 15,484,319 | 6 | 3 | 2026-10-01 | 꺼짐 |  | `b7dbda25` |
| 예루살렘 | Jerusalem_D1 | scanthecity | SOG | 109.2MB | 10,000,000 | 1 | 0 | 2025-09-23 | 꺼짐 | 올린이 설명: 드론+Insta360 X5 시험 촬영 | `9d8e0bdb` |
| 예루살렘(에티오피아 거리) | Ethiopia Strteet Jerusalem | mosheca | SOG | 18.5MB | 1,224,545 | 1 | 3 | 2025-11-04 | 꺼짐 | 현대 거리 | `3a3f84ea` |
| 제라시(요르단) | Jerash (Jordan) | nagao-t | Streamed SOG | 364.8MB | 9,995,606 | 5 | 3 | 2026-11-16 | 꺼짐 | 올린이 설명: 포룸~카르도 구간 | `8e2a4194` |
| 페트라(요르단) | El Khazneh and Street of Facade in Petra (Jordan) | nagao-t | Streamed SOG | 280.7MB | 8,996,459 | 5 | 3 | 2026-10-18 | 꺼짐 |  | `c6865a6b` |
| 악고(Acre) | Acre | mosheca | SOG | 16.8MB | 1,020,854 | 1 | 3 | 2025-11-14 | 꺼짐 |  | `8e514749` |
| 로마(포로 로마노) | Basilica of Maxentius | flyoverzone | SOG | 110.3MB | 9,324,364 | 1 | 0 | 2026-01-31 | 꺼짐 |  | `771441e0` |
| 로마(포로 로마노) | Basilica Nova / Basilica of Maxentius (IV cent.) | team_3d_stoa | SOG | 45.8MB | 3,000,000 | 1 | 3 | 2026-03-27 | 꺼짐 | **제외**: 올린이 설명이 "3D virtual reconstruction"(가상 복원) | `e85f4fba` |
| 아덴(파르테논) | Acropolis Parthenon (Synthetic scene) | flyoverzone | SOG | 39.1MB | 2,767,233 | 1 | 3 | 2026-01-13 | 꺼짐 | **제외**: 제목이 "Synthetic scene"(합성) | `6c73f114` |
| 아덴(아크로폴리스) | Acropolis in Athens | flyoverzone | SOG | 73.6MB | 6,543,451 | 1 | 0 | 2026-01-21 | 꺼짐 |  | `40fb87e8` |
| 로마(콜로세움) | Colosseo - test 174 photos | scan3d_pro | SOG | 39.8MB | 2,933,145 | 1 | 3 | 2025-09-23 | 꺼짐 |  | `d6062095` |
| 오스티아(로마 외항) | Ostia Antica (Roma) ITALY | sta_3d | Streamed SOG | 247.7MB | 4,997,661 | 4 | 3 | 2026-12-23 | 꺼짐 |  | `1377c7b7` |
| 예루살렘(1873년 축소 모형) | Stefan Illes Jerusalem model_polycam | mosheca | SOG | 29.3MB | 2,024,845 | 1 | 3 | 2026-03-30 | 꺼짐 | **제외**: 축소 모형 | `4ac85d61` |
| 유대 평지(베이트 로야) | Beit Loya Church Ruins | fatfudge | Streamed SOG | 490.1MB | 13,567,267 | 5 | 3 | 2026-06-15 | 꺼짐 | 올린이 설명: 5세기 비잔틴 교회 | `e2313236` |

"LOD 단계"가 1이면 한 덩어리, 2 이상이면 Streamed SOG로 나눠 받는 장면이다. SH는 구면 조화 차수다.

검색 0건이던 말: megiddo, hazor, lachish, caesarea, capernaum, magdala, qumran, corinth, areopagus, temple mount, mount of olives, gethsemane, holy sepulchre, western wall, siloam, bethlehem, nazareth, jericho, hebron, pergamon, sardis, laodicea, hierapolis, babylon, persepolis, damascus, sidon.

1,723장면 전체의 내려받기 설정: 꺼짐 1,312 / CC BY 352 / CC BY-NC 24 / CC BY-NC-SA 23 / CC BY-NC-ND 8 / CC BY-SA 3 / CC BY-ND 1.

## D. Open Heritage 3D — 원자료(LiDAR·사진측량)

프로젝트 페이지에서 직접 읽은 값이다. 내려받기는 이름·소속·이메일을 적는 양식과 약관 동의가 필요해서 하지 않았다. 꾸러미 안에 무엇이 들었는지는 미확인이다.

| 유적 | 자료와 크기 | 수집 시기 | 라이선스 | id |
|---|---|---|---|---|
| Ancient Corinth (페이레네 샘, 아폴론 신전) | 지상 LiDAR 17.24GB. CyArk 2018, ASCSA·그리스 문화부 협력 | 2015-06-13~17 | CC BY-NC-SA 4.0 | `h3r7-t916` |
| San Lorenzo in Miranda / Temple of Antoninus and Faustina (포로 로마노) | 항공 사진측량 1.78GB + LiDAR 164GB | 2022-09~2024-01 | CC BY-NC | `yf3n-hj29` |
| Santa Maria Antiqua al foro Romano | LiDAR 1.4GB | 2007 | CC BY-NC-SA | `srn0-8v04` |
| Pantheon | LiDAR 0.1GB | 미확인 | CC BY-NC-SA | `t9sj-mf53` |
| Church of the Nativity, Bethlehem | LiDAR 10.5GB. 상태 "Upcoming" | 2026-03-07 | CC BY-NC | `D6088K` |
| Ananias Chapel, Damascus | LiDAR 7.87GB. CyArk 2019 | 2017-08-09~13 | CC BY-NC-SA | `j4g0-ek82` |
| Hippos NE Insulae, Israel | LiDAR 8.79GB | 2019-07 | CC BY-NC-ND | `e3tw-gb83` |
| Temple of Eshmun (시돈 부근) | LiDAR 27.7GB + 사진측량 149.53GB | 2017-01 | CC BY-NC-SA | `ys65-1p53` |
| Madaba Burnt Palace | 49.02GB + 3.36GB | 2020-12 | CC BY-NC-SA | `7bzx-v340` |
| Khirbat en-Nahas, Jordan | LiDAR 23GB | 미확인 | CC BY | `jzqg-pc30` |
| Temple of Bel – Fusion, Palmyra | 132GB | 미확인 | CC BY | `D6VP4Z` |
| Deir Mar Saba | 항공 17GB | 미확인 | CC BY-NC | `ytkp-dm38` |
| Delphi | 항공 64GB | 미확인 | CC BY-NC | `D6RP5D` |
| Paphos Castle | 미확인 | 미확인 | CC BY-NC-SA | `D60P46` |
| Pompeii | 미확인 | 미확인 | CC BY-NC-SA | `88jt-yz94` |
| Ramesseum – Thebes | 0.944GB | 2004 | CC BY-NC-SA | `s9by-nv28` |
| Karnak Obelisks | 미확인 | 미확인 | CC BY-NC-ND | `rmgv-c264` |

목록(598건)에서 므깃도, 하솔, 라기스, 쿰란, 마사다, 에베소, 아레오바고는 찾지 못했다.

## E. 그 밖에 본 것

| 곳 | 본 것 | 상태 |
|---|---|---|
| Wikimedia Commons | 범주별 파일 수만 조회: Caesarea Maritima 980, Masada 655, Library of Celsus 264, Tel Megiddo 235, Tel Lachish 229, Qumran 136, Capernaum 126, Ancient Corinth 68 | 사진마다 라이선스가 다르다. 사진으로 직접 학습하는 길은 이번 범위 밖이라 더 보지 않았다 |
| Polycam | "저장할 수 있는 Explore 콘텐츠는 CC 4.0"이라는 도움말이 있다는 검색 결과만 봄 | 원문 페이지가 403. **미확인**(어느 CC인지도 모름) |
| Luma, Scaniverse 공개 장면 | 보지 못함 | **미확인** |
| heritage.jmc.ac.il (예루살렘 유산 3D 안내) | `jerusalemheritage` Sketchfab 계정으로 이어진다는 검색 결과만 봄 | 원문 페이지가 403. **미확인** |
