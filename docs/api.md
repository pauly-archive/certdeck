# REST API 명세

기본 주소는 `http://127.0.0.1:8000/api` 입니다. 요청 본문이 있는 경우 `Content-Type: application/json` 을 사용합니다. 시간은 모두 UTC ISO 8601 형식이며 마이크로초 단위까지 저장됩니다.

## 요약

| 메서드 | 경로 | 설명 | 성공 코드 |
|---|---|---|---|
| GET | `/api/health` | DB 연결 확인 | 200 |
| GET | `/api/state` | 카드, 응답 기록, 설정 전체 조회 | 200 |
| POST | `/api/answers` | 카드 응답 1건 저장 | 201 |
| PUT | `/api/settings` | 설정 저장 | 200 |
| DELETE | `/api/answers` | 응답 기록 전체 삭제 | 204 |

## GET /api/health

DB에 `SELECT 1` 을 실행해 응답하면 성공입니다.

```json
{ "ok": true }
```

DB에 연결할 수 없으면 500을 반환합니다.

## GET /api/state

화면에 필요한 데이터를 한 번에 돌려줍니다.

```json
{
  "cards": [
    { "id": 1, "category": "라이브러리 기초", "front": "NumPy를 np라는 별칭으로 불러오세요.", "back": "import numpy as np" }
  ],
  "answers": [
    { "cardId": 1, "known": true, "at": "2026-12-14T06:30:00.123456Z" }
  ],
  "settings": { "dark": false, "shuffle": true }
}
```

- `cards` 는 `id` 오름차순입니다.
- `answers` 는 `at` 오름차순이며, 시각이 같으면 저장된 순서를 따릅니다. 따라서 카드별로 가장 뒤에 있는 응답이 현재 상태입니다.

## POST /api/answers

카드 응답 1건을 저장합니다. 같은 카드에 다시 응답해도 기존 기록을 바꾸지 않고 새 기록이 추가됩니다.

요청

```json
{ "cardId": 1, "known": false }
```

응답 (201)

```json
{ "cardId": 1, "known": false, "at": "2026-12-14T06:31:10.654321Z" }
```

`at` 은 서버가 저장한 시각입니다.

| 상황 | 코드 |
|---|---|
| `cardId` 가 없거나 0 이하, `known` 이 없음 | 400 |
| 존재하지 않는 카드 | 404 |

## PUT /api/settings

설정 전체를 저장합니다. 두 값 모두 필요합니다.

요청

```json
{ "dark": true, "shuffle": false }
```

응답 (200)

```json
{ "dark": true, "shuffle": false }
```

값이 빠져 있으면 400을 반환합니다.

## DELETE /api/answers

응답 기록을 모두 삭제합니다. 카드와 설정은 그대로 남습니다. 되돌릴 수 없으므로 화면에서는 반드시 확인을 받은 뒤 호출합니다.

응답은 본문 없이 204입니다.

## 오류 응답

Spring 기본 오류 형식을 사용하며, 보안을 위해 오류 메시지 본문은 포함하지 않습니다(`server.error.include-message=never`). 화면에서는 상태 코드만 보고 안내 문구를 직접 보여 줍니다.

## 미리보기 서버와의 차이

`backend/main.py` (FastAPI) 는 같은 경로를 제공하지만 일부 동작이 다릅니다. 운영 기준은 Spring 서버입니다.

| 항목 | Spring | FastAPI 미리보기 |
|---|---|---|
| POST /api/answers 성공 코드 | 201 | 200 |
| DELETE /api/answers 응답 | 204, 본문 없음 | 200, `{"ok": true}` |
| answers 정렬 | 시각, 저장 순서 | 저장 순서 |

## GitHub Pages 계정 동기화

Pages 버전은 공통 서버 https://pauly-api.pauly1234.workers.dev 의 Google ID 토큰 검증 및 프로젝트 기록 API를 사용합니다. /api/v1/projects/certdeck/records/data 에 학습 응답과 설정만 저장합니다. 최초 저장과 수정에는 If-None-Match 또는 If-Match 조건을 보냅니다. 기존 Spring API 계약은 그대로 유지합니다.

웹 버전은 이 문서의 요청을 브라우저 저장소에서 처리합니다(`src/lib/browser.ts`). 이때 `GET state` 의 카드에는 묶음 값 `deck`(`aice` 또는 `history`)이 붙고, `DELETE answers?deck=history` 처럼 묶음을 주면 그 묶음의 응답만 지웁니다. Spring 과 FastAPI 의 `DELETE /api/answers` 는 그대로 전체 삭제입니다.
