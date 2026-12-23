# 말하기 모의고사

말하기 탭에서 TOEIC Speaking과 OPIc 모의고사를 풉니다. 모든 지문과 질문과 그림은 이 저장소에서 새로 만든 연습용입니다. 실제 시험 문항과 ETS 또는 ACTFL 예시 문항은 옮기지 않았습니다.

모의고사는 화면 코드와 정적 문항만 씁니다. Spring과 FastAPI 서버와 데이터베이스와 계정 동기화는 바뀌지 않습니다.

## 확인한 시험 형식

### TOEIC Speaking

ETS 응시자 안내서와 ETS 시험 소개 페이지를 기준으로 합니다. 일본 IIBC 형식 안내와도 수치를 대조했습니다.

| 문항 | 유형 | 준비 시간 | 답변 시간 | 배점 |
|---|---|---|---|---|
| 1~2 | Read a text aloud | 45초 | 45초 | 0~3 |
| 3~4 | Describe a picture | 45초 | 30초 | 0~3 |
| 5~7 | Respond to questions | 질문 뒤 3초 | 15초 15초 30초 | 0~3 |
| 8~10 | Respond to questions using information provided | 정보 읽기 45초와 질문 뒤 3초 | 15초 15초 30초 | 0~3 |
| 11 | Express an opinion | 45초 | 60초 | 0~5 |

- 전체 11문항이고 시험 시간은 약 20분입니다.
- 8번부터 10번 질문은 음성으로만 나오고 10번 질문은 두 번 들려줍니다. 표는 세 문항 내내 화면에 남습니다.
- 문항 점수를 합산해 0~200점으로 환산하며 점수는 10점 단위입니다. ETS는 환산표를 공개하지 않습니다.
- 점수 구간은 0~30점부터 190~200점까지 8개입니다. 한국TOEIC위원회 사이트는 이 구간을 Level 1부터 Level 8로 표기합니다.

### OPIc

OPIc 공식 사이트의 시험 소개를 기준으로 합니다.

| 항목 | 공식 안내 |
|---|---|
| 문항 수 | 12~15문항 |
| 시험 시간 | 본 시험 40분이고 오리엔테이션을 더하면 약 60분 |
| 오리엔테이션 | Background Survey와 Self Assessment와 녹음 점검과 샘플 문항 |
| 1차 세션 | 개인 맞춤형 문항 약 7문항 |
| 난이도 재조정 | 쉬운 질문과 비슷한 질문과 어려운 질문 중 선택 |
| 2차 세션 | 개인 맞춤형 문항 약 5~8문항 |
| 답변 방식 | 질문은 두 번까지 듣고 문항별 답변 시간 제한이 없음 |
| 평가 영역 | Function과 Accuracy와 Content/Context와 Text Type |
| 등급 | AL과 IH와 IM3과 IM2와 IM1과 IL과 NH와 NM과 NL |
| 채점 | 영어는 자동 채점 뒤 사람이 검수 |

아래 내용은 공식 자료가 아니라 개인 학습 노트에 정리한 응시 후기입니다.

- 문항은 자기소개와 콤보 두 세트와 난이도 재조정과 콤보 한 세트와 롤플레이 세 문항과 14번과 15번 순서로 나옵니다.
- 자가 평가는 1단계부터 6단계까지이고 설문은 12개 이상 골라야 넘어갑니다.
- 13번은 롤플레이 상황과 관련된 본인의 과거 경험을 묻습니다.

## 모의고사 구성

### TOEIC Speaking

- 모의고사 2회분이 있습니다. 회차마다 지문 두 개와 그림 두 장과 인터뷰 질문 세 개와 일정표 문항 세 개와 의견 문항 한 개가 있습니다.
- 시작하면 안내 음성과 준비 시간과 신호음과 답변 시간이 실제 순서대로 이어집니다. 답변 시간에는 녹음합니다.
- 그림은 직접 그린 SVG입니다. 파일은 public/speaking 폴더에 있습니다.
- 끝나면 녹음을 다시 듣고 예시 답변과 공략 요령을 보며 문항마다 스스로 점수를 고릅니다. 합계는 35점 만점입니다. 공식 환산표가 없으므로 예상 점수는 계산하지 않습니다.

### OPIc

- 설문 주제 12개 중 4개 이상을 고릅니다. 사는 곳 주제는 항상 후보에 들어갑니다.
- 자가 평가 6단계 중 하나를 고르고 15문항으로 진행합니다.

| 문항 | 내용 | 주제 |
|---|---|---|
| 1 | 자기소개 | 고정 |
| 2~4 | 콤보 세트 | 설문 주제 |
| 5~7 | 콤보 세트 | 다른 설문 주제 |
| 재조정 | 쉬운 질문과 비슷한 질문과 어려운 질문 중 선택 | |
| 8~10 | 콤보 세트 | 돌발 주제 |
| 11~13 | 롤플레이 질문하기와 문제 해결과 관련 경험 | 롤플레이 6개 중 하나 |
| 14~15 | 고난도 세트 | 다른 돌발 주제 |

- 단계별 유형 규칙은 공식 공개 자료가 없어 이 앱이 정한 연습용 규칙입니다. 5단계 이상이면 콤보가 묘사와 과거 경험과 비교로 나오고 4단계 이하이면 묘사와 습관과 과거 경험으로 나옵니다. 14번과 15번은 3단계 이상이면 비교와 사회 이슈이고 2단계 이하이면 묘사와 습관입니다.
- 질문이 끝나면 녹음이 시작되고 다음을 누르면 녹음을 마칩니다. 다시 듣기는 문항마다 한 번입니다.
- 화면에는 연습용으로 경과 시간과 40분 기준을 보여 줍니다.
- 끝나면 녹음과 문항 유형별 요령을 보고 평가 영역 네 가지를 스스로 점검합니다. 종합 판정 시험이므로 등급은 계산하지 않습니다.

## 녹음과 개인 정보

- 녹음은 브라우저 메모리에만 있고 서버로 보내지 않습니다. 화면을 나가면 지워집니다.
- 모의고사 결과와 녹음은 학습 기록과 계정 동기화에 넣지 않습니다.
- 질문 음성은 브라우저 음성 합성을 씁니다. 음성 합성이 없는 브라우저에서는 질문을 글로 보여 줍니다.

## 파일

| 파일 | 내용 |
|---|---|
| src/speaking/toeic.ts | TOEIC Speaking 형식과 문항과 진행 단계 |
| src/speaking/opic.ts | OPIc 설문 주제와 문항과 출제 규칙 |
| src/speaking/media.ts | 음성 합성과 신호음과 녹음 |
| src/views/Speaking.tsx | 시험 선택 화면 |
| src/views/ToeicMock.tsx | TOEIC Speaking 진행과 돌아보기 |
| src/views/OpicMock.tsx | OPIc 진행과 돌아보기 |
| src/views/ClipPlayer.tsx | 녹음 재생과 정지 버튼 |
| tests/speaking.test.mjs | 시간과 배점과 문항 순서와 원본성 검사 |

## 문항을 추가할 때

- 실제 기출과 ETS 또는 ACTFL 예시 문항을 옮기지 않고 같은 형식으로 새로 씁니다.
- 그림은 직접 그리거나 라이선스를 확인한 자료만 씁니다.
- 시험 형식이 바뀌면 공식 자료를 다시 확인하고 이 문서와 테스트를 함께 고칩니다.
- 작업 뒤에는 npm run check를 실행합니다.

## 구현과 예정

| 구분 | 내용 |
|---|---|
| 구현 | TOEIC Speaking 2회분과 OPIc 맞춤 출제와 녹음 다시 듣기와 자가 채점 |
| 예정 | 회차 추가와 모의고사 결과 기록 |

## 출처

- [ETS TOEIC Speaking and Writing Tests Examinee Handbook](https://www.ets.org/content/dam/ets-org/pdfs/toeic/toeic-speaking-writing-examinee-handbook.pdf)
- [ETS TOEIC Speaking and Writing 소개](https://www.ets.org/toeic/test-takers/about/speaking-writing.html)
- [IIBC TOEIC Speaking Test 형식](https://www.iibc-global.org/english/toeic/test/speaking/about/format.html)
- [한국TOEIC위원회 TOEIC Speaking](https://www.toeicswt.co.kr/)
- [OPIc 공식 시험 소개](https://www.opic.or.kr/opics/servlet/controller.opic.site.about.AboutServlet?p_process=move-page-test-info)
