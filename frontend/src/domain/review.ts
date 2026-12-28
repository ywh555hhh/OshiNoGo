import { KANA } from '@/data/kana'
import type { KanaMode } from '@/domain/kana'
import { buildRecognitionSummary, buildSessionBreakdown, isSkipped } from '@/domain/stats'
import type { RecognitionLogEntry, StoredSessionReview } from '@/types/training'

// Logs run newest first. Keep repeated misses separate for the in-session history.
export function sessionMistakes(logs: RecognitionLogEntry[]) {
  return logs.flatMap((log, index) =>
    log.ok || isSkipped(log) ? [] : [{ log, question: logs.length - index }],
  )
}

export function compareMistake(log: RecognitionLogEntry, mode: KanaMode) {
  if (mode === 'dictation') {
    const reading = KANA.find((item) => item.kana === log.input)?.romaji
    return { prompt: log.romaji, answer: log.kana, match: reading, sameReading: reading === log.romaji }
  }
  const script = KANA.find((item) => item.kana === log.kana)?.script
  const matches = KANA.filter((item) => item.script === script && item.romaji === log.input)
  return { prompt: log.kana, answer: log.romaji, match: matches.map((item) => item.kana).join(' / '), sameReading: false }
}

// Old summaries may have no logs or no record of the pool. Never use today's filters to fill that gap.
export function reviewInsights(review: StoredSessionReview) {
  const logs = review.logs ?? []
  const complete = logs.length > 0 && logs.length === review.total
  const items = complete ? buildSessionBreakdown(logs) : (review.breakdown ?? [])
  const summary = complete ? buildRecognitionSummary(logs, items) : review
  const seen = new Set(items.map((item) => item.kana))
  const pool = new Set(review.poolKana)
  const knownPool = complete && pool.size > 0 && items.every((item) => pool.has(item.kana))
  const unseen = knownPool ? [...pool].filter((kana) => !seen.has(kana)) : null
  const skipped = logs.filter(isSkipped)
  const mistakes = sessionMistakes(logs)
  const byKana = new Map<string, RecognitionLogEntry[]>()
  for (const { log } of mistakes) {
    const group = byKana.get(log.kana) ?? []
    group.push(log)
    byKana.set(log.kana, group)
  }
  // The final answer can open the report immediately. Keep that mistake on the first screen.
  const errors = Array.from(byKana.values(), (group) => ({ latest: group[0], count: group.length }))
  const slower = items
    .filter((item) => item.bestMs !== null && Math.round(item.averageMs) > Math.round(summary.averageMs))
    .sort((a, b) => b.averageMs - a.averageMs)
  return {
    summary,
    complete,
    items,
    errors,
    slower,
    skipped: [...new Set(skipped.map((log) => log.kana))],
    skippedCount: skipped.length,
    wrongCount: mistakes.length,
    seen: seen.size,
    poolSize: knownPool ? pool.size : null,
    unseen,
  }
}

export type ReviewInsights = ReturnType<typeof reviewInsights>
