# 데이터베이스

MySQL 8.4, 문자셋 `utf8mb4`, 엔진 InnoDB를 사용합니다. 테이블은 서버가 시작할 때 `spring/src/main/resources/schema.sql` 로 만들며, 이미 있으면 그대로 둡니다.

## 테이블

### cards

| 컬럼 | 타입 | 설명 |
|---|---|---|
| id | BIGINT, PK | 카드 번호. `cards.json` 의 값을 그대로 사용 |
| category | VARCHAR(128) | 카테고리 이름 |
| front | TEXT | 앞면(문제) |
| back | TEXT | 뒷면(정답) |

### answers

| 컬럼 | 타입 | 설명 |
|---|---|---|
| id | BIGINT, PK, AUTO_INCREMENT | 저장 순서 |
| card_id | BIGINT, FK → cards.id | 응답한 카드 |
| known | BOOLEAN | 외웠으면 true |
| answered_at | TIMESTAMP(6) | 응답 시각(UTC, 마이크로초) |

인덱스 `ix_answers_card (card_id, id)` 가 있습니다.

### settings

| 컬럼 | 타입 | 설명 |
|---|---|---|
| id | INT, PK | 항상 1 |
| dark | BOOLEAN | 다크 모드 |
| shuffle | BOOLEAN | 카드 섞기 |

설정은 한 행만 사용합니다. 기본값은 다크 모드 꺼짐, 카드 섞기 켜짐입니다.

## 데이터 규칙

- 응답은 수정하지 않고 추가만 합니다. 카드별 마지막 응답이 현재 상태입니다.
- 응답 초기화(`DELETE /api/answers`)는 answers 테이블만 비우고 cards와 settings는 건드리지 않습니다.
- answers가 cards를 외래키로 참조하므로, 응답 기록이 있는 카드는 바로 삭제할 수 없습니다.

## 초기 데이터 입력 (Bootstrap)

서버가 시작될 때 `Bootstrap.java` 가 다음 순서로 동작합니다.

1. `IMPORT_SNAPSHOT` 환경변수가 없고 카드가 이미 있으면, 설정 행이 없을 때만 기본 설정을 넣고 끝냅니다.
2. 그 밖의 경우에는 cards, answers, settings가 모두 비어 있어야 합니다. 하나라도 데이터가 있으면 아무것도 덮어쓰지 않고 시작을 중단합니다.
3. 스냅숏이 없으면 JAR에 포함된 `cards.json` 을, 있으면 스냅숏 파일을 읽어 카드, 응답, 설정을 넣습니다.
4. 같은 트랜잭션 안에서 저장한 내용을 다시 조회해 원본과 비교하고, 하나라도 다르면 전체를 롤백합니다.

따라서 처음 실행한 뒤에 `cards.json` 을 고쳐도 기존 DB에는 반영되지 않습니다. 카드 변경 방법은 [cards.md](cards.md) 를 참고하세요.

## 데이터 보관

Docker Compose를 사용하면 데이터는 `aice_data` 볼륨에 저장됩니다. `docker compose down` 과 `up` 으로는 지워지지 않지만, `docker compose down -v` 나 볼륨 삭제를 하면 모두 지워집니다. 볼륨 자체는 백업이 아니므로 따로 백업해 두어야 합니다.

```sh
# 백업 예시
docker compose exec db sh -c 'MYSQL_PWD="$MYSQL_PASSWORD" mysqldump -u aice --no-tablespaces aice' > backup.sql
```

백업 파일에는 학습 기록이 들어 있으므로 레포에 커밋하지 않습니다.
