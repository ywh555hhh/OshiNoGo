import { useEffect, useMemo, useRef, useState } from 'react'

import { KANA } from '@/data/kana'
import { getActiveKanaPool, toggleKanaSetSelection, type KanaMode } from '@/domain/kana'
import { advanceRound, deferQuestion, shuffleRound } from '@/domain/queue'
import { sessionMistakes } from '@/domain/review'
import { buildRecognitionSummary, buildSessionBreakdown, createAggregateStats, hasMetMasteryTarget } from '@/domain/stats'
import { appendSessionReview, mergeLifetimeStats, type DictationPreferences } from '@/hooks/useAppPreferences'
import { clamp, now } from '@/lib/utils'
import type { FeedbackState, KanaItem, KanaSet, RecognitionLogEntry, ScriptMode, StoredSessionReview } from '@/types/training'

const LOG_PAGE_SIZE = 50

export interface SessionOptions<T extends DictationPreferences> {
  preferences: T
  onPreferencesChange: (next: T | ((current: T) => T)) => void
}

export function useKanaSession<T extends DictationPreferences>(
  { preferences, onPreferencesChange }: SessionOptions<T>,
  mode: KanaMode,
  playFeedback?: (ok: boolean, kana: string, skipped: boolean) => void,
) {
  const { activeSets, scriptMode, sessionReviews, lifetimeStats: lifetime } = preferences
  const pool = useMemo(() => getActiveKanaPool(KANA, activeSets, scriptMode), [activeSets, scriptMode])
  const [round, setRound] = useState(() => shuffleRound(pool))
  const current = round[0]
  const initialFeedback: FeedbackState = {
    tone: 'info',
    message: mode === 'recognition' ? '开始新一组，进入瞬时反应状态。' : '先播放假名，再立刻写出对应假名。',
  }
  const [feedback, setFeedback] = useState(initialFeedback)
  const [logs, setLogs] = useState<RecognitionLogEntry[]>([])
  const [logPage, setLogPage] = useState(1)
  const [reportOpen, setReportOpen] = useState(false)
  const [reactionMs, setReactionMs] = useState(0)
  const [activeSize, setActiveSize] = useState<number | null>(null)
  const sessionSize = activeSize ?? preferences.sessionSize
  const finished = logs.length >= sessionSize
  const startTime = useRef(0)
  const timer = useRef<number | null>(null)

  useEffect(() => {
    startTime.current = now()
  }, [round])

  useEffect(() => () => {
    if (timer.current !== null) window.clearTimeout(timer.current)
  }, [])

  const stats = useMemo(() => {
    const times = logs.flatMap((log) => log.reactionMs === null ? [] : [log.reactionMs])
    return createAggregateStats(logs.length, logs.filter((log) => log.ok).length, times)
  }, [logs])
  const seen = useMemo(() => new Set(logs.map((log) => log.kana)).size, [logs])
  const mistakes = useMemo(() => sessionMistakes(logs), [logs])
  const lifetimeStats = createAggregateStats(lifetime.total, lifetime.correct, lifetime.times)
  const totalPages = Math.max(1, Math.ceil(logs.length / LOG_PAGE_SIZE))
  const pagedLogs = logs.slice((logPage - 1) * LOG_PAGE_SIZE, logPage * LOG_PAGE_SIZE)

  function replaceSession(nextPool: KanaItem[]) {
    if (timer.current !== null) window.clearTimeout(timer.current)
    timer.current = null
    setActiveSize(null)
    setLogs([])
    setLogPage(1)
    setReactionMs(0)
    setReportOpen(false)
    setFeedback(initialFeedback)
    setRound(shuffleRound(nextPool, current))
  }

  function toggleKanaSet(target: KanaSet) {
    const nextSets = toggleKanaSetSelection(activeSets, target)
    if (nextSets === activeSets) return
    onPreferencesChange((prev) => ({ ...prev, activeSets: nextSets }))
    replaceSession(getActiveKanaPool(KANA, nextSets, scriptMode))
  }

  function setScriptMode(nextMode: ScriptMode) {
    if (nextMode === scriptMode) return
    onPreferencesChange((prev) => ({ ...prev, scriptMode: nextMode }))
    replaceSession(getActiveKanaPool(KANA, activeSets, nextMode))
  }

  function setSessionSize(value: number) {
    if (!Number.isFinite(value)) return
    const size = clamp(Math.round(value), 10, 500)
    onPreferencesChange((prev) => ({ ...prev, sessionSize: size }))
  }

  function changeQuestion() {
    if (finished || timer.current !== null) return
    if (round.length === 1) {
      setFeedback({ tone: 'info', message: '本轮只剩这一个假名，请作答或跳过。' })
      return
    }
    setRound(deferQuestion(round, logs[0]?.kana))
    setReactionMs(0)
    setFeedback({ tone: 'idle', message: '' })
  }

  function record(input: string | null) {
    if (!current || finished || timer.current !== null) return
    const skipped = input === null
    const correctAnswer = mode === 'recognition' ? current.romaji : current.kana
    const ok = input === correctAnswer
    const elapsed = skipped ? null : now() - startTime.current
    const log = {
      kana: current.kana, romaji: current.romaji, input: input ?? '(skip)',
      ok, reactionMs: elapsed, timestamp: Date.now(),
    }
    const nextLogs = [log, ...logs]
    setActiveSize(sessionSize)
    setLogs(nextLogs)
    setReactionMs(elapsed ?? 0)
    const solution = mode === 'recognition' ? `${current.kana} → ${current.romaji}` : current.kana
    setFeedback({
      tone: ok ? 'success' : 'error',
      message: skipped ? `已跳过：${solution}` : ok ? `正确：${solution}` : `错误：你写的是 “${input}”，正确是 “${correctAnswer}”`,
    })
    playFeedback?.(ok, current.kana, skipped)

    if (nextLogs.length === sessionSize) {
      const breakdown = buildSessionBreakdown(nextLogs)
      const summary = buildRecognitionSummary(nextLogs, breakdown)
      const completed = { ...summary, sessionSize, completedAt: log.timestamp }
      const review: StoredSessionReview = {
        ...completed,
        id: `${mode}-${log.timestamp}`,
        poolKana: pool.map((item) => item.kana),
        logs: nextLogs,
        breakdown,
      }
      const times = nextLogs.flatMap((entry) => entry.reactionMs === null ? [] : [entry.reactionMs]).reverse()
      onPreferencesChange((prev) => ({
        ...prev,
        lifetimeStats: mergeLifetimeStats(prev.lifetimeStats, { ...summary, times }),
        lastSessionSummary: completed,
        sessionReviews: appendSessionReview(prev.sessionReviews, review),
      }))
      setReportOpen(true)
      return
    }

    const advance = () => {
      timer.current = null
      setRound(advanceRound(round, pool))
      setReactionMs(0)
      if (mode === 'recognition' || (!ok && !skipped)) setFeedback({ tone: 'idle', message: '' })
    }
    if (skipped && mode === 'dictation') advance()
    else timer.current = window.setTimeout(advance, skipped ? 120 : 360)
  }

  return {
    activeSets, current, feedback, finished, lifetimeStats, logPage, mistakes, pagedLogs, pool, reactionMs,
    reportOpen, scriptMode, seen, sessionReviews, sessionSize, stats, totalPages,
    lastSessionSummary: preferences.lastSessionSummary,
    progress: (logs.length / sessionSize) * 100,
    masteryReached: hasMetMasteryTarget(stats),
    sessionIndex: Math.min(logs.length + 1, sessionSize),
    changeQuestion, setLogPage, setReportOpen, setScriptMode, setSessionSize, toggleKanaSet,
    startNewSession: () => replaceSession(pool),
    submitAnswer: (input: string) => record(input),
    skipQuestion: () => record(null),
  }
}
