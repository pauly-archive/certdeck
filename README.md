# certdeck

[웹에서 바로 학습하기](https://pauly-archive.github.io/certdeck/) | [AICE 카드 보기](docs/study.md) | [한국사 카드 보기](docs/history.md) | [말하기 모의고사 안내](docs/speaking.md) | [GitHub Codespaces에서 앱 열기](https://codespaces.new/pauly-archive/certdeck?ref=main)

Codespaces에서 생성 버튼을 누르면 앱을 빌드합니다. 자동으로 열리지 않으면 포트 탭에서 4173을 엽니다. 기존 Codespace는 다시 시작하면 최신 체크아웃을 빌드합니다. 사용 후에는 Codespace를 중지하세요.

브라우저 버전은 `npm run build:pages`로 만듭니다. main에 푸시하면 GitHub Actions가 gh-pages 브랜치를 갱신하고 Pages 빌드를 요청하며, 해당 커밋의 배포 완료까지 확인합니다. 이 버전은 비로그인 기록을 브라우저에 저장합니다. 구글 로그인으로 공통 서버 pauly-api에 학습 응답과 설정을 계정별로 동기화합니다. 이전 브라우저 기록은 명시적으로 복사할 때만 가져오고 원본은 변경하지 않습니다. 아래 Docker 버전은 기존 MySQL에 저장합니다.

자격증 시험 준비를 위한 개인 암기 카드 앱입니다. 카드 앞면의 문제를 보고 답을 떠올린 뒤 뒤집어 확인하고, 외웠는지 여부를 기록합니다. 기록이 쌓이면 카테고리별 진행률과 자주 틀린 카드를 보고 약한 부분만 다시 복습할 수 있습니다.

현재는 AICE 시험 대비용 파이썬 예제 카드 40장과 한국사능력검정시험 대비용 한국사 심화 카드 280장이 들어 있습니다. 한국사는 여섯 시대별로 학습하며 키워드 5지선다와 반복 주제 필터과 연도 검색, 오답 복습을 지원합니다. 한국사 카드는 웹 버전에만 있고, 홈과 카드 목록과 통계 위의 카드 묶음 버튼으로 바꿔 가며 공부합니다. 서버 버전(Docker)은 지금처럼 AICE 카드만 다룹니다. 다른 자격증 카드 묶음을 더하는 방법은 [docs/cards.md](docs/cards.md) 에 있습니다.

말하기 탭에는 TOEIC Speaking과 OPIc 모의고사가 있습니다. 아직 개발자 모드라 코드를 넣어야 열립니다. 실제 시험과 비슷한 화면과 순서와 시간으로 진행하고, 끝나면 예상 점수 범위와 근거와 보완할 점을 보여 줍니다. 이 저장소의 문항은 모두 새로 만든 연습용이며 녹음은 서버로 보내지 않습니다.

## 주요 기능

- **학습 대시보드**: 전체 암기 진행률과 카테고리별 진행률을 한눈에 확인
- **카드 학습**: 카드를 뒤집어 답을 확인하고 "외웠어요" 또는 "아직이에요"로 기록. 스페이스나 엔터로 뒤집고 1과 2 또는 왼쪽과 오른쪽 화살표로 기록하는 키보드 단축키 지원
- **복습 모드**: 마지막 응답이 "아직이에요"인 카드만 모아서 다시 학습
- **카드 목록**: 카테고리 필터와 못 외운 카드만 보기 기능
- **학습 통계**: 최근 7일 학습 빈도, 카테고리별 정답률, 가장 많이 틀린 카드
- **카드 묶음 고르기**: 웹 버전에서 AICE 파이썬과 한국사 카드를 바꿔 가며 학습. 진행률과 통계는 고른 묶음 기준
- **설정**: 카드 순서 섞기, 다크 모드, 학습 기록 초기화(웹 버전은 고른 카드 묶음의 기록만)
- OPIc 유형별 말하기에서는 서베이와 돌발 질문과 롤플레이를 주제별로 골라 연습합니다. 모의고사는 설문에서 고른 주제를 집중 연습하거나 돌발 질문의 위치를 섞을 수 있습니다.
- **말하기 모의고사**: TOEIC Speaking 6회분과 실제 형식 설문 기반 OPIc 15문항을 실제 시간 규칙으로 연습하고 예상 점수 범위와 자가 채점 결과를 브라우저에 기록. OPIc 롤플레이(11 ~ 13번)만 따로 연습하고 질문 유형 맞히기로 유형별 답변 구조 익히기. 주제별 답변 키워드 메모를 돌아보기에서 비교. 돌아보기에서 문항별로 다시 풀고 처음 답과 비교. 소리 내어 읽기 발음 확인과 문장 읽기 연습. ETS 안내서 기준 TOEIC 채점 기준표. OPIc 예상 등급과 TOEIC 예상 점수 추이 그래프

## 기술 스택

| 구분 | 사용 기술 |
|---|---|
| 프론트엔드 | React 18, TypeScript, Vite 5 |
| 백엔드 | Java 21, Spring Boot 3.4, Spring Data JPA, Bean Validation |
| 데이터베이스 | MySQL 8.4 |
| 배포 | Docker, Docker Compose |
| 보조 도구 | Python 3 (SQLite 이관 스크립트), Bash (지속성 확인 스크립트) |

## 빠른 시작

Docker와 Docker Compose v2가 필요합니다.

```sh
read -rs -p 'MySQL app password: ' MYSQL_PASSWORD; echo; export MYSQL_PASSWORD
read -rs -p 'MySQL root password: ' MYSQL_ROOT_PASSWORD; echo; export MYSQL_ROOT_PASSWORD
docker compose up -d --build
curl --fail http://127.0.0.1:8000/api/health
```

실행이 끝나면 브라우저에서 `http://127.0.0.1:8000/` 으로 접속합니다. 처음 실행할 때 빈 데이터베이스에 `cards.json` 의 카드가 자동으로 들어갑니다.

프론트엔드만 고치면서 확인하려면 서버를 8000번 포트로 띄워 둔 상태에서 다음을 실행합니다.

```sh
npm install
npm run dev
```

## 폴더 구조

```
certdeck/
├── src/                 React 화면
│   ├── components/      홈 화면, 아이콘 등 공용 컴포넌트
│   ├── views/           학습, 카드 목록, 통계, 말하기 모의고사 화면
│   ├── speaking/        말하기 모의고사 문항과 음성, 녹음 도구
│   ├── decks/           한국사 카드 데이터 (웹 버전 전용)
│   ├── decks.ts         카드 묶음 정의와 묶음별 기록 계산
│   ├── lib/api.ts       API 호출 함수
│   └── model.ts         카드, 응답, 설정 타입 정의
├── spring/              Spring Boot 학습 서버
│   ├── src/main/java/   API, 엔티티, 초기 데이터 입력
│   ├── src/main/resources/schema.sql
│   ├── tools/           SQLite 이관 도구, 지속성 확인 스크립트
│   └── Dockerfile       React 빌드와 JAR 빌드를 한 이미지로 묶는 설정
├── backend/main.py      미리보기용 FastAPI 서버 (배포 이미지에는 포함되지 않음)
├── cards.json           AICE 카드 데이터 (서버 버전과 웹 버전 공용)
├── public/speaking/     사진 묘사 문항용 SVG 그림
├── compose.yaml         MySQL과 API 서버 실행 설정
└── docs/                상세 문서
```

## 문서

문서 전체 목록은 [docs/README.md](docs/README.md) 에 있습니다.

| 문서 | 내용 |
|---|---|
| [docs/features.md](docs/features.md) | 기능 설명서. 탭마다 하는 일과 키보드 단축키 |
| [docs/sync.md](docs/sync.md) | 웹 버전의 구글 로그인과 공통 서버 pauly-api 동기화 |
| [docs/architecture.md](docs/architecture.md) | 전체 구조, 화면 구성, 학습 상태 계산 방식 |
| [docs/api.md](docs/api.md) | REST API 명세 |
| [docs/database.md](docs/database.md) | 테이블 구조와 데이터 규칙 |
| [docs/cards.md](docs/cards.md) | 카드 데이터 형식과 새 자격증 카드 추가 방법 |
| [docs/deployment.md](docs/deployment.md) | 설치, 실행, 외부 MySQL 사용, SQLite 이관 절차 |
| [docs/speaking.md](docs/speaking.md) | 말하기 모의고사 형식과 출처와 문항 추가 규칙 |

## 주의 사항

Docker 버전은 인증이 없는 개인용 단일 프로필 앱입니다. 기존 Spring API를 인터넷에 직접 공개하지 않습니다. GitHub Pages 버전은 공통 서버의 구글 인증과 계정별 기록 API를 사용합니다. 서버 장애에도 브라우저 기록을 유지하며 동시 변경은 사용자가 선택합니다.

## 라이선스

글꼴 파일(Pretendard, Geist Mono)은 SIL Open Font License를 따릅니다. 자세한 내용은 `src/vibe-design/fonts/OFL.txt` 를 참고하세요.

한국사 홈 그림 `src/assets/hunmin-jeongeum.jpg` 는 위키미디어 공용의 [Hunmin jeong-eum.jpg](https://commons.wikimedia.org/wiki/File:Hunmin_jeong-eum.jpg) (훈민정음 언해본 첫 장, 퍼블릭 도메인)입니다.

전체 검사는 npm run check로 실행합니다. 실제 사용자 데이터를 쓰지 않는 계정 격리 및 저장 테스트와 Pages 빌드를 수행합니다.

같은 브라우저에서 공통 로그인은 최대 30일간 이어집니다. 로그아웃하면 연결된 앱에서 함께 로그아웃합니다.

아이폰 마이크 테스트에서 인식 시작 소리를 선택할 수 있습니다.

로그인한 계정에서 말하기 최근 기록의 말하기 결과 동기화를 직접 켜면 기기 간 저장과 삭제를 반영합니다.

OPIc 결과 요약은 돌아보기에서 자동 저장합니다. 로그인 후 비로그인 말하기 기록을 선택해 복사하거나 복사해 둔 돌아보기 텍스트를 복구할 수 있습니다. 인식 답변은 선택한 경우에만 기기에 보관합니다.

OPIc 연습 등급은 자기소개를 제외하고 다섯 단어 이상 인식된 답변이 네 개 이상일 때만 추정합니다. 8초 이상 진행했지만 단어가 인식되지 않은 문항이 일곱 개 이상이면 추정을 보류합니다. 앱의 연습 기준이며 기존 기록은 다시 채점하지 않습니다.

OPIc 연습 채점은 기본 동사 오류로 감지한 절과 질문 전체를 그대로 반복한 절을 완성된 절에서 제외합니다. 해당 절을 제외한 어휘로 주제어를 대조하고 문장 완성도와 문법 점수 비율의 제곱근을 어휘와 전개 점수에 곱합니다. 문항 번호와 함께 검토할 항목을 안내합니다. 동의어와 실제 의미의 일치 여부는 판단하지 못합니다.

OPIc 비교 문항은 대조 표현이나 두 시점의 단서를 확인합니다. 사회 이슈 문항은 완성된 절 두 개 이상과 원인이나 영향 또는 예시를 나타내는 표현을 확인합니다. 단서가 부족하면 해당 문항 점수에 0.65를 곱합니다. 이는 앱에서 정한 연습 기준입니다.
