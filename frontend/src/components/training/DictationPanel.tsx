import { AlertTriangle, ChevronLeft, ChevronRight, Info, Keyboard, SkipForward, Volume2 } from 'lucide-react'
import { useState } from 'react'

import { TRAINING_HINT_COPY } from '@/content/siteCopy'
import { AnswerField } from '@/components/training/AnswerField'
import { KanaFilterBar } from '@/components/training/KanaFilterBar'
import { LogTable } from '@/components/training/LogTable'
import { RecentMistakes } from '@/components/training/RecentMistakes'
import { ScriptModeSwitch } from '@/components/training/ScriptModeSwitch'
import { SessionSizeField } from '@/components/training/SessionSizeField'
import { SessionSummaryDialog } from '@/components/training/SessionSummaryDialog'
import { StatsBar } from '@/components/training/StatsBar'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import type { DictationPreferences } from '@/hooks/useAppPreferences'
import { useDictationSession } from '@/hooks/useDictationSession'
import { useSpeechCapability } from '@/hooks/useSpeechCapability'
import { speakJapanese } from '@/lib/speech'
import { formatMs } from '@/lib/utils'

interface DictationPanelProps {
  preferences: DictationPreferences
  onPreferencesChange: (next: DictationPreferences | ((current: DictationPreferences) => DictationPreferences)) => void
}

export function DictationPanel({ preferences, onPreferencesChange }: DictationPanelProps) {
  const {
    activeSets, current, feedback, finished, lastSessionSummary, lifetimeStats,
    logPage, mistakes, pagedLogs, pool, progress, reactionMs, reportOpen, scriptMode, seen,
    sessionReviews, sessionSize, stats, totalPages, masteryReached,
    setLogPage, setReportOpen, setScriptMode, setSessionSize,
    startNewSession, submitAnswer, skipQuestion, toggleKanaSet,
    changeQuestion,
  } = useDictationSession({ preferences, onPreferencesChange })
  const { capability, isUnsupported } = useSpeechCapability()
  const [playbackFeedback, setPlaybackFeedback] = useState('')

  function playCurrentKana(): void {
    const kana = current?.kana
    if (!kana) {
      setPlaybackFeedback('当前没有可播放的题目，请先开始新一组。')
      return
    }

    const playback = speakJapanese(kana)
    setPlaybackFeedback(playback.message)
  }

  function startSession(): void {
    setPlaybackFeedback('')
    startNewSession()
  }

  function goToNextQuestion(): void {
    setPlaybackFeedback('')
    changeQuestion()
  }

  function goToPreviousLogPage(): void {
    setLogPage(Math.max(1, logPage - 1))
  }

  function goToNextLogPage(): void {
    setLogPage(Math.min(totalPages, logPage + 1))
  }

  const isDakuonActive = activeSets.includes('dakuon')
  return (
    <div className="space-y-6">
      <section className="space-y-4">
        <div className="space-y-1">
          <h2 className="text-2xl font-semibold tracking-tight text-foreground">② 乱序听写训练（音 → 形）</h2>
          <p className="text-sm leading-6 text-muted-foreground">
            播放单个假名，立刻写出对应假名，训练音到形的瞬时映射。
          </p>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <KanaFilterBar activeSets={activeSets} onToggle={toggleKanaSet} />
          <ScriptModeSwitch value={scriptMode} onChange={setScriptMode} />
        </div>

        {isDakuonActive ? (
          <div className="rounded-2xl border border-sky-400/20 bg-sky-400/10 p-4 text-sm leading-6 text-sky-900 dark:text-sky-100">
            <div className="flex items-start gap-2 font-medium">
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
              <p>{TRAINING_HINT_COPY.dictation}</p>
            </div>
          </div>
        ) : null}

        <div className="rounded-2xl border p-4 text-sm leading-6 text-muted-foreground">
          <div className="flex items-start gap-2 font-medium text-foreground">
            <AlertTriangle className="mt-0.5 h-4 w-4" />
            <div>
              <div>{capability.label}</div>
              <div className="text-muted-foreground">{capability.hint}</div>
            </div>
          </div>
        </div>

        <div className="relative rounded-[1.75rem] border bg-muted/30 p-6 text-center sm:p-8">
          <div className="text-xs uppercase tracking-[0.3em] text-muted-foreground">listen and write</div>
          <div className="mt-4 flex justify-center">
            <Button size="lg" className="rounded-full px-8" onClick={playCurrentKana} disabled={isUnsupported}>
              <Volume2 className="h-5 w-5" />
              播放假名
            </Button>
          </div>
          <div className="mt-4 text-sm text-muted-foreground">当前反应计时：{formatMs(reactionMs)} ms</div>
          <div className="mt-2 min-h-6 text-sm text-muted-foreground" aria-live="polite" role="status">
            {playbackFeedback || '进入新题时会自动播放；如果没听清，可以手动重播。'}
          </div>
          <RecentMistakes key={mistakes.length} mode="dictation" mistakes={mistakes} />
        </div>

        {finished ? (
          <div className="flex items-center justify-center gap-3">
            <Button variant="outline" onClick={() => setReportOpen(true)}>本组报告</Button>
            <Button onClick={startSession}>再来一组</Button>
          </div>
        ) : (
          <AnswerField
            key={current?.kana}
            mode="dictation"
            feedback={feedback}
            onSubmit={submitAnswer}
            onSkip={skipQuestion}
          />
        )}

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
          <div className="grid gap-3 rounded-[1.5rem] border bg-muted/20 p-4 sm:grid-cols-2">
            <RecentStat label="累计已答" value={`${lifetimeStats.total}`} />
            <RecentStat
              label="最近一组"
              value={lastSessionSummary ? `${lastSessionSummary.accuracy.toFixed(1)}% · ${lastSessionSummary.averageMs ? Math.round(lastSessionSummary.averageMs) + ' ms' : '—'}` : '还没有完整摘要'}
            />
          </div>

          <div className="space-y-4 rounded-[1.75rem] border bg-background p-4">
            <SessionSizeField
              id="dic-session-size"
              size={preferences.sessionSize}
              poolSize={pool.length}
              started={stats.total > 0}
              onChange={setSessionSize}
            />

            <div className="rounded-2xl border border-dashed p-4 text-sm leading-6 text-muted-foreground">
              <div className="flex items-center gap-2 font-medium text-foreground">
                <Keyboard className="h-4 w-4" />
                键盘操作
              </div>
              <ul className="mt-2 space-y-1">
                <li>Enter：提交答案</li>
                <li>播放后立刻输入，跳过也会计入统计</li>
                <li>如果语音不稳，建议先回 recognition</li>
              </ul>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <Button className="flex-1" onClick={startSession}>
                开始新一组
              </Button>
              <Button variant="outline" onClick={goToNextQuestion} disabled={finished}>
                <SkipForward className="h-4 w-4" />
                换一个
              </Button>
            </div>
            <Button variant="outline" className="w-full" onClick={() => setReportOpen(true)} disabled={!sessionReviews.length}>
              查看训练报告
            </Button>
          </div>
        </div>
      </section>

      <div className="grid gap-4 xl:grid-cols-2">
        <StatsBar
          title="当前组统计"
          coverage={`已出 ${seen} / ${pool.length} 个假名`}
          progress={progress}
          progressLabel={`本组进度：${stats.total}/${sessionSize} 题`}
          accuracy={stats.accuracy}
          averageMs={stats.averageMs}
          total={stats.total}
          correct={stats.correct}
          highlight={masteryReached ? '达标：准确率 ≥ 98%，平均反应 ≤ 500ms' : undefined}
        />
        <StatsBar
          title="累计统计"
          accuracy={lifetimeStats.accuracy}
          averageMs={lifetimeStats.averageMs}
          total={lifetimeStats.total}
          correct={lifetimeStats.correct}
        />
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>本组答题日志</CardTitle>
            <CardDescription>最新在上 · 每页 50 题</CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={goToPreviousLogPage} disabled={logPage <= 1}>
              <ChevronLeft className="h-4 w-4" />
              上一页
            </Button>
            <Button variant="outline" size="sm" onClick={goToNextLogPage} disabled={logPage >= totalPages}>
              下一页
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <LogTable total={stats.total} logs={pagedLogs} page={logPage} totalPages={totalPages} emptyMessage="这一组还没有听写记录，先播几题再来复盘。" />
        </CardContent>
      </Card>

      <SessionSummaryDialog
        mode="dictation"
        open={reportOpen}
        onOpenChange={setReportOpen}
        history={sessionReviews}
        onRestart={finished ? startSession : undefined}
      />
    </div>
  )
}

function RecentStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border bg-background p-4">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-1 text-sm font-semibold">{value}</div>
    </div>
  )
}
