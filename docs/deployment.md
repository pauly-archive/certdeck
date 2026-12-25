# AICE 개인 학습 서버
Java 21 · Spring Boot · Spring Data JPA · MySQL 8.4. React 화면과 카드에 표시되는 파이썬 예제는 서버 기술과 독립적입니다. 서버 실행에는 Python이나 SQLite가 필요 없습니다. 개인용 단일 프로필이며 사용자 인증·계정별 격리를 제공하지 않으므로 API를 인터넷에 직접 공개하지 마세요.
## 설치 및 실행
배포 컨테이너는 React 화면을 빌드해 Spring JAR에 포함합니다. 실행이 끝나면 `http://127.0.0.1:8000/`에서 학습 앱을 열 수 있습니다. 배포 이미지에는 미리보기용 FastAPI 서버나 SQLite가 포함되지 않습니다.
Docker 및 Docker Compose v2를 준비합니다. **이관할 SQLite가 있으면 일반 실행 전에 아래 이관 절차부터 진행합니다.** 프로젝트 루트에서 다음을 실행합니다.
```sh
# 각 비밀번호는 별도로 생성한 긴 임의 값으로 입력 (Bash)
read -rs -p 'MySQL app password: ' MYSQL_PASSWORD; echo; export MYSQL_PASSWORD
read -rs -p 'MySQL root password: ' MYSQL_ROOT_PASSWORD; echo; export MYSQL_ROOT_PASSWORD
docker compose up -d --build
curl --fail http://127.0.0.1:8000/api/health
curl --fail http://127.0.0.1:8000/api/state
```
첫 실행은 이미지와 Maven 의존성을 내려받습니다. 서버가 아직 준비되지 않았다면 `docker compose logs db api`로 시작 상태를 확인하세요. 루트 `cards.json`의 실제 예제는 빌드 때 JAR에 포함되며 처음 빈 DB에서만 입력합니다. 이후 재시작은 기존 카드를 덮어쓰지 않습니다. 카드 순서·진행률·통계 화면에는 `/api/state`의 동일한 카드 및 누적 응답을 사용합니다.
`db`는 외부 포트를 열지 않으며, `api`는 기본적으로 루프백 8000에만 바인딩됩니다. `API_PORT`로 호스트 포트를 변경할 수 있습니다. React 개발 서버의 `/api/` 프록시 목적지는 같은 호스트의 8000번 포트여야 합니다. 실제 배포 시 React 정적 파일과 `/api/`를 같은 출처로 제공하고 개인 네트워크 또는 인증된 HTTPS 프록시 뒤에 두세요. 다른 기기에서 접속할 때 브라우저의 `localhost`는 그 기기 자신입니다.
DB 데이터는 Compose의 `aice_data` 명명 볼륨에 유지됩니다. 프로젝트 이름(기본: 디렉터리 이름)이 바뀌면 다른 볼륨을 선택하니 운영 시 고정하세요. 일반 `docker compose stop`/`start` 또는 `down`/`up`은 기록을 보존합니다. **`down -v`나 볼륨 삭제는 기록을 지웁니다.** 볼륨 자체는 백업이 아니므로 별도의 정기 백업을 보관하세요. 비밀번호 환경변수는 볼륨 최초 생성에 사용됩니다. 이후 변경 시 MySQL 계정 비밀번호도 별도로 변경해야 합니다.
### Compose 없이 외부 MySQL 사용
UTF-8(`utf8mb4`) 데이터베이스를 준비하고 전용 계정에 해당 DB의 테이블 생성·조회·쓰기 권한을 부여합니다. Java 21, Maven 3.9+ 환경에서:
```sh
export DB_URL='jdbc:mysql://HOST:3306/aice?connectionTimeZone=UTC&forceConnectionTimeZoneToSession=true&sslMode=VERIFY_IDENTITY'
export DB_USER=aice
read -rs -p 'Database password: ' DB_PASSWORD; echo; export DB_PASSWORD
cd spring
mvn package
java -jar target/cards-1.0.0.jar
```
외부 서버에 맞는 신뢰 인증서를 JVM에 등록하세요. `PORT` 기본값은 8000입니다. 접속 실패 시 다른 DB나 임시 저장소로 몰래 대체하지 않습니다.
## REST 계약
| 요청 | 내용 |
|---|---|
| `GET /api/health` | DB가 응답하면 `{"ok":true}` |
| `GET /api/state` | `{cards:[{id,category,front,back}],answers:[{cardId,known,at}],settings:{dark,shuffle}}` |
| `POST /api/answers` | `{ "cardId": 1, "known": false }` → 201, 저장된 응답 및 서버의 UTC 시각 |
| `PUT /api/settings` | `{ "dark": true, "shuffle": false }` → 200, 저장된 설정 |
| `DELETE /api/answers` | 응답 전체 초기화(204). 카드와 설정은 유지. UI에서는 반드시 확인 후 호출 |
쓰기에는 `Content-Type: application/json`을 사용합니다. 같은 카드에 대한 재응답은 별도 이력입니다. 응답은 시각 오름차순(동시각은 저장 순서)으로 제공되므로 카드별 마지막 응답이 현재 암기 상태입니다. 답이 없는 카드는 미학습입니다. 잘못된 입력은 400, 존재하지 않는 카드에 대한 응답은 404입니다.
## 기존 SQLite → MySQL (선택, 오프라인 1회)
1. 기존 서버 쓰기를 중단합니다. 원본 파일을 삭제하지 마세요. 운영 DB가 아닌 **비어 있는 별도 MySQL DB**로 이관합니다.
2. 이관용 컴퓨터에서만 Python 3.9+ 표준 라이브러리를 사용합니다. 새 출력 디렉터리 이름을 지정하세요.
   ```sh
   python3 spring/tools/export_sqlite.py /absolute/path/app.db /safe/aice-export
   ```
   SQLite 백업 API로 일관된 `original.sqlite3`를 먼저 만들고 무결성을 검사합니다. 기록이 있으면 `snapshot.json`도 만듭니다. 빈 초기 DB라면 백업만 남기고 일반 실행으로 진행합니다. 지원 구조: `cards(id,category,front,back)`, `answers(card_id,known,answered_at)`, 단일 `settings(dark,shuffle)`. 응답 및 설정에 추가 `id` 열을 허용합니다. 시각에 시간대가 없다면 UTC로 해석하므로 현지 시각 데이터는 먼저 별도 변환해야 합니다. 미지원 열·비어 있지 않은 미지원 테이블·다중 프로필은 임의로 버리지 않고 중단합니다. 이 경우 원본 백업 사본에서 명시적으로 열과 의미를 매핑한 뒤 다시 진행하세요.
3. 새 MySQL만 기동하고 일반 API 서버보다 먼저 일회성 이관 프로그램을 실행합니다. 비밀번호 환경변수는 위와 동일합니다. 스냅숏 단일 파일을 컨테이너 UID 10001이 읽을 수 있게 하되 디렉터리와 백업은 비공개로 유지하세요.
   ```sh
   docker compose up -d --wait db
   docker compose build api
   docker compose run --rm --no-deps \
     -v /safe/aice-export/snapshot.json:/import/snapshot.json:ro \
     -e IMPORT_SNAPSHOT=/import/snapshot.json api
   ```
   HTTP 포트를 열지 않고 동일한 JAR가 수행됩니다. 이미 카드·응답·설정이 있는 대상에는 병합하거나 덮어쓰지 않습니다. 하나의 트랜잭션에서 카드 내용·ID, 응답의 카드·정오·시각, 설정까지 다시 조회해 원본과 대조하고 불일치 시 롤백합니다. 시각은 마이크로초 정밀도까지 지원합니다.
4. 출력된 카드·응답 개수를 내보내기 결과와 대조한 후 `docker compose up -d api`를 실행합니다. `GET /api/state`로 재확인합니다. 오류 시 새 API로 전환하지 말고 백업과 기존 서버를 보존하세요.
## 지속성 확인
Docker Compose v2, Bash, curl, jq, OpenSSL이 있는 컴퓨터에서 `bash spring/tools/check_persistence.sh`를 실행할 수 있습니다. 별도의 프로젝트·임의 포트·전용 볼륨을 만들어 카드 응답과 설정을 저장한 뒤 MySQL과 Spring을 **모두 재시작**하고, 전체 상태 JSON이 같은지 비교합니다. 마지막에 **테스트 DB에서만** 응답 초기화가 카드·설정을 유지하는지 검사합니다. 테스트용 볼륨은 자동 삭제하지 않습니다. 이 절차는 배포 후 실행할 수 있는 검증 도구이며 실제 운영 환경에서 이미 통과했다는 의미는 아닙니다.

## 웹 버전 경로 목록

- `npm run build:pages` 를 하면 `public/routes.json` 이 그대로 `dist/routes.json` 이 되어 https://pauly-archive.github.io/certdeck/routes.json 으로 배포됩니다
- 모양은 `{ "app": "certdeck", "routes": [""] }` 입니다. pauly-api 의 주간 링크 점검이 이 파일을 읽어 목록의 주소가 200 인지 확인합니다
- 이 앱은 주소 경로나 해시 경로 없이 탭 상태로만 화면을 바꾸므로 첫 화면 `""` 하나만 넣습니다. 주소별 html 을 만드는 화면이 생기면 이 목록에도 넣습니다. 생성 시각처럼 바뀌는 값은 넣지 않습니다
- `tests/routes.test.mjs` 가 목록과 경로를 쓰는 코드가 없는지 검사합니다
