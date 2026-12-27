// TOEIC Speaking mock test data. Timings and score scales follow the ETS
// TOEIC Speaking and Writing Tests Examinee Handbook. Every passage, picture
// and question below is original practice material, not an ETS item.

export type ToeicKind = 'read' | 'picture' | 'respond' | 'info' | 'opinion'

export interface ToeicPart {
  kind: ToeicKind
  name: string
  label: string
  first: number
  last: number
  prep: number
  response: number[]
  reading?: number
  /** 0 부터 이 점수까지 매깁니다. ETS 응시자 안내서: 1 ~ 10번은 0 ~ 3점, 11번은 0 ~ 5점 */
  scale: number
  /** 평가 항목. ETS 응시자 안내서의 Evaluation Criteria 를 옮긴 것입니다 */
  criteria: string
  directions: string
  tip: string
  /** 점수별 설명(0점부터). ETS 응시자 안내서의 Scoring Guide 를 짧게 바꿔 쓴 것입니다 */
  rubric: string[]
}

/** 채점 기준표에 함께 적는 공식 사실. 출처는 docs/speaking.md 의 ETS 응시자 안내서와 IIBC 개편 안내입니다. */
export const TOEIC_SCORING = {
  /** 1, 2번은 발음과 억양 및 강세를 따로 0 ~ 3점으로 매깁니다(안내서). 둘을 합치는 방법은 공개되지 않았습니다 */
  readTwoScores: true,
  /** 모든 문항 점수의 합을 0 ~ 200점, 10점 단위로 바꿉니다 */
  scaled: { min: 0, max: 200, step: 10 },
  /** 2022년 6월 개편부터 공식 성적표에서 Proficiency level 표기가 빠졌습니다(IIBC). 점수 범위는 그대로입니다 */
  levelRemoved: '2022-06',
}

export interface ToeicQuestion {
  no: number
  kind: ToeicKind
  text: string
  sample: string
  picture?: { src: string; alt: string }
}

export interface ToeicSchedule {
  title: string
  notes: string[]
  head: string[]
  rows: string[][]
}

export interface ToeicSet {
  id: string
  title: string
  topics: string
  interview: string
  call: string
  schedule: ToeicSchedule
  questions: ToeicQuestion[]
}

export const TOEIC_PARTS: ToeicPart[] = [
  {
    kind: 'read', name: 'Read a text aloud', label: '지문 읽기', first: 1, last: 2, prep: 45, response: [45], scale: 3,
    criteria: '발음, 억양과 강세',
    directions: 'Read the text on the screen aloud. You have 45 seconds to prepare and then 45 seconds to read.',
    tip: '쉼표와 마침표에서 끊어 읽습니다. 나열은 마지막 항목 앞에서 올리고 마지막 항목에서 내립니다. 고유명사와 숫자는 또박또박 읽습니다.',
    rubric: ['무응답이거나 영어가 아니거나 시험과 관계없는 답입니다', '때로 알아들을 수 있지만 모국어 영향이 커서 지문 전달이 어렵고 강세와 억양이 맞지 않습니다', '대체로 알아들을 수 있고 강세와 억양도 대체로 맞지만 실수가 조금 있습니다', '매우 알아듣기 쉽고 강세, 끊어 읽기, 억양이 지문에 맞습니다'],
  },
  {
    kind: 'picture', name: 'Describe a picture', label: '사진 묘사', first: 3, last: 4, prep: 45, response: [30], scale: 3,
    criteria: '발음, 억양과 강세, 문법, 어휘, 문장 연결',
    directions: 'Describe the picture on the screen in as much detail as you can. You have 45 seconds to prepare and then 30 seconds to speak.',
    tip: '장소, 가장 눈에 띄는 사람과 행동, 주변 사물과 배경, 느낌이나 추측 순서로 말합니다. 사람의 행동은 현재진행형으로 말합니다.',
    rubric: ['무응답이거나 영어가 아니거나 시험과 관계없는 답입니다', '사진과 관련이 있을 수 있지만 알아들을 수 있는 말을 만드는 능력이 매우 제한됩니다', '사진과 관련은 있지만 의미가 흐려지는 곳이 있고 어휘와 문장 구조가 제한됩니다', '사진의 주요 특징을 묘사하고 대체로 알아듣기 쉬우며 생각을 조리 있게 표현합니다'],
  },
  {
    kind: 'respond', name: 'Respond to questions', label: '질문에 답하기', first: 5, last: 7, prep: 3, response: [15, 15, 30], scale: 3,
    criteria: '발음, 억양과 강세, 문법, 어휘, 문장 연결, 내용의 적절성과 완성도',
    directions: 'Answer three questions. After each question you have 3 seconds to prepare. You have 15 seconds for Questions 5 and 6 and 30 seconds for Question 7.',
    tip: '질문의 표현을 받아 완전한 문장으로 바로 답하고 이유나 예시를 한 문장 덧붙입니다. 7번은 의견과 이유 두 가지로 30초를 채웁니다.',
    rubric: ['무응답이거나 영어가 아니거나 시험과 관계없는 답입니다', '질문에 효과적으로 답하지 못하고 필요한 내용을 전달하지 못합니다', '부분적으로 답했지만 완전하거나 충분히 적절하지 않습니다. 뜻은 대체로 분명합니다', '질문에 완전하고 관련 있으며 상황에 맞게 답하고 알아듣기 쉽습니다'],
  },
  {
    kind: 'info', name: 'Respond to questions using information provided', label: '정보를 보고 답하기', first: 8, last: 10, prep: 3, response: [15, 15, 30], reading: 45, scale: 3,
    criteria: '발음, 억양과 강세, 문법, 어휘, 문장 연결, 내용의 적절성과 완성도',
    directions: 'Answer three questions using the information on the screen. You have 45 seconds to read it first. After each question you have 3 seconds to prepare. You have 15 seconds for Questions 8 and 9. Question 10 is read twice, and you have 30 seconds to answer it.',
    tip: '표에서 필요한 정보만 골라 완전한 문장으로 전달합니다. 잘못 알고 있는 내용을 물으면 먼저 바로잡고 맞는 정보를 알려 줍니다. 10번은 해당 항목을 시간 순서대로 모두 말합니다.',
    rubric: ['무응답이거나 영어가 아니거나 시험과 관계없는 답입니다', '질문에 효과적으로 답하지 못하고 필요한 정보를 전달하지 못합니다', '정보를 찾았지만 빠지거나 정확하지 않고, 관계없는 정보와 섞거나 표의 글을 그대로 읽습니다', '질문에 완전하고 적절하게 답하고 표의 정보를 정확하고 알아듣기 쉽게 전달합니다'],
  },
  {
    kind: 'opinion', name: 'Express an opinion', label: '의견 말하기', first: 11, last: 11, prep: 45, response: [60], scale: 5,
    criteria: '발음, 억양과 강세, 문법, 어휘, 문장 연결, 내용의 적절성과 완성도',
    directions: 'Give your opinion on the topic. Say as much as you can in the time allowed. You have 45 seconds to prepare and then 60 seconds to speak.',
    tip: '의견을 먼저 말하고 이유 두 가지와 구체적인 예시를 든 뒤 의견을 다시 정리합니다. 60초를 끝까지 채웁니다.',
    rubric: ['무응답이거나 영어가 아니거나 시험과 관계없는 답입니다', '질문이나 안내문을 읽는 데 그치거나 알아들을 수 있는 의견이 없거나 단어와 구절만 말합니다', '질문에 맞는 의견은 있지만 뒷받침이 없거나 알아듣기 어렵고 말이 자주 끊깁니다', '이유를 하나 이상 들지만 덧붙인 설명이 거의 없거나 되풀이하고 기본 문장 위주입니다', '의견을 적절히 뒷받침하지만 설명이 충분히 발전하지 않을 수 있고 작은 발음 문제가 있습니다', '의견을 이유, 세부 내용, 예시로 분명하게 뒷받침하고 흐름과 문장 구조와 어휘가 효과적입니다'],
  },
]

export const TOEIC_LEVELS: { level: number; range: string }[] = [
  { level: 8, range: '190~200' }, { level: 7, range: '160~180' }, { level: 6, range: '130~150' }, { level: 5, range: '110~120' },
  { level: 4, range: '80~100' }, { level: 3, range: '60~70' }, { level: 2, range: '40~50' }, { level: 1, range: '0~30' },
]

export const TOEIC_SETS: ToeicSet[] = [
  {
    id: 'a',
    title: '모의고사 1회',
    topics: '공공 도서관, 마케팅 워크숍',
    interview: 'Imagine that a community magazine is preparing an article about public libraries. You have agreed to answer some questions in a telephone interview.',
    call: "Hi, this is Olivia Grant. I signed up for the marketing workshop, but I can't find the schedule. Could you answer a few questions for me?",
    schedule: {
      title: 'Brightway Marketing Workshop',
      notes: ['Saturday, April 18', 'Harbor Hotel, Conference Room B', 'Registration fee: $45 (lunch included)'],
      head: ['Time', 'Session', 'Leader'],
      rows: [
        ['9:00 A.M.', 'Registration and coffee', ''],
        ['9:30 A.M.', 'Lecture: Social Media Trends', 'Dana Brooks'],
        ['10:45 A.M.', 'Workshop: Writing Product Descriptions', 'Kevin Moore'],
        ['12:00 P.M.', 'Lunch (Hotel Restaurant)', ''],
        ['1:00 P.M.', 'Panel: Building a Small Business Brand', 'Kevin Moore, Lisa Wong'],
        ['2:30 P.M.', 'Workshop: Email Marketing Basics', 'Dana Brooks'],
        ['3:45 P.M.', 'Closing Remarks', 'Lisa Wong'],
      ],
    },
    questions: [
      { no: 1, kind: 'read', text: 'Attention, shoppers. Riverside Market will be closing in thirty minutes. Before you leave, please stop by our bakery, deli, and fresh produce sections, where many items are now half price. If you need help finding anything, our staff members in green aprons will be happy to assist you. We open again tomorrow morning at seven. Thank you for shopping with us, and have a pleasant evening.', sample: '' },
      { no: 2, kind: 'read', text: 'Are you looking for a simple way to stay active this winter? The Northgate Community Center now offers evening classes in yoga, swimming, and indoor cycling. Our friendly instructors have years of experience and welcome students of all levels. Register before the end of the month, and your first class is completely free. To learn more, call us today or visit our website.', sample: '' },
      { no: 3, kind: 'picture', text: '', picture: { src: 'speaking/market.svg', alt: '거리 과일 시장에서 앞치마를 두른 상인이 손님에게 종이봉투를 건네는 그림' }, sample: 'This picture was taken at an outdoor fruit market on a city street. In the middle, a vendor wearing a green apron is standing behind a fruit stall and handing a paper bag to a customer. The customer, who has long brown hair and is wearing a blue jacket, is reaching out to take the bag. On the table, there are boxes of apples, oranges, green fruit, and bananas with price signs. On the right, a man in a yellow shirt and a cap is walking by with a white bag, and on the left, a bicycle is parked. It looks like a busy and pleasant day at the market.' },
      { no: 4, kind: 'picture', text: '', picture: { src: 'speaking/office.svg', alt: '회의실에서 한 사람이 화면의 막대그래프를 가리키고 두 사람이 앉아서 듣는 그림' }, sample: 'This picture shows a business meeting in an office. In the center, a woman in a purple top is standing and pointing at a bar chart on a screen. Two people are sitting at a long wooden table and listening to her. The man on the left is using a laptop, and the woman on the right has a document in front of her. There are cups on the table, a clock on the wall, and a large window with a view of tall buildings. It seems like they are discussing their sales results.' },
      { no: 5, kind: 'respond', text: 'How often do you go to a library, and how do you usually get there?', sample: 'I go to a library about twice a month, usually on Saturday mornings. It is close to my home, so I usually walk there.' },
      { no: 6, kind: 'respond', text: 'What do you usually do when you visit a library?', sample: 'I usually borrow two or three novels, and I sometimes read magazines in the lounge because it is quiet and comfortable.' },
      { no: 7, kind: 'respond', text: 'Would you rather study at a library or at a cafe? Why?', sample: 'I would rather study at a library. First, it is much quieter than a cafe, so I can focus for a long time. Second, I can use books and computers for free. For example, when I prepared for an exam last year, I studied at the library every evening and finished my work faster.' },
      { no: 8, kind: 'info', text: 'What date is the workshop, and where is it being held?', sample: 'The workshop is on Saturday, April eighteenth, and it is being held in Conference Room B at the Harbor Hotel.' },
      { no: 9, kind: 'info', text: 'I heard I have to pay for lunch separately. Is that correct?', sample: "Actually, you don't need to pay for lunch separately. It is included in the forty-five dollar registration fee, and it will be served at the hotel restaurant at noon." },
      { no: 10, kind: 'info', text: "I'm especially interested in Dana Brooks. Could you tell me about all the sessions she is leading?", sample: 'Sure. Dana Brooks is leading two sessions. First, at nine thirty in the morning, she will give a lecture on social media trends. Then, at two thirty in the afternoon, she will lead a workshop on email marketing basics.' },
      { no: 11, kind: 'opinion', text: 'Do you agree or disagree with the following statement? Companies should allow employees to choose their own working hours. Give specific reasons and examples to support your opinion.', sample: 'I agree that companies should let employees choose their own working hours. First, people work best at different times of the day. Some people focus well early in the morning, while others are more productive in the afternoon. Second, flexible hours help employees balance work and family life. For example, my friend works at a company with flexible hours, so she can take her son to school in the morning and still finish her work on time. Because she is less stressed, she has become more productive. For these reasons, I believe flexible working hours are good for both employees and companies.' },
    ],
  },
  {
    id: 'b',
    title: '모의고사 2회',
    topics: '주말여행, 출장 일정',
    interview: 'Imagine that a travel magazine is doing research in your country. You have agreed to take part in a telephone interview about weekend trips.',
    call: "Hi, it's Mark. I'm on my way to the airport, and I don't have my itinerary with me. Can you help me with a few details?",
    schedule: {
      title: 'Business Trip Itinerary: Mark Lee, Sales Director',
      notes: ['Tokyo, June 8 to June 10', 'Hotel: Sakura Bay Hotel (2 nights)'],
      head: ['Date', 'Time', 'Plan'],
      rows: [
        ['Mon, June 8', '10:20 A.M.', 'Depart Seoul (Incheon), Blue Sky Air Flight 302'],
        ['Mon, June 8', '12:40 P.M.', 'Arrive in Tokyo (Haneda)'],
        ['Mon, June 8', '3:00 P.M.', 'Product presentation at Nexa Electronics'],
        ['Tue, June 9', '9:30 A.M.', 'Factory tour, Nexa Electronics'],
        ['Tue, June 9', '12:30 P.M.', 'Lunch with marketing team (canceled)'],
        ['Tue, June 9', '4:00 P.M.', 'Contract meeting, Kato Design'],
        ['Wed, June 10', '11:00 A.M.', 'Depart Tokyo (Haneda), Blue Sky Air Flight 305'],
      ],
    },
    questions: [
      { no: 1, kind: 'read', text: 'Good morning, and welcome aboard the Harbor City sightseeing bus. Our tour today will last about two hours. Along the way, we will stop at the old lighthouse, the central fish market, and the art museum on Pine Street. Please keep your ticket with you, because you will need it to get back on the bus. If you have any questions, feel free to ask me at any time.', sample: '' },
      { no: 2, kind: 'read', text: "Thank you all for coming to tonight's awards dinner. Our next speaker is Doctor Helen Park, a researcher, author, and teacher who has studied city gardens for fifteen years. Her new book explains how small green spaces can clean the air, reduce noise, and bring neighbors together. After her talk, she will be signing copies of her book in the lobby. Please join me in welcoming Doctor Park.", sample: '' },
      { no: 3, kind: 'picture', text: '', picture: { src: 'speaking/cafe.svg', alt: '카페 계산대에서 바리스타가 컵을 들고 있고 손님이 카드를 내미는 그림. 창가 탁자에는 두 사람이 앉아 있다' }, sample: 'This picture was taken inside a coffee shop. On the left, a barista in a black apron is standing behind the counter and holding a cup. A customer with long hair in a red sweater is holding out a card, so she is probably paying for her order. There is an espresso machine and a display case with pastries on the counter, and a menu board is hanging on the wall. On the right, two people are sitting at a small round table by the window. One of them is working on a laptop, and the other is holding a cup. The cafe looks calm and comfortable.' },
      { no: 4, kind: 'picture', text: '', picture: { src: 'speaking/park.svg', alt: '공원에서 벤치에 앉아 책을 읽는 사람, 연을 날리는 아이, 달리는 사람, 개와 산책하는 사람이 있는 그림' }, sample: 'This picture shows people enjoying a sunny day in a park. On the left, a woman with long hair is sitting on a bench and reading a book. Next to her, a little boy in a yellow shirt is flying a red kite. In the middle, a man in a red shirt is jogging along a path. On the right, an older man with gray hair is walking a brown dog on a leash. There are many green trees, a lamp post, and a trash can in the background. Everyone looks relaxed and active.' },
      { no: 5, kind: 'respond', text: 'When was the last time you took a weekend trip, and where did you go?', sample: 'The last time I took a weekend trip was about a month ago. I went to Gangneung with my family and spent a lot of time at the beach.' },
      { no: 6, kind: 'respond', text: 'Do you usually plan your trips in advance? Why or why not?', sample: 'Yes, I usually plan my trips at least two weeks in advance, because hotels and train tickets are cheaper when I book early.' },
      { no: 7, kind: 'respond', text: 'What are some advantages of traveling by train instead of by car?', sample: 'There are several advantages of traveling by train. First, I do not have to drive, so I can rest, read, or enjoy the view. Second, trains are usually on time because there are no traffic jams. For example, when I go to Busan during the holidays, the train takes less than three hours, but driving can take more than six hours.' },
      { no: 8, kind: 'info', text: 'What time does my flight leave on Monday, and which airline am I flying with?', sample: 'Your flight leaves Incheon at ten twenty in the morning on Monday. You are flying with Blue Sky Air, flight three oh two.' },
      { no: 9, kind: 'info', text: "I think I'm having lunch with the marketing team on Tuesday. Is that right?", sample: 'Actually, that lunch has been canceled. After the factory tour at nine thirty, you are free until your contract meeting with Kato Design at four o\'clock.' },
      { no: 10, kind: 'info', text: "Could you tell me about everything I'm doing with Nexa Electronics during the trip?", sample: 'Sure. You have two events with Nexa Electronics. On Monday at three in the afternoon, you will give a product presentation. Then on Tuesday at nine thirty in the morning, you will take a tour of their factory.' },
      { no: 11, kind: 'opinion', text: 'Some people think that students should be required to do volunteer work, while others think it should be a personal choice. What is your opinion? Give specific reasons and examples to support your opinion.', sample: 'In my opinion, volunteer work should be a personal choice. First, students are already busy with classes, homework, and part-time jobs, so a required program can feel like another burden. Second, volunteering is more meaningful when people choose it freely. For example, in high school, my school required twenty hours of volunteer work, and many of my classmates just tried to finish the hours quickly. In contrast, when I volunteered at an animal shelter on my own in college, I enjoyed it and kept going for a year. That is why I think schools should encourage volunteering but not require it.' },
    ],
  },
  {
    id: 'c',
    title: '모의고사 3회',
    topics: '운동 습관, 신입 사원 교육',
    interview: 'Imagine that a health magazine is preparing an article about exercise habits. You have agreed to take part in a telephone interview about exercise.',
    call: "Hi, this is Ryan Cho. I'm starting work next Monday, and I'd like to check a few details about the orientation.",
    schedule: {
      title: 'New Employee Orientation, Hanbit Software',
      notes: ['Monday, March 2', 'Main Office, 5th Floor, Training Room A', 'Please bring a photo ID. Company laptops are provided.'],
      head: ['Time', 'Session', 'Presenter'],
      rows: [
        ['9:00 A.M.', 'Welcome and Company Overview', 'Grace Kim, CEO'],
        ['10:00 A.M.', 'Employee Card Photos', 'Security Office'],
        ['10:30 A.M.', 'Benefits and Payroll', 'Daniel Shin'],
        ['12:00 P.M.', 'Lunch with Team Leaders (Cafeteria, 2nd Floor)', ''],
        ['1:30 P.M.', 'Laptop Setup and Security Training', 'IT Team'],
        ['3:00 P.M.', 'Office Tour', 'Daniel Shin'],
        ['4:00 P.M.', 'Questions and Answers', 'Grace Kim, CEO'],
      ],
    },
    questions: [
      { no: 1, kind: 'read', text: 'Good afternoon, passengers. This is an announcement for travelers on the express train to Lakewood. Because of heavy snow, the train will depart from platform six instead of platform two. The new departure time is four fifteen, about twenty minutes later than scheduled. Hot drinks, sandwiches, and snacks are available at the cafe near the main entrance. We are sorry for the delay, and we thank you for your patience.', sample: '' },
      { no: 2, kind: 'read', text: 'Is your kitchen ready for a fresh new look? This weekend only, Maple Home Store is having its biggest sale of the year. Customers can save up to forty percent on tables, chairs, and kitchen cabinets. Our design experts will also give free advice on colors, lighting, and space. Delivery is free for orders over two hundred dollars. Visit our store on Oak Avenue, or shop online at any time.', sample: '' },
      { no: 3, kind: 'picture', text: '', picture: { src: 'speaking/library.svg', alt: '도서관 대출 창구에서 사서가 책을 스캔하고, 배낭을 멘 사람이 창구 앞에서 기다리며, 오른쪽 탁자에서 안경 쓴 사람이 책을 읽는 그림' }, sample: 'This picture was taken in a library. On the left, a librarian with short black hair is standing behind the front desk and scanning a book. There is a computer monitor on the desk, and a large bookshelf full of colorful books stands behind it. In the middle, a woman with long brown hair and a green backpack is standing in front of the desk, so she is probably waiting to check out the book. On the right, a man wearing glasses is sitting at a wooden table and reading a book. There is a green lamp on the table and a large window on the wall. The library looks quiet and peaceful.' },
      { no: 4, kind: 'picture', text: '', picture: { src: 'speaking/station.svg', alt: '기차역 승강장에서 정장 차림의 사람이 여행 가방을 끌고 문이 열린 기차 쪽으로 걷고, 벤치에 앉은 사람이 휴대폰을 보며, 위에는 시계와 출발 안내판이 있는 그림' }, sample: 'This picture shows a train station platform. On the left, a train has stopped at the platform, and its doors are open. In the middle, a man in a dark suit and a red tie is walking toward the train while pulling a black suitcase. On the right, a woman with long dark hair is sitting on a wooden bench and looking at her phone. Above the platform, there is a large clock and a departure board. There is also a yellow safety line along the edge of the platform. It looks like people are getting ready for their trips.' },
      { no: 5, kind: 'respond', text: 'How often do you exercise, and what kind of exercise do you usually do?', sample: 'I exercise about three times a week. I usually go jogging along the river near my home in the evening.' },
      { no: 6, kind: 'respond', text: 'Do you usually exercise alone or with other people? Why?', sample: 'I usually exercise alone, because I can choose my own time and pace, and it helps me clear my mind after work.' },
      { no: 7, kind: 'respond', text: 'If a new fitness center opened near your home, which would be more important to you, a low membership fee or a wide variety of classes? Why?', sample: 'A low membership fee would be more important to me. First, I usually exercise by myself, so I do not need many different classes. Second, if the fee is low, I can keep my membership for a long time without worrying about money. For example, last year I joined an expensive gym with many classes, but I only used the treadmill, so I felt I was wasting money.' },
      { no: 8, kind: 'info', text: 'What time does the orientation start, and where should I go?', sample: "The orientation starts at nine o'clock in the morning on Monday, March second. Please go to Training Room A on the fifth floor of the main office." },
      { no: 9, kind: 'info', text: 'I heard that I need to bring my own laptop. Is that right?', sample: 'Actually, you do not need to bring a laptop, because company laptops are provided. The IT team will help you set it up at one thirty in the afternoon. You only need to bring a photo ID.' },
      { no: 10, kind: 'info', text: 'Could you tell me about all the sessions that Daniel Shin is leading?', sample: 'Sure. Daniel Shin is leading two sessions. First, at ten thirty in the morning, Daniel will explain benefits and payroll. Then, at three in the afternoon, Daniel will give you a tour of the office.' },
      { no: 11, kind: 'opinion', text: 'Do you agree or disagree with the following statement? It is better for a company to hold meetings online than in person. Give specific reasons and examples to support your opinion.', sample: 'I disagree with the statement. I think meetings in person are usually better. First, people communicate more clearly when they can see each other face to face. It is easier to notice whether others understand an idea or not. Second, online meetings often have technical problems, such as poor sound or a weak internet connection. For example, at my last job, our team had a weekly online meeting, and almost every week someone could not hear the others, so we wasted ten minutes fixing it. When we met in person, we finished faster and made better decisions. For these reasons, I prefer meetings in person.' },
    ],
  },
  {
    id: 'd',
    title: '모의고사 4회',
    topics: '장보기, 지역 수리 행사',
    interview: 'A local newspaper is interviewing residents about the way they buy food. You have agreed to answer a few questions by phone.',
    call: 'Hello, I signed up for the repair fair at Brook Hall. Could you check the program for me?',
    schedule: {
      title: 'Brook Hall Community Repair Fair',
      notes: ['Saturday, April 18', 'Admission is free. Bring your own item. Tools are supplied.'],
      head: ['Time', 'Activity', 'Room'],
      rows: [
        ['9:30 A.M.', 'Registration', 'Lobby'],
        ['10:00 A.M.', 'Bicycle Tire Repair', 'Courtyard'],
        ['11:30 A.M.', 'Replacing a Zipper', 'Studio B'],
        ['1:00 P.M.', 'Bookbinding Basics', 'Studio A'],
        ['2:30 P.M.', 'Repairing Torn Pockets', 'Studio B'],
        ['4:00 P.M.', 'Tool Exchange', 'Lobby'],
      ],
    },
    questions: [
      { no: 1, kind: 'read', text: 'Welcome to North Pier Aquarium. Our morning tour of the new ocean exhibit will begin in ten minutes. Please meet your guide by the large map beside the ticket office. You may take pictures during the tour, but please turn off your flash. If you need a locker for your bags, you can find one just beyond the gift shop.', sample: '' },
      { no: 2, kind: 'read', text: 'Do you have a box of old photographs that you would like to organize? Join us at the neighborhood history center on Thursday evening. A local photographer will show you how to scan your pictures and label each file so that it is easy to find. Space is limited to twelve people, so please reserve your seat by Tuesday.', sample: '' },
      { no: 3, kind: 'picture', text: '', picture: { src: 'speaking/bakery.svg', alt: '제빵사가 빵 두 개가 놓인 쟁반을 들고 있습니다. 뒤쪽 선반에는 빵이 있고 작업대 위에는 밀가루 봉지가 있습니다.' }, sample: 'I can see a baker wearing a tall white hat and a dark apron. The baker is holding a tray with two loaves of bread on it. On the right, several more loaves are arranged on wooden shelves. There is a bag of flour on the counter, and a large window is behind the baker.' },
      { no: 4, kind: 'picture', text: '', picture: { src: 'speaking/bicycles.svg', alt: '주황색 상의를 입은 사람이 빨간 자전거와 파란 자전거 사이에 서 있습니다. 뒤에는 나무 두 그루가 보입니다.' }, sample: 'This is an outdoor scene. A person in an orange shirt is standing between two bicycles on a paved path. The red bicycle is on the left and the blue one is on the right. The person is holding both handlebars. Behind the bicycles I can see some grass and two large trees.' },
      { no: 5, kind: 'respond', text: 'Where do you usually buy fresh fruit, and how often do you go there?', sample: 'I buy fruit at a market near my apartment. I usually go there twice a week on my way home.' },
      { no: 6, kind: 'respond', text: 'Do you make a shopping list before buying groceries? Why or why not?', sample: 'Yes, I keep a list on my phone. It helps me remember small things like spices and keeps me from buying extra food.' },
      { no: 7, kind: 'respond', text: 'What could a grocery store do to make shopping easier for customers who live alone?', sample: 'It could sell smaller packages of fresh food. When I lived alone, I often had to throw away half a bag of vegetables. A store could also offer a small basket with just enough ingredients for one meal. That would save time for people who get home late.' },
      { no: 8, kind: 'info', text: 'Where should I register, and what time does registration begin?', sample: 'Registration begins at nine thirty in the morning in the lobby of Brook Hall on Saturday, April eighteenth.' },
      { no: 9, kind: 'info', text: 'A friend told me to buy some tools before the fair. Do I need to do that?', sample: 'No, the organizers will supply the tools. Please bring the item you would like to repair.' },
      { no: 10, kind: 'info', text: 'I want to learn how to fix my clothes. Could you give me the times and locations of both clothing workshops?', sample: 'Both workshops are in Studio B. The first one, on replacing a zipper, starts at eleven thirty in the morning. The second workshop begins at two thirty in the afternoon and covers how to repair torn pockets.' },
      { no: 11, kind: 'opinion', text: 'Should public libraries lend tools and household equipment as well as books? Explain your opinion with reasons and examples.', sample: 'I think libraries should lend tools if they have enough space. Many people only need a tool for a single project. When I moved into my apartment, for example, I bought a drill to put up two shelves. I have not used it since then. Borrowing one would have saved money and storage space. A lending program could also help people try a new hobby. Someone could borrow a sewing machine for a weekend before deciding whether to buy one. I would start with a small collection and ask borrowers which items they found most useful.' },
    ],
  },
  {
    id: 'e',
    title: '모의고사 5회',
    topics: '당일 여행, 강변 축제',
    interview: 'A travel magazine is asking readers about short trips. You have agreed to take part in a telephone interview.',
    call: 'Hello, I have a ticket for the river festival. I left my program at home and would like to check a few details.',
    schedule: {
      title: 'Willow River Festival',
      notes: ['June 14', 'All boat rides are included in the ticket price. Reserve a seat at the information desk.'],
      head: ['Start time', 'Event', 'Meeting point'],
      rows: [
        ['9:00 A.M.', 'Welcome Breakfast', 'Garden'],
        ['10:15 A.M.', 'Wildlife Boat Ride', 'North Pier'],
        ['11:30 A.M.', 'Bridge Walking Tour', 'Clock Tower'],
        ['1:00 P.M.', 'Outdoor Concert', 'Garden'],
        ['3:45 P.M.', 'Historic Boat Ride', 'South Pier'],
        ['5:00 P.M.', 'Closing Ceremony', 'Clock Tower'],
      ],
    },
    questions: [
      { no: 1, kind: 'read', text: 'Thank you for calling the West Hill swimming pool. The indoor pool will close early this Friday so that our staff can prepare for a regional competition. The outdoor pool will remain open until sunset. If you normally attend the evening exercise class, please meet your instructor outside the main entrance at six.', sample: '' },
      { no: 2, kind: 'read', text: 'Passengers traveling to Oak Valley should board the first three cars of this train. The station platform at Oak Valley is shorter than the platforms at our other stops. If you need help moving your luggage, please speak to a member of the crew. We will leave in approximately seven minutes.', sample: '' },
      { no: 3, kind: 'picture', text: '', picture: { src: 'speaking/pier.svg', alt: '나무 부두 왼쪽에 작은 배 두 척이 떠 있습니다. 물 건너 언덕이 보이고 부두 기둥에는 구명환이 걸려 있습니다.' }, sample: 'Two small boats are floating beside a wooden dock. The yellow boat is closer to me than the red one. On the right, a life ring is hanging on a post. Across the water there are several green hills. I cannot see anyone on the dock.' },
      { no: 4, kind: 'picture', text: '', picture: { src: 'speaking/pottery.svg', alt: '창가의 나무 탁자에 키가 큰 꽃병과 손잡이가 달린 컵 두 개가 놓여 있습니다. 탁자 아래에는 상자가 있습니다.' }, sample: 'In the middle of the picture there is a tall vase on a wooden table. Two cups with handles are sitting to the right of the vase. On the left I can see a large window. There is also a cardboard box under the table.' },
      { no: 5, kind: 'respond', text: 'When did you last take a day trip, and where did you go?', sample: 'Last month I went to a small town on the coast. I took a train there with my sister.' },
      { no: 6, kind: 'respond', text: 'Would you rather leave early in the morning or after lunch for a day trip? Why?', sample: 'I prefer leaving early because museums are usually quieter when they open. I also have more time to explore.' },
      { no: 7, kind: 'respond', text: 'What advice would you give someone who wants to explore your area in just one day?', sample: 'I would start at the station and rent a bicycle. There is a path along the river that goes past the biggest park and the old market. You can stop for lunch at the market, then ride back through the park before it gets dark.' },
      { no: 8, kind: 'info', text: 'When does the walking tour begin, and where should I meet the guide?', sample: 'The bridge walking tour starts at eleven thirty in the morning. Please meet the guide at the clock tower.' },
      { no: 9, kind: 'info', text: 'I heard I have to pay extra for a boat ride. Is that correct?', sample: 'No, your ticket covers all boat rides. You just need to reserve a seat at the information desk.' },
      { no: 10, kind: 'info', text: 'Could you describe both boat rides, including when and where each one starts?', sample: 'The wildlife boat ride leaves from the North Pier at ten fifteen in the morning. The historic boat ride leaves from the South Pier at three forty-five in the afternoon. Please note that they leave from different piers.' },
      { no: 11, kind: 'opinion', text: 'Should towns close some downtown streets to cars on weekends? Give specific reasons for your opinion.', sample: 'I support closing a few streets on weekends if people can still reach the area by bus. My neighborhood has a narrow shopping street where people often step into traffic to pass each other. On market days the town closes that street, and parents can walk safely with their children. Local shops also have room to put tables outside. However, some residents need to travel by car. I would keep the side streets open and provide a drop-off point near each end of the market.' },
    ],
  },
  {
    id: 'f',
    title: '모의고사 6회',
    topics: '기술 배우기, 요리 강좌',
    interview: 'A community center is planning a series of evening courses. A staff member is calling you to ask about learning new skills.',
    call: 'Hi, I am interested in the kitchen workshops at Pine Street Center. May I ask about the schedule?',
    schedule: {
      title: 'Pine Street Center Cooking Day',
      notes: ['October 9', 'Bring an apron. Ingredients are provided. Each class lasts one hour.'],
      head: ['Start time', 'Class', 'Teacher'],
      rows: [
        ['9:15 A.M.', 'Fresh Pasta', 'Leo Park'],
        ['10:45 A.M.', 'Vegetable Soup', 'Anna Reed'],
        ['12:15 P.M.', 'Salad Dressings', 'Sam Bell'],
        ['2:00 P.M.', 'Apple Pie', 'Anna Reed'],
        ['3:30 P.M.', 'Bread Rolls', 'Leo Park'],
      ],
    },
    questions: [
      { no: 1, kind: 'read', text: 'The new branch of Maple Street Books opens tomorrow beside the city garden. To celebrate, a local illustrator will teach visitors how to draw animals using simple shapes. Paper and pencils will be available at the front desk. Children under the age of ten must attend with an adult. The lesson starts at noon.', sample: '' },
      { no: 2, kind: 'read', text: 'Before you leave the conference room, please check the tables for any personal belongings. Our next session will take place in the building across the courtyard. Volunteers in green jackets will be waiting by the doors to show you the way. Coffee and fruit will be served when you arrive.', sample: '' },
      { no: 3, kind: 'picture', text: '', picture: { src: 'speaking/luggage.svg', alt: '긴 의자 옆에 손잡이를 뽑은 여행 가방 두 개가 세워져 있습니다. 의자 위에 모자가 있고 벽에 시계가 있습니다.' }, sample: 'This looks like a waiting area. A hat is on a long bench on the left. Two suitcases are standing side by side on the right, and both handles are extended. The larger suitcase is blue. There is a round clock on the wall above the bench.' },
      { no: 4, kind: 'picture', text: '', picture: { src: 'speaking/seedlings.svg', alt: '유리 온실의 선반 위에 작은 화분 세 개가 나란히 놓여 있습니다. 오른쪽 바닥에는 물뿌리개가 보입니다.' }, sample: 'I think this picture was taken in a greenhouse. Three small plants are growing in pots on a shelf. The plant in the middle is the tallest. There is a watering can on the floor to the right. I can see the metal frame of the glass roof.' },
      { no: 5, kind: 'respond', text: 'What skill would you like to learn, and how much time could you spend on it each week?', sample: 'I would like to learn how to bake bread. I could spend about three hours on it every Sunday.' },
      { no: 6, kind: 'respond', text: 'Do you prefer to learn a new skill in a group or on your own? Why?', sample: 'I like learning in a group because other people ask questions I would never think of. I learn from their mistakes too.' },
      { no: 7, kind: 'respond', text: 'What could a teacher do to help beginners feel comfortable in their first class?', sample: 'I think the teacher should give everyone a simple task they can finish quickly. For example, in my first sewing class we made a small bag from two pieces of cloth. Having something useful to take home made me feel confident enough to try a harder project.' },
      { no: 8, kind: 'info', text: 'Who teaches the fresh pasta class, and when does it finish?', sample: 'Leo Park teaches fresh pasta. It starts at nine fifteen and lasts one hour, so it ends at ten fifteen in the morning.' },
      { no: 9, kind: 'info', text: 'I was told to buy ingredients before I arrive. What should I bring?', sample: 'The center provides the ingredients, so you only need to bring an apron.' },
      { no: 10, kind: 'info', text: 'I enjoyed a class with Anna Reed last year. Could you tell me about both of her classes this time?', sample: 'Anna Reed teaches vegetable soup at ten forty-five in the morning and apple pie at two in the afternoon. Each lesson lasts an hour, so you have time for lunch between the two classes.' },
      { no: 11, kind: 'opinion', text: 'Is it better for a community center to offer several short workshops or one long course on a single topic? Support your choice with examples.', sample: 'I would choose several short workshops. Many people in my neighborhood work different hours each week, so they cannot promise to attend a class every Tuesday for two months. A short workshop lets them pick a day that fits their schedule. It also gives beginners a chance to try something before spending money on equipment. For instance, I once took a short photography class and discovered that I preferred drawing. A longer course can help people improve, but I think a community center should first make it easy to get started.' },
    ],
  },
]

export type ToeicStep =
  | { type: 'narrate'; q: number; say: string; times: number; directions?: boolean; caption?: boolean }
  | { type: 'timer'; q: number; phase: 'prep' | 'reading' | 'response'; seconds: number }
  | { type: 'beep'; q: number }

export function partOf(no: number): ToeicPart {
  return TOEIC_PARTS.find(p => no >= p.first && no <= p.last)
}

export function toeicSteps(set: ToeicSet): ToeicStep[] {
  const steps: ToeicStep[] = []
  const q = (no: number) => set.questions.find(x => x.no === no)
  const answer = (no: number, prep: number, seconds: number) => {
    steps.push({ type: 'timer', q: no, phase: 'prep', seconds: prep })
    steps.push({ type: 'beep', q: no })
    steps.push({ type: 'timer', q: no, phase: 'response', seconds })
  }
  for (const part of TOEIC_PARTS) {
    steps.push({ type: 'narrate', q: part.first, say: part.directions, times: 1, directions: true })
    if (part.reading) {
      steps.push({ type: 'timer', q: part.first, phase: 'reading', seconds: part.reading })
      steps.push({ type: 'narrate', q: part.first, say: set.call, times: 1, caption: true })
    }
    for (let no = part.first; no <= part.last; no++) {
      const i = no - part.first, seconds = part.response[Math.min(i, part.response.length - 1)]
      if (part.kind === 'respond') {
        steps.push({ type: 'narrate', q: no, say: (no === part.first ? set.interview + ' ' : '') + q(no).text, times: 1 })
      } else if (part.kind === 'info') {
        steps.push({ type: 'narrate', q: no, say: q(no).text, times: no === part.last ? 2 : 1, caption: true })
      } else if (part.kind === 'opinion') {
        steps.push({ type: 'narrate', q: no, say: q(no).text, times: 1 })
      }
      answer(no, part.prep, seconds)
    }
  }
  return steps
}

/**
 * 문항 하나만 다시 풀 때의 진행 단계. 파트 안내는 빼고 그 문항의 듣기, 준비 시간, 답변 시간은 실제와 같게 둡니다.
 * 정보 보고 답하기(8 ~ 10번)는 9, 10번만 다시 풀어도 읽기 시간과 안내 음성을 앞에 둡니다.
 * 질문에 답하기(5 ~ 7번)는 6, 7번만 다시 풀어도 상황 설명을 질문 앞에 붙입니다.
 */
export function retrySteps(set: ToeicSet, no: number): ToeicStep[] {
  const part = partOf(no)
  if (!part) return []
  const steps = toeicSteps(set).filter(s => !(s.type === 'narrate' && s.directions))
  const shared = part.reading ? steps.filter(s => s.q === part.first && ((s.type === 'timer' && s.phase === 'reading') || (s.type === 'narrate' && s.say === set.call))) : []
  const own = steps.filter(s => s.q === no && !shared.includes(s))
    .map(s => (s.type === 'narrate' && part.kind === 'respond' && no !== part.first ? { ...s, say: set.interview + ' ' + s.say } : s))
  return [...shared.map(s => ({ ...s, q: no })), ...own]
}

export function maxRaw(): number {
  return TOEIC_PARTS.reduce((sum, p) => sum + (p.last - p.first + 1) * p.scale, 0)
}
