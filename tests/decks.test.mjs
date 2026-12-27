import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const { DECKS, answersOf, cardsOf, categoryClass, deckInfo, deckOf, decksIn, isDeckId, tagDeck, withoutDeck } = await import('../src/decks.ts')
const read = path => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'))
const aice = read('../cards.json')
const history = read('../src/decks/history.json')
const all = [...tagDeck(aice, 'aice'), ...tagDeck(history, 'history')]
const at = '2026-12-23T00:00:00.000Z'

test('한국사 카드는 280장이고 번호가 1162부터 이어지며 AICE 카드와 겹치지 않습니다', () => {
  assert.equal(history.length, 280)
  assert.deepEqual(history.map(c => c.id), Array.from({ length: 280 }, (_, i) => 1162 + i))
  const aiceIds = new Set(aice.map(c => c.id))
  assert.ok(history.every(c => !aiceIds.has(c.id)))
  assert.ok(Math.max(...aice.map(c => c.id)) < 1001)
})

test('두 묶음은 각 시대와 분야의 카드 수를 유지합니다', () => {
  for (const deck of DECKS) {
    const cards = cardsOf(all, deck.id)
    const names = deck.categories.map(c => c.name)
    assert.ok(cards.every(c => names.includes(c.category)), deck.id)
    assert.deepEqual(names.map(name => cards.filter(c => c.category === name).length),
      deck.code ? [10, 10, 10, 10] : [10, 42, 39, 60, 94, 35])
  }
})

test('한국사 카드 문장은 물음과 해요체 답이고 가운데점과 빈 칸이 없습니다', () => {
  const fronts = new Set()
  for (const c of history) {
    for (const key of ['category', 'front', 'back']) {
      assert.equal(typeof c[key], 'string')
      assert.equal(c[key], c[key].trim())
      assert.ok(c[key].length > 0)
      assert.ok(!c[key].includes('\u00b7'), `${c.id} ${key}`)
    }
    assert.ok(c.front.endsWith('?'), `${c.id} 앞면`)
    assert.ok(c.back.endsWith('요.'), `${c.id} 뒷면`)
    assert.ok(!fronts.has(c.front), `${c.id} 앞면 중복`)
    fronts.add(c.front)
  }
})

test('docs/history.md 는 카드 파일과 같은 내용입니다', () => {
  const doc = readFileSync(new URL('../docs/history.md', import.meta.url), 'utf8')
  assert.equal((doc.match(/<details>/g) ?? []).length, history.length)
  for (const c of history) {
    assert.ok(doc.includes(`<summary>${c.id}. ${c.front}</summary>\n\n${c.back}\n`), `${c.id}`)
  }
})

test('묶음 표시가 없는 카드는 AICE 카드로 봅니다', () => {
  assert.equal(deckOf({}), 'aice')
  assert.equal(deckOf({ deck: 'history' }), 'history')
  assert.deepEqual(decksIn(aice).map(d => d.id), ['aice'])
  assert.deepEqual(decksIn(all).map(d => d.id), ['aice', 'history'])
  assert.equal(deckInfo('history').code, false)
  assert.equal(deckInfo('aice').code, true)
  assert.ok(isDeckId('history'))
  assert.ok(!isDeckId('toeic'))
  assert.ok(!isDeckId(null))
})

test('응답은 고른 묶음 것만 골라 보고, 초기화는 그 묶음 응답만 지웁니다', () => {
  const answers = [
    { cardId: 1161, known: false, at },
    { cardId: 1001, known: true, at },
    { cardId: 1, known: true, at },
    { cardId: 1162, known: false, at },
    { cardId: 999999, known: true, at },
    { cardId: 1162, known: true, at },
  ]
  assert.deepEqual(answersOf(answers, cardsOf(all, 'history')).map(a => a.cardId), [1162, 1162])
  assert.deepEqual(answersOf(answers, cardsOf(all, 'aice')).map(a => a.cardId), [1])
  assert.deepEqual(withoutDeck(answers, all, 'history').map(a => a.cardId), [1161, 1001, 1, 999999])
  assert.deepEqual(withoutDeck(answers, all, 'aice').map(a => a.cardId), [1161, 1001, 1162, 999999, 1162])
})

test('카테고리마다 색 클래스가 있고 묶음 안에서는 서로 다릅니다', () => {
  assert.equal(categoryClass('라이브러리 기초'), 'cat-lib')
  assert.equal(categoryClass('현대'), 'cat-history-6')
  assert.equal(categoryClass('없는 카테고리'), 'cat-lib')
  for (const deck of DECKS) assert.equal(new Set(deck.categories.map(c => c.cls)).size, deck.categories.length)
})

test('심화 카드에 출처가 있고 개항 이후 모든 답에 연도가 있습니다', () => {
  const doc = readFileSync(new URL('../docs/history.md', import.meta.url), 'utf8')
  assert.ok(history.some(c => c.front.includes('승려')))
  for (const c of history) {
    assert.match(c.back, /^정답은 .+?요\. /)
    assert.doesNotMatch(c.front + c.back, /구석기|신석기|서희/)
    if (['개항기와 일제강점기', '현대'].includes(c.category)) assert.match(c.back, /[12]\d{3}년/)
    const section = doc.split('<summary>' + c.id + '. ')[1].split('</details>')[0]
    assert.ok(Object.keys(c.sources).length)
    for (const [code, name] of Object.entries(c.sources)) {
      assert.match(code, /^E[0-9]{7}$/)
      assert.ok(name && section.includes('[' + name + '](https://encykorea.aks.ac.kr/Article/' + code + ')'))
    }
  }
})

test('한국사 보기는 중복 없이 다섯 개이고 반복 주제에는 세 회차 이상의 근거가 있습니다', async () => {
  const { historyOptions, roundCount } = await import('../src/history.ts')
  const links = read('../src/decks/exams.json')
  for (const card of history) {
    const choices = historyOptions(card)
    assert.equal(new Set(choices).size, 5)
    assert.ok(choices.includes(card.answer) && card.back.startsWith('정답은 ' + card.answer))
    assert.ok(card.topic)
    if (card.refs) {
      assert.ok(card.term && roundCount(card) >= 3)
      for (const ref of card.refs) assert.ok(links[ref.split('-')[0]] && /^7\d-(0[1-9]|[1-4]\d|50)$/.test(ref))
    }
  }
})

test('모든 문제는 정답을 드러내지 않는 본문 단서가 있고 반복 주제와 출처를 보존합니다', () => {
  assert.equal(history.filter(c => c.refs).length, 108)
  for (const card of history) {
    assert.ok(card.clue.length > 1 && card.front.includes(card.clue), String(card.id))
    assert.ok(!card.front.includes(card.answer), String(card.id))
    assert.ok(!card.others.includes(card.answer))
  }
})

test('주제별 연표는 날짜순이고 필터에 없는 카드와 여러 사건에 걸친 중복은 빼고 풉니다', async () => {
  const { orderedCards } = await import('../src/history.ts')
  const groups = read('../src/decks/timeline.json')
  assert.equal(groups.length, 16)
  const allIds = new Set(history.map(c => c.id))
  for (const {events} of groups) {
    let last = 0
    for (const {date, label, ids} of events) {
      assert.match(date, /^\d{3,4}(?:\.(?:0[1-9]|1[0-2])(?:\.(?:0[1-9]|[12]\d|3[01]))?)?$/)
      const [year,month=0,day=0] = date.split('.').map(Number)
      const value = year*10000+month*100+day
      assert.ok(value >= last && label && ids.length && ids.every(id=>allIds.has(id)), label)
      last = value
    }
    const filter = history.filter(c=>c.id%2===1).reverse()
    const selected = orderedCards(filter,events)
    assert.deepEqual(selected.map(c=>c.id), [...new Set(events.flatMap(e=>e.ids))].filter(id=>id%2===1))
  }
  const change = groups.find(g=>g.title==='헌법과 민주화')
  assert.deepEqual(orderedCards(history.filter(c=>[1392,1393].includes(c.id)),change.events).map(c=>c.id),[1393,1392])
})
