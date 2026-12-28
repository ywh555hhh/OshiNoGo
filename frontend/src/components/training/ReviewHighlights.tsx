import { Check, CircleX, ScanLine, Timer } from 'lucide-react'
import { useState } from 'react'

import type { KanaMode } from '@/domain/kana'
import type { ReviewInsights } from '@/domain/review'
import { formatMs } from '@/lib/utils'

interface HighlightsProps {
  insight: ReviewInsights
  mode: KanaMode
}

export function ReviewHighlights({ insight, mode }: HighlightsProps) {
  const { errors, wrongCount, slower, skipped, skippedCount, unseen, complete, summary } = insight
  const [allErrors, setAllErrors] = useState(false)
  const [allSlow, setAllSlow] = useState(false)
  if (!complete) {
    return (
      <p className="py-6 text-sm text-muted-foreground">
        这组旧记录缺少完整的逐题明细，无法区分错题、跳过和未出题。
      </p>
    )
  }

  return (
    <div className="divide-y">
      <section className="space-y-2 py-3 sm:space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-1">
          <h3 className="flex items-center gap-2 font-semibold">
            <CircleX aria-hidden className="h-4 w-4 text-rose-600 dark:text-rose-400" />
            答错
            <span className="text-sm font-normal text-muted-foreground">{wrongCount} 题</span>
          </h3>
          {errors.length > 0 && (
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">最近误答 → 正解</span>
              {errors.length > 4 && <Expand count={errors.length} expanded={allErrors} onChange={setAllErrors} />}
            </div>
          )}
        </div>
        {errors.length ? (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {errors.slice(0, allErrors ? undefined : 4).map(({ latest, count }) => (
              <div key={latest.kana} className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl bg-rose-500/[0.07] px-2.5 py-2 dark:bg-rose-400/10">
                <span className="text-xl font-semibold leading-tight">{mode === 'recognition' ? latest.kana : latest.romaji}</span>
                <span className="flex min-w-0 items-center gap-1 text-sm">
                  <s className="truncate text-rose-700 dark:text-rose-300" title={latest.input}>{latest.input}</s>
                  <span className="text-muted-foreground">→</span>
                  <b className="shrink-0 font-semibold">{mode === 'recognition' ? latest.romaji : latest.kana}</b>
                </span>
                {count > 1 && <span className="text-xs text-rose-700 dark:text-rose-300">错 {count} 次</span>}
              </div>
            ))}
          </div>
        ) : !skippedCount ? <Success text="全部答对" /> : null}
        {!!skippedCount && (
          <div className="flex items-baseline gap-3">
            <span className="shrink-0 text-sm text-muted-foreground">跳过 {skippedCount} 题</span>
            <KanaList kana={skipped} />
          </div>
        )}
      </section>

      <section className="space-y-2 py-3 sm:space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-1">
          <h3 className="flex items-center gap-2 font-semibold">
            <Timer aria-hidden className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            反应较慢
          </h3>
          {!!slower.length && (
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">高于均时 {formatMs(summary.averageMs)} ms</span>
              {slower.length > 4 && <Expand count={slower.length} expanded={allSlow} onChange={setAllSlow} />}
            </div>
          )}
        </div>
        {slower.length ? (
          <div className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4">
            {slower.slice(0, allSlow ? undefined : 4).map((item) => (
              <div key={item.kana} className="space-y-1">
                <div className="flex flex-wrap items-baseline gap-1.5">
                  <strong className="text-lg font-semibold">{item.kana}</strong>
                  <span className="text-xs text-muted-foreground">{item.romaji}</span>
                  <span className="ml-auto text-sm font-medium tabular-nums">
                    {formatMs(item.averageMs)} <span className="text-xs font-normal text-muted-foreground">ms</span>
                  </span>
                </div>
                <div className="h-1 overflow-hidden rounded-full bg-muted" aria-hidden>
                  <div
                    className="h-full rounded-full bg-amber-500/80"
                    style={{ width: `${(item.averageMs / slower[0].averageMs) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">{summary.averageMs ? '没有高于本组均时的假名' : '暂无有效计时'}</p>
        )}
      </section>

      <section className="space-y-2 py-3 sm:space-y-2.5">
        <h3 className="flex items-center gap-2 font-semibold">
          <ScanLine aria-hidden className="h-4 w-4 text-primary" />
          还没练到
          {unseen && <span className="text-sm font-normal text-muted-foreground">{unseen.length} 个</span>}
        </h3>
        {unseen === null ? (
          <p className="text-sm text-muted-foreground">旧记录没有保存选题范围</p>
        ) : unseen.length ? (
          <KanaList kana={unseen} />
        ) : (
          <Success text="所选假名都出过了" />
        )}
      </section>
    </div>
  )
}

function Success({ text }: { text: string }) {
  return (
    <p className="flex items-center gap-1.5 text-sm text-emerald-700 dark:text-emerald-300">
      <Check className="h-4 w-4" aria-hidden />{text}
    </p>
  )
}

function KanaList({ kana }: { kana: string[] }) {
  const [expanded, setExpanded] = useState(false)
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {kana.slice(0, expanded ? undefined : 6).map((value) => (
        <span key={value} className="min-w-9 rounded-lg bg-muted px-2 py-1 text-center text-base font-medium">{value}</span>
      ))}
      {kana.length > 6 && <Expand count={kana.length} expanded={expanded} onChange={setExpanded} />}
    </div>
  )
}

function Expand({ count, expanded, onChange }: { count: number; expanded: boolean; onChange: (next: boolean) => void }) {
  return (
    <button
      type="button"
      aria-expanded={expanded}
      className="min-h-7 text-xs font-medium text-blue-700 underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring dark:text-blue-300"
      onClick={() => onChange(!expanded)}
    >
      {expanded ? '收起' : `全部 ${count} 个`}
    </button>
  )
}
