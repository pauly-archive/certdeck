# 웹 버전 동기화

GitHub Pages 웹 버전이 학습 기록을 저장하고 공통 서버 pauly-api 와 맞추는 방법을 적습니다. 서버 버전의 Spring API 와 MySQL 은 이 흐름과 관계없습니다.

## 저장 위치

| 상태 | 브라우저 저장 키 | 서버 |
| --- | --- | --- |
| 로그인하지 않음 | `certdeck:aice:v1` | 보내지 않음 |
| 로그인함 | `certdeck:account:<내부 ID>:aice:v1` | `/api/v1/projects/certdeck/records/data` |

- 카드 원본은 저장소의 정적 자료이고 서버에 올리지 않습니다
- 서버에 올리는 것은 학습 응답과 설정뿐입니다. 말하기 녹음은 어디에도 저장하지 않습니다
- AICE 카드와 한국사 카드의 응답은 같은 기록에 들어갑니다. 한국사 카드 번호는 1001부터라 AICE 카드 번호(1~40)와 겹치지 않습니다
- 마지막으로 고른 카드 묶음은 `certdeck:deck` 키로 이 브라우저에만 두고 서버에 올리지 않습니다
- 말하기 모의고사 결과는 같은 계정 접두사 아래 `speaking-results:v1` 키로 이 브라우저에만 두고 서버에 올리지 않습니다
- `src/lib/api.ts` 가 웹 빌드에서는 `src/lib/browser.ts` 로 요청을 보내 브라우저 저장소에서 처리합니다

## 서버에 올리는 모양

```json
{
  "app": "certdeck",
  "savedAt": "2026-12-23T00:00:00.000Z",
  "data": {
    "progress": {
      "answers": [{ "cardId": 1, "known": true, "at": "2026-12-23T00:00:00.000Z" }],
      "settings": { "dark": false, "shuffle": true }
    }
  }
}
```

- 응답은 덮어쓰지 않고 쌓이는 기록입니다. 카드의 현재 상태는 그 카드의 마지막 응답입니다
- 내려받은 기록은 `progress` 말고 다른 항목이 있거나 모양이 틀리면 쓰지 않습니다

## 쓰는 API

| 메서드 | 경로 | 쓰는 때 |
| --- | --- | --- |
| GET | `/api/v1/me` | 로그인 직후 내부 사용자 ID 를 확인할 때 |
| GET | `/api/v1/projects/certdeck/records/data` | 서버 기록과 버전을 읽을 때 |
| PUT | `/api/v1/projects/certdeck/records/data` | 기록을 처음 만들거나 고칠 때 |
| DELETE | `/api/v1/projects/certdeck/records/data` | 서버 기록 삭제 |

- 모든 요청은 `Authorization: Bearer <Google ID 토큰>` 머리글을 씁니다
- 처음 만들 때는 `If-None-Match: *` 를 보내고 고칠 때는 `If-Match` 에 서버 버전을 보냅니다
- 서버 명세는 pauly-api 저장소의 docs/API.md 에 있습니다

## 로그인

1. 화면 위 계정과 동기화 칸을 열고 Google 버튼으로 로그인합니다
2. 앱이 `/api/v1/me` 로 서버가 확인한 내부 사용자 ID 를 받아 `certdeck:active-owner` 에 둡니다
3. ID 토큰은 내부 ID 와 묶어 탭 저장소에만 둡니다
4. 로그인 전 기록은 기존 기록 복사를 눌렀을 때만 계정 공간으로 가져옵니다. 이전 응답을 앞에 두고 같은 응답은 한 번만 넣으며 설정은 계정의 값을 씁니다. 원본 기록은 바꾸지 않습니다

### 로그인 유지 시간

- 로그인은 탭 세션 기준입니다. Google ID 토큰은 그 탭의 sessionStorage(`certdeck:id-token`)에만 두고, 발급 뒤 1시간인 토큰 만료 시각이 지나면(만료 30초 전부터) 쓰지 않습니다. 탭을 닫아도 사라집니다
- 로그인이 풀리면 계정과 동기화 칸이 다시 연결 필요로 바뀌고, 사용자가 칸을 열어 Google 버튼을 눌러야 다시 연결됩니다
- 탭으로 돌아오거나 포커스가 돌아와도 Google 자동 로그인(One Tap 자동 선택과 `prompt()`)을 부르지 않습니다. 예전에 있던 `resumeSession` 코드는 쓰이지 않아 지웠습니다
- 이 앱은 쿠키를 만들지 않습니다. Google 버튼을 누른 뒤 나오는 계정 고르기 창은 Google 이 관리합니다
- 고른 계정(`certdeck:active-owner`)은 localStorage 에 남습니다. 그래서 로그인이 풀린 뒤에도 그 계정의 브라우저 기록을 보여 주지만 다시 연결하기 전에는 서버에 읽거나 쓰지 않습니다. 로그아웃하면 로그인 전 공간으로 돌아갑니다

## 동기화

- 기록이 바뀌고 1초 뒤와 탭으로 돌아왔을 때와 다른 탭이 기록을 바꿨을 때 자동으로 맞춥니다. 지금 동기화 버튼도 있습니다
- 서버만 바뀌었으면 내려받고 이 기기만 바뀌었으면 올립니다
- 양쪽이 다르게 바뀌면 덮어쓰지 않고 멈춥니다. 이 기기 기록 사용과 서버 기록 사용 가운데 고르고 고르지 않은 쪽은 충돌 사본으로 남아 `certdeck-conflict-backup-YYYY-MM-DD.json` 으로 내려받을 수 있습니다
- 계정을 바꾸면 늦게 도착한 이전 계정의 응답을 버립니다

## 기록 파일

계정과 동기화 칸의 기록 파일 구역에서 내보내기, 가져오기, 충돌 사본 내려받기를 합니다. 로그인하지 않아도 쓸 수 있습니다. 파일은 pauly-archive 앱들이 함께 쓰는 형식이고 코드는 `src/lib/common.ts` 와 `src/lib/backup.ts` 에 있습니다.

```json
{
  "format": "pauly-archive-backup",
  "version": 1,
  "app": "certdeck",
  "kind": "export",
  "exportedAt": "2026-12-25T00:00:00.000Z",
  "data": { "progress": { "answers": [], "settings": { "dark": false, "shuffle": true } } }
}
```

- `data` 는 동기화가 서버에 올리는 기록과 같습니다. 지금 보고 있는 저장 공간(로그인한 계정 또는 로그인 전)만 담고, 말하기 결과와 메모 같은 이 브라우저 전용 기록은 넣지 않습니다
- `kind` 는 내보낸 파일이면 `export`, 충돌이나 가져오기 때 지금 기록을 남긴 사본이면 `conflict-backup` 입니다
- 파일 이름은 `certdeck-backup-YYYY-MM-DD.json` 이고 충돌 사본은 `certdeck-conflict-backup-YYYY-MM-DD.json` 입니다. 충돌 사본 이름의 날짜는 사본을 남긴 날입니다
- 충돌 사본은 계정 공간마다 하나를 `certdeck:account:<내부 ID>:conflict-backup`(로그인 전은 `certdeck:conflict-backup`)에 두고 새로 남기면 바뀝니다. 충돌 사본 내려받기 버튼은 사본이 있을 때만 보입니다

### 가져오기

1. 공통 형식 파일과 예전 충돌 백업 파일(`certdeck-backup.json`, `{ app, exportedAt, data }` 모양)을 읽습니다
2. 다른 앱 파일, 다른 버전, 깨진 JSON, 5 MB 보다 큰 파일은 거절하고 이유를 보여 줍니다
3. 기록 이름은 `progress` 만 받고 기존 검사 함수(`validProgress`)로 모양을 확인합니다. `__proto__` 같은 이름과 콜론이 든 이름, 모르는 이름, 모양이 틀린 기록은 버리고 버린 수를 알려 줍니다
4. 확인 창에서 같은 항목(학습 응답과 설정)은 파일 내용으로 바뀌고 지금 기록은 충돌 사본으로 남는다고 알립니다
5. 지금 기록을 충돌 사본으로 남긴 뒤 파일 기록을 이름 단위로 합칩니다. 같은 이름은 파일이 이기고 나머지는 그대로 둡니다. 로그인 중이면 평소 자동 동기화가 올립니다

## 저장 상태 화면

머리글의 저장 상태 버튼이나 계정과 동기화 칸의 링크로 엽니다. 웹 버전에만 있고 코드는 `src/views/StorageStatus.tsx` 와 `src/lib/status.ts` 에 있습니다. 화면 문구는 해요체입니다.

| 구역 | 보여 주는 것 |
| --- | --- |
| 브라우저 저장 공간 | 같은 주소(pauly-archive.github.io)의 앱별 항목 수와 대략의 크기 표. 이 앱 줄에 이 앱 표시를 붙이고 합계와 약 5 MiB 대비 비율을 보여 줍니다. 다른 앱의 기록은 보여 주기만 하고 지우지 않습니다 |
| 동기화 | 상태, 연결된 계정, 마지막 동기화 시각, 로그인 남은 시간(토큰 exp 기준), 로그인했을 때만 지금 동기화 버튼 |
| 최근 문제 | 저장 공간 부족, 동기화 오류, 기록 충돌, 로그인 만료나 거절, 가져오기 실패를 최근 20개까지. 비우기 버튼 |
| 기록 파일 | 내보내기, 가져오기, 충돌 사본 내려받기(있을 때만) |

- 크기는 키와 값의 글자 수에 2바이트를 곱한 대략값입니다. 같은 주소의 앱들이 저장 공간을 함께 쓰고 보통 주소마다 약 5 MiB 라는 안내는 MDN 의 [Storage quotas and eviction criteria](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria#web_storage) 문서("Browsers can store up to 5 MiB of local storage, and 5 MiB of session storage per origin.")를 따릅니다. 실제 한도는 브라우저마다 다릅니다
- 최근 문제는 `certdeck:status-log` 키 하나에 앱 전체로 남깁니다. 계정 공간이 아니고 동기화하지 않으며(`LOCAL_ONLY` 에 넣음) 기록 파일에도 넣지 않습니다. 같은 문제가 1분 안에 다시 오면 시각만 바꿉니다. 저장 공간이 가득 차 쓰지 못하면 그 페이지가 열려 있는 동안 메모리에만 둡니다
- 문제는 기존 오류 처리 자리에서 남깁니다. 동기화 오류와 충돌과 401 응답은 `src/lib/sync.ts`, 학습 기록 저장 공간 부족은 `src/lib/browser.ts` 가 보내는 `certdeck:storage-error` 이벤트, 학습 기록을 불러오지 못한 때는 `src/App.tsx`, 말하기 결과 저장 실패는 `src/speaking/resultStore.ts`, 가져오기 실패는 기록 파일 구역입니다

## 서버 기록 삭제

- 확인 창을 거친 뒤 이 앱의 서버 기록만 지우고 이 계정의 브라우저 기록도 지운 다음 로그인을 끊습니다
- 다른 앱의 서버 기록과 pauly-api 계정은 그대로 둡니다
- 지우기 전 브라우저 기록은 충돌 백업에 남깁니다

## 장애

- 서버에 연결하지 못해도 브라우저 기록으로 학습을 계속합니다
- 토큰이 만료되면 다시 연결 상태로 바뀝니다

## 테스트

`tests/account.test.mjs` 가 가짜 서버와 가짜 저장소로 계정 격리와 기존 기록 복사와 새 탭과 동시 최초 저장과 충돌과 서버 장애와 로그아웃과 서버 기록 삭제 범위를 검사합니다. `tests/backup.test.mjs` 는 기록 파일 왕복, 다른 앱과 다른 버전 거절, 예전 충돌 백업 읽기, `__proto__` 같은 이름 거르기, 가져오기 전 충돌 사본 남기기를 검사하고 `tests/common.test.mjs` 는 공통 형식 기준본 테스트입니다. `tests/status.test.mjs` 는 앱별 사용량 계산, 최근 문제 추가와 비우기, 저장 공간을 읽지 못하거나 가득 찼을 때 깨지지 않는지, 동기화 오류와 로그인 거절과 충돌과 저장 공간 부족이 남는지 검사합니다. `tests/relogin.test.mjs` 는 토큰이 없거나 만료됐을 때 포커스와 화면 복귀와 기록 변경이 Google 로그인과 서버 요청을 부르지 않는지, 앱 코드에 자동 로그인과 쿠키 쓰기가 없는지 검사합니다. 실제 사용자 데이터는 쓰지 않습니다.
