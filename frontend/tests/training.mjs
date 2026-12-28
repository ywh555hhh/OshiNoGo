import assert from 'node:assert/strict'
import { createServer } from 'vite'

function verifyCoverage(pool, drawn) {
  const counts = new Map(pool.map((item) => [item.kana, 0]))
  for (let i = 0; i < drawn.length; i++) {
    const kana = drawn[i].kana
    assert.ok(counts.has(kana), 'outside selected pool')
    assert.notEqual(kana, drawn[i - 1]?.kana, 'immediate repeat')
    counts.set(kana, counts.get(kana) + 1)
  }
  for (let start = 0; start < drawn.length; start += pool.length) {
    const round = drawn.slice(start, start + pool.length)
    assert.equal(new Set(round.map((entry) => entry.kana)).size, round.length, 'duplicate within round')
  }
  assert.equal(Math.min(...counts.values()), Math.floor(drawn.length / pool.length))
  assert.equal(Math.max(...counts.values()), Math.ceil(drawn.length / pool.length))
}

function verifyReport(report) {
  assert.equal(report.poolSize, 5, 'wrong pool size')
  assert.equal(report.seen, 3, 'wrong unique count')
  assert.deepEqual(report.unseen, ['え', 'お'], 'wrong unseen list')
  assert.equal(report.wrongCount, 1, 'counted skip as a mistake')
  assert.equal(report.skippedCount, 1)
  assert.deepEqual(report.skipped, ['う'])
  assert.deepEqual(report.errors.map((entry) => entry.latest.kana), ['い'], 'singleton mistake missing')
  assert.deepEqual(report.slower.map((entry) => entry.kana), ['あ'])
  assert.equal(report.summary.averageMs, 600)
  assert.equal(report.summary.accuracy, 50)
}

const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: 'custom',
  optimizeDeps: { noDiscovery: true },
})
try {
  const { KANA } = await server.ssrLoadModule('/src/data/kana.ts')
  const { getActiveKanaPool, checkInput } = await server.ssrLoadModule('/src/domain/kana.ts')
  const { shuffleRound, advanceRound, deferQuestion } = await server.ssrLoadModule('/src/domain/queue.ts')
  const { reviewInsights, compareMistake, sessionMistakes } = await server.ssrLoadModule('/src/domain/review.ts')
  assert.equal(KANA.length, 208)
  assert.equal(new Set(KANA.map((item) => item.kana)).size, 208)
  const sets = ['seion', 'dakuon', 'handakuon', 'youon']
  let cases = 0
  for (let mask = 1; mask <= 15; mask++) {
    const selected = sets.filter((_, i) => mask & (1 << i))
    for (const script of ['hiragana', 'katakana', 'mixed']) {
      const pool = getActiveKanaPool(KANA, selected, script)
      const n = [46, 20, 5, 33].reduce((sum, size, i) => sum + (mask & (1 << i) ? size : 0), 0)
      assert.equal(pool.length, script === 'mixed' ? n * 2 : n)
      for (const change of [false, true]) {
        let round = shuffleRound(pool)
        const drawn = []
        for (let i = 0; i < 500; i++) {
          if (change && i % 3 === 1) {
            const next = deferQuestion(round, drawn.at(-1)?.kana)
            assert.equal(next.at(-1), round[0])
            round = next
          }
          drawn.push(round[0])
          round = advanceRound(round, pool)
        }
        for (const size of [10, 30, 46, 50, 92, 100, 104, 208, 500]) {
          verifyCoverage(pool, drawn.slice(0, size))
          cases++
        }
      }
    }
  }
  console.log('Coverage cases passed:', cases)
  const boundary = KANA.slice(0, 3)
  assert.deepEqual(deferQuestion(boundary, boundary[1].kana), [boundary[2], boundary[1], boundary[0]])

  for (const item of KANA) {
    assert.equal(checkInput('recognition', ' ' + item.romaji.toUpperCase() + ' ').status, 'valid')
    assert.equal(checkInput('dictation', item.kana).status, 'valid')
  }
  for (const value of ['v', '1234', 'xxxx', 'ka1', 'shii', 'a a', 'ゔ', 'vvv']) {
    assert.equal(checkInput('recognition', value).status, 'invalid')
  }
  assert.equal(checkInput('recognition', 'w').status, 'incomplete')
  assert.equal(checkInput('recognition', 'sh').status, 'incomplete')
  assert.equal(checkInput('recognition', ' ＫＹＡ ').input, 'kya')
  assert.equal(checkInput('recognition', ' ').status, 'empty')
  assert.equal(checkInput('dictation', 'きょ').status, 'valid')
  assert.equal(checkInput('dictation', 'ｷｮ').input, 'キョ')
  assert.equal(checkInput('dictation', 'きよ').status, 'invalid')
  assert.equal(checkInput('dictation', 'x').status, 'invalid')
  console.log('Input vocabulary passed')

  const logs = [
    { kana: 'あ', romaji: 'a', input: 'a', ok: true, reactionMs: 1000 },
    { kana: 'い', romaji: 'i', input: 'ki', ok: false, reactionMs: 200 },
    { kana: 'う', romaji: 'u', input: '(skip)', ok: false, reactionMs: null },
    { kana: 'あ', romaji: 'a', input: 'a', ok: true, reactionMs: 0 },
  ]
  const review = { total: 4, poolKana: ['あ', 'い', 'う', 'え', 'お'], logs }
  const report = reviewInsights(review)
  verifyReport(report)
  assert.equal(reviewInsights({ ...review, poolKana: undefined }).unseen, null)
  assert.equal(reviewInsights({ ...review, logs: [] }).unseen, null)
  assert.equal(reviewInsights({ ...review, poolKana: ['あ', 'い'] }).unseen, null)
  const skipped = reviewInsights({ ...review, total: 1, logs: [logs[2]] })
  assert.equal(skipped.summary.bestMs, null)
  assert.equal(skipped.slower.length, 0)
  const repeated = reviewInsights({ ...review, total: 5, logs: [{ ...logs[1], input: 'ka' }, ...logs] })
  assert.equal(repeated.errors[0].count, 2)
  assert.equal(repeated.errors[0].latest.input, 'ka')
  console.log('Reports, skips, and legacy data passed')

  // Most recent first, with original question numbers even after correct or skipped questions.
  const laterError = { ...logs[1], input: 'ji' }
  const history = sessionMistakes([logs[0], laterError, ...logs])
  assert.deepEqual(history.map(({ question, log }) => [question, log.input]), [[5, 'ji'], [3, 'ki']])
  assert.equal(sessionMistakes([logs[0], logs[2]]).length, 0)
  assert.deepEqual(compareMistake(laterError, 'recognition'), {
    prompt: 'い', answer: 'i', match: 'じ / ぢ', sameReading: false,
  })
  assert.equal(compareMistake({ ...laterError, kana: 'イ', input: 'zu' }, 'recognition').match, 'ズ / ヅ')
  assert.equal(compareMistake({ ...laterError, input: 'しゃ' }, 'dictation').match, 'sha')
  assert.equal(compareMistake({ ...laterError, input: 'イ' }, 'dictation').sameReading, true)
  const last = { kana: 'え', romaji: 'e', ok: false, input: 'i', reactionMs: 500 }
  const final = reviewInsights({ ...review, total: 6, logs: [last, laterError, ...logs] })
  assert.equal(final.errors[0].latest.kana, 'え')
  assert.equal(final.errors[1].count, 2)
  console.log('Live mistake history, alternate readings and final question passed')

  if (process.argv.includes('--selftest')) {
    const subset = KANA.slice(0, 3)
    assert.throws(() => verifyCoverage(subset, [subset[0], subset[1], subset[0]]), /duplicate within round/)
    assert.throws(() => verifyCoverage(subset, [...subset, subset[2]]), /immediate repeat/)
    assert.throws(() => verifyCoverage(subset, [KANA[10]]), /outside selected pool/)
    assert.throws(() => verifyReport({ ...report, errors: [] }), /singleton mistake missing/)
    assert.throws(() => verifyReport({ ...report, wrongCount: 2 }), /counted skip as a mistake/)
    assert.throws(() => verifyReport({ ...report, unseen: [] }), /wrong unseen list/)
    console.log('Self-test rejected all 6 injected failures')
  }
} finally {
  await server.close()
}
