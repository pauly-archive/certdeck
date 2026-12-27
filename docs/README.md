# CertDeck 문서

CertDeck 의 기능과 구조와 서버와 운영 방법을 문서별로 나누어 적습니다. 웹 버전 주소는 https://pauly-archive.github.io/certdeck/ 입니다.

## 처음 읽을 문서

| 문서 | 내용 |
| --- | --- |
| [features.md](features.md) | 기능 설명서. 탭마다 하는 일과 쓰는 방법 |
| [architecture.md](architecture.md) | 전체 구조와 화면 구성과 학습 상태 계산 방식 |
| [sync.md](sync.md) | 웹 버전의 구글 로그인과 공통 서버 pauly-api 동기화 |

## 서버 버전 문서

| 문서 | 내용 |
| --- | --- |
| [api.md](api.md) | Spring 서버 REST API 명세 |
| [database.md](database.md) | MySQL 테이블 구조와 데이터 규칙 |
| [deployment.md](deployment.md) | Docker 설치와 실행과 외부 MySQL 사용과 SQLite 이관 절차 |

## 내용 문서

| 문서 | 내용 |
| --- | --- |
| [cards.md](cards.md) | 카드 데이터 형식과 새 자격증 카드 추가 방법 |
| [study.md](study.md) | AICE 카드 40장 전체 보기 |
| [history.md](history.md) | 한국사 심화 카드 250장 전체 보기 |
| [speaking.md](speaking.md) | 말하기 모의고사 형식과 출처와 문항 추가 규칙 |

## 두 가지 실행 방식

| 방식 | 저장 위치 | 로그인 |
| --- | --- | --- |
| 웹 버전 GitHub Pages | 브라우저 저장소와 로그인했을 때 pauly-api | 구글 계정 |
| 서버 버전 Docker | Spring 서버와 MySQL | 없음. 개인 단일 프로필 |

- 두 방식은 같은 화면 코드를 쓰고 `src/lib/api.ts` 가 빌드 모드에 따라 저장 위치를 고릅니다
- 웹 버전은 Spring 서버나 FastAPI 미리보기 서버에 연결하지 않습니다

## 문서 규칙

- 문서와 화면 글은 한국어로 쓰고 이모지를 쓰지 않습니다
- REST 계약을 바꾸면 같은 커밋에서 api.md 를 고칩니다
- 이 폴더의 features.md 와 sync.md 는 2026-12-23 코드 기준입니다
