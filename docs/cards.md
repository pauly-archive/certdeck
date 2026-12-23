# 카드 데이터

## 파일 형식

카드 파일은 두 개입니다.

| 파일 | 카드 묶음 | 카드 번호 | 쓰는 곳 |
|---|---|---|---|
| `cards.json` (레포 루트) | AICE 파이썬 40장 | 1~40 | 웹 버전과 서버 버전 |
| `src/decks/history.json` | 한국사 40장 | 1001~1040 | 웹 버전만 |

두 파일 모두 카드 객체의 배열입니다. `cards.json` 은 `{"cards": [...]}` 형태도 읽을 수 있습니다.

```json
[
  { "id": 1, "category": "라이브러리 기초", "front": "NumPy를 np라는 별칭으로 불러오세요.", "back": "import numpy as np" }
]
```

| 필드 | 조건 |
|---|---|
| id | 1 이상의 정수, 파일 안에서 중복 불가 |
| category | 빈 문자열 불가, 최대 128자 |
| front | 빈 문자열 불가 |
| back | 빈 문자열 불가 |

`cards.json` 에 조건에 맞지 않는 카드가 하나라도 있으면 서버가 시작되지 않습니다.

웹 버전은 두 파일을 함께 읽고 카드마다 묶음 값 `deck`(`aice` 또는 `history`)을 붙입니다(`src/lib/browser.ts`). 파일에는 `deck` 을 적지 않습니다. 서버 버전의 카드처럼 `deck` 이 없는 카드는 AICE 카드로 봅니다. 두 묶음의 응답은 같은 학습 기록에 쌓이고 카드 번호로 구분하므로, 묶음끼리 번호가 겹치면 안 됩니다. `tests/decks.test.mjs` 가 번호 중복과 카테고리별 장수를 확인합니다.

## 현재 카드 구성

### AICE 파이썬

AICE 시험 대비 파이썬 예제 40장입니다. 전체 카드는 [study.md](study.md) 에서 볼 수 있습니다.

| 카테고리 | 장수 | 내용 |
|---|---|---|
| 라이브러리 기초 | 10 | 라이브러리 import, 데이터 읽기와 확인 |
| 데이터 전처리 | 10 | 결측치 처리, 데이터 변환 |
| 데이터 시각화 | 10 | 그래프 그리기 |
| 머신러닝 | 10 | 모델 학습과 성능 평가 |

### 한국사

한국사능력검정시험 대비용으로 시대별 주요 사건과 인물과 제도를 묻는 40장입니다. 앞면은 물음이고 뒷면은 해요체 답입니다. 전체 카드는 [history.md](history.md) 에서 볼 수 있습니다.

| 카테고리 | 장수 | 내용 |
|---|---|---|
| 선사와 고대 | 10 | 선사 시대와 고조선부터 삼국과 남북국까지 |
| 고려 | 10 | 건국과 제도 정비부터 대외 항쟁과 공민왕 개혁까지 |
| 조선 | 10 | 건국부터 임진왜란과 병자호란, 실학, 흥선 대원군까지 |
| 근현대 | 10 | 개항부터 국권 피탈과 독립운동, 4.19 혁명까지 |

## 한국사 카드 출처

- 시험 기출 문항을 옮기지 않았습니다. 사실만 확인해 문장을 새로 썼습니다
- 사실은 2026-12-23 에 아래 한국어 위키백과 문서에서 확인했습니다
- 기록마다 내용이 다른 것은 넣지 않았습니다. 대조영의 출신은 구당서와 신당서의 기록이 달라 적지 않고, 고구려 유민과 말갈족을 이끌었다는 내용만 적었습니다
- 8조법은 한서 지리지에 전하는 세 조항만 적었습니다
- 카드를 고칠 때도 출처에서 확인한 내용만 쓰고 이 표를 함께 고칩니다

| 카드 | 확인한 문서 |
|---|---|
| 1001 | [빗살무늬토기](https://ko.wikipedia.org/wiki/빗살무늬토기) |
| 1002 | [팔조지교](https://ko.wikipedia.org/wiki/팔조지교) |
| 1003 | [삼국유사](https://ko.wikipedia.org/wiki/삼국유사) |
| 1004 | [근초고왕](https://ko.wikipedia.org/wiki/근초고왕) |
| 1005 | [광개토대왕릉비](https://ko.wikipedia.org/wiki/광개토대왕릉비) |
| 1006 | [진흥왕](https://ko.wikipedia.org/wiki/진흥왕) |
| 1007 | [살수 대첩](https://ko.wikipedia.org/wiki/살수_대첩) |
| 1008 | [기벌포 전투](https://ko.wikipedia.org/wiki/기벌포_전투) |
| 1009 | [고왕](https://ko.wikipedia.org/wiki/고왕) |
| 1010 | [신문왕](https://ko.wikipedia.org/wiki/신문왕) |
| 1011 | [태조 (고려)](https://ko.wikipedia.org/wiki/태조_%28고려%29) |
| 1012 | [광종 (고려)](https://ko.wikipedia.org/wiki/광종_%28고려%29) |
| 1013 | [성종 (고려)](https://ko.wikipedia.org/wiki/성종_%28고려%29), [최승로](https://ko.wikipedia.org/wiki/최승로) |
| 1014 | [서희](https://ko.wikipedia.org/wiki/서희) |
| 1015 | [귀주 대첩](https://ko.wikipedia.org/wiki/귀주_대첩) |
| 1016 | [별무반](https://ko.wikipedia.org/wiki/별무반) |
| 1017 | [무신정변](https://ko.wikipedia.org/wiki/무신정변) |
| 1018 | [삼별초](https://ko.wikipedia.org/wiki/삼별초) |
| 1019 | [공민왕](https://ko.wikipedia.org/wiki/공민왕) |
| 1020 | [직지심체요절](https://ko.wikipedia.org/wiki/직지심체요절) |
| 1021 | [태조 (조선)](https://ko.wikipedia.org/wiki/태조_%28조선%29) |
| 1022 | [훈민정음](https://ko.wikipedia.org/wiki/훈민정음) |
| 1023 | [경국대전](https://ko.wikipedia.org/wiki/경국대전) |
| 1024 | [한산도 대첩](https://ko.wikipedia.org/wiki/한산도_대첩) |
| 1025 | [병자호란](https://ko.wikipedia.org/wiki/병자호란) |
| 1026 | [대동법](https://ko.wikipedia.org/wiki/대동법) |
| 1027 | [균역법](https://ko.wikipedia.org/wiki/균역법) |
| 1028 | [규장각](https://ko.wikipedia.org/wiki/규장각) |
| 1029 | [정약용](https://ko.wikipedia.org/wiki/정약용) |
| 1030 | [척화비](https://ko.wikipedia.org/wiki/척화비) |
| 1031 | [조일수호조규](https://ko.wikipedia.org/wiki/조일수호조규) |
| 1032 | [갑신정변](https://ko.wikipedia.org/wiki/갑신정변) |
| 1033 | [동학 농민 혁명](https://ko.wikipedia.org/wiki/동학_농민_혁명) |
| 1034 | [갑오개혁](https://ko.wikipedia.org/wiki/갑오개혁) |
| 1035 | [대한제국](https://ko.wikipedia.org/wiki/대한제국) |
| 1036 | [을사조약](https://ko.wikipedia.org/wiki/을사조약) |
| 1037 | [대한민국 임시정부](https://ko.wikipedia.org/wiki/대한민국_임시정부) |
| 1038 | [신간회](https://ko.wikipedia.org/wiki/신간회) |
| 1039 | [대한민국 정부 수립](https://ko.wikipedia.org/wiki/대한민국_정부_수립) |
| 1040 | [4.19 혁명](https://ko.wikipedia.org/wiki/4%C2%B719_혁명) |

## 카드를 고치거나 추가할 때

### 한국사 카드

`src/decks/history.json` 을 고치면 다음 배포부터 웹 버전에 바로 반영됩니다. 기존 카드의 `id` 는 바꾸지 말고, 새 카드는 1041부터 씁니다. 카드를 고친 뒤에는 [history.md](history.md) 를 같은 내용으로 고칩니다. `npm test` 가 두 파일이 같은지 확인합니다.

### AICE 카드

`cards.json` 은 빈 DB에 처음 한 번만 들어갑니다. 이미 실행 중인 DB에는 파일을 고쳐도 반영되지 않습니다.

- **학습 기록을 버려도 되는 경우**: 백업을 받은 뒤 볼륨을 지우고(`docker compose down -v`) 다시 실행하면 새 `cards.json` 이 들어갑니다.
- **학습 기록을 유지해야 하는 경우**: `cards.json` 을 고친 뒤 같은 내용을 SQL로 직접 넣습니다. 기존 카드의 `id` 는 바꾸지 말고, 새 카드는 사용하지 않은 번호를 씁니다.

```sql
INSERT INTO cards (id, category, front, back)
VALUES (41, '데이터 전처리', '중복 행을 제거하세요.', 'df = df.drop_duplicates()');
```

## 다른 자격증을 추가할 때 고쳐야 할 곳

카드 묶음의 이름과 소개 문구와 카테고리(이름, 영문 라벨, 아이콘, 설명, 색)는 `src/decks.ts` 의 `DECKS` 한 곳에 있습니다. 홈과 카드 목록과 통계와 학습 화면은 이 목록을 읽습니다.

웹 버전에 새 묶음을 더할 때는 다음을 고칩니다.

1. `src/decks/` 에 카드 파일을 만듭니다. 번호는 다른 묶음과 겹치지 않게 새 천 단위(예: 2001부터)로 씁니다
2. `src/model.ts` 의 `DeckId` 에 새 묶음 값을 더합니다
3. `src/decks.ts` 의 `DECKS` 에 묶음 정보를 더합니다. 답이 코드이면 `code: true` 로 둡니다
4. `src/lib/browser.ts` 에서 새 파일을 읽어 `tagDeck` 으로 묶음 값을 붙입니다
5. `tests/decks.test.mjs` 와 이 문서와 [features.md](features.md) 를 고칩니다

카테고리만 늘리는 경우에는 `DECKS` 에서 그 묶음의 카테고리 목록에 더하면 됩니다. 목록에 없는 카테고리의 카드는 전체 진행률에는 포함되지만, 홈의 카테고리별 진행률과 통계의 카테고리별 정답률에는 나타나지 않습니다.

카테고리 색 클래스는 네 가지(`cat-lib`, `cat-prep`, `cat-viz`, `cat-ml`)입니다. 카테고리가 다섯 개 이상이면 `src/views/views.css` 에 색을 더해야 합니다.

앱 이름 CertDeck은 자격증 공용 이름이라 새 자격증을 추가해도 고치지 않습니다.

### 서버 버전에 묶음을 더하려면

서버 버전(Spring 과 FastAPI 미리보기)은 지금도 AICE 카드만 다루고, 카드 데이터와 cards 테이블에 묶음 필드가 없습니다. 서버 버전에서도 여러 자격증을 다루려면 대략 다음 작업이 필요합니다. 아직 하지 않았습니다.

1. cards 테이블과 `cards.json` 에 묶음 필드(예: `deck`) 추가
2. `schema.sql`, `Storage.java`, `Payload.java`, `Bootstrap.java`, `export_sqlite.py` 수정
3. `DELETE /api/answers` 에 묶음별 삭제를 더하고 [api.md](api.md) 갱신
4. 기존 DB에 컬럼 추가와 기본값 입력을 위한 마이그레이션 SQL 준비
