import { ArrowRight, ChevronLeft, ChevronRight, History } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'

import { LogRows } from '@/components/training/LogTable'
import { ReviewHighlights } from '@/components/training/ReviewHighlights'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import type { KanaMode } from '@/domain/kana'
import { reviewInsights, type ReviewInsights } from '@/domain/review'
import { formatDateTime, formatMs } from '@/lib/utils'
import type { StoredSessionReview } from '@/types/training'

interface SessionSummaryDialogProps {
  mode: KanaMode
  open: boolean
  onOpenChange: (open: boolean) => void
  history: StoredSessionReview[]
  onRestart?: () => void
}

export function SessionSummaryDialog({ open, onOpenChange, ...props }: SessionSummaryDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open && !!props.history.length && <Report {...props} />}
    </Dialog>
  )
}

function Report({ mode, history, onRestart }: Omit<SessionSummaryDialogProps, 'open' | 'onOpenChange'>) {
  const dialogRef = useRef<HTMLDivElement>(null)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const [index, setIndex] = useState(0)
  const review = history[index] ?? history[0]
  const insight = useMemo(() => reviewInsights(review), [review])
  const { summary, seen, poolSize } = insight
  const { total, correct, accuracy, averageMs } = summary

  return (
    <DialogContent
      ref={dialogRef}
      className="block max-w-[46rem] gap-0 overflow-y-auto overscroll-contain rounded-3xl p-0 shadow-xl transition-none sm:w-[calc(100%-2rem)]"
      onOpenAutoFocus={(event) => {
        event.preventDefault()
        titleRef.current?.focus()
      }}
    >
      <div className="flex items-center justify-between gap-2 pb-3 pl-4 pr-14 pt-4 sm:pl-6 sm:pr-16">
        <DialogTitle ref={titleRef} tabIndex={-1} className="shrink-0 text-lg font-semibold outline-none">
          {mode === 'recognition' ? '认读' : '听写'}报告
        </DialogTitle>
        <DialogDescription className="sr-only">本次训练的错题、反应时间、假名覆盖和逐题记录</DialogDescription>
        <label className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
          <History aria-hidden className="hidden h-4 w-4 shrink-0 min-[360px]:block" />
          <select
            className="h-8 min-w-0 rounded-lg bg-card text-xs sm:text-sm"
            aria-label="切换历史报告"
            title={formatDateTime(review.completedAt)}
            value={index}
            onChange={(event) => setIndex(Number(event.target.value))}
          >
            {history.map((entry, i) => (
              <option key={entry.id} value={i}>
                {formatDateTime(entry.completedAt).slice(5)} · {entry.total} 题
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="px-4 sm:px-6">
        <dl className="grid grid-cols-3 divide-x divide-border rounded-2xl bg-muted/65 py-2.5 text-center tabular-nums sm:py-3">
          <Metric label="准确率" value={`${Number(accuracy.toFixed(1))}%`} />
          <Metric label="平均反应" value={averageMs ? formatMs(averageMs) : '—'} unit={averageMs ? 'ms' : undefined} />
          <Metric label="出题覆盖" value={poolSize ? `${seen}/${poolSize}` : seen ? `${seen} 个` : '—'} />
        </dl>

        <Tabs
          key={review.id}
          defaultValue="focus"
          onValueChange={() => {
            if (dialogRef.current) dialogRef.current.scrollTop = 0
          }}
        >
          <TabsList aria-label="报告内容" className="sticky top-0 z-10 mt-1 flex-nowrap gap-0 rounded-none border-b bg-card p-0">
            {[['focus', '重点复盘'], ['kana', '逐字统计'], ['logs', '逐题记录']].map(([value, title]) => (
              <TabsTrigger
                key={value}
                value={value}
                className="min-w-0 rounded-none border-0 border-b-2 px-0 py-2.5 text-sm focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:font-semibold data-[state=active]:text-blue-700 dark:data-[state=active]:text-blue-300"
              >
                {title}
              </TabsTrigger>
            ))}
          </TabsList>
          <TabsContent value="focus" className="mt-0">
            <ReviewHighlights insight={insight} mode={mode} />
          </TabsContent>
          <TabsContent value="kana" className="mt-0">
            <KanaTable insight={insight} />
          </TabsContent>
          <TabsContent value="logs" className="mt-0">
            <ReportLogs review={review} />
          </TabsContent>
        </Tabs>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-3 sm:px-6">
        <span className="text-sm text-muted-foreground">答对 {correct} / {total} 题</span>
        {onRestart && index === 0 && (
          <Button onClick={onRestart}>
            再来一组 <ArrowRight aria-hidden className="h-4 w-4" />
          </Button>
        )}
      </div>
    </DialogContent>
  )
}

function Metric({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground sm:text-sm">{label}</dt>
      <dd className="mt-1 text-lg font-semibold leading-tight tracking-tight sm:text-2xl">
        {value}{unit && <span className="ml-1 text-xs font-normal tracking-normal sm:text-sm">{unit}</span>}
      </dd>
    </div>
  )
}

function ms(value: number | null) {
  return value ? formatMs(value) : '—'
}

function KanaTable({ insight }: { insight: ReviewInsights }) {
  const { summary, items } = insight
  if (!items.length) return <p className="py-6 text-sm text-muted-foreground">这组没有逐字记录</p>
  const rows = [...items].sort((a, b) => b.wrong - a.wrong || b.averageMs - a.averageMs)
  return (
    <>
      <div className="flex flex-wrap justify-between gap-1 py-3 text-xs text-muted-foreground">
        <span>出过 {rows.length} 个假名 · 含跳过</span>
        <span>最快 {ms(summary.bestMs)} / 最慢 {ms(summary.worstMs)} ms</span>
      </div>
      <table className="w-full text-right text-sm tabular-nums">
        <thead className="sticky top-[43px] bg-muted text-xs text-muted-foreground">
          <tr className="[&>th]:py-2.5 [&>th]:font-medium">
            <th className="pl-1 text-left">假名</th>
            <th>对 / 总</th>
            <th>准确率</th>
            <th>平均 ms</th>
            <th className="pr-1">最快 / 最慢</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((row) => (
            <tr key={row.kana} className="text-xs sm:text-sm [&>td]:py-2.5">
              <th scope="row" className="pl-1 text-left font-semibold">
                <span className="mr-1 text-base">{row.kana}</span>
                <span className="block text-xs font-normal text-muted-foreground sm:inline">{row.romaji}</span>
              </th>
              <td>{row.correct}/{row.total}</td>
              <td>{Number(row.accuracy.toFixed(1))}%</td>
              <td>{ms(row.averageMs)}</td>
              <td className="pr-1">{ms(row.bestMs)} / {ms(row.worstMs)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="py-4 text-xs text-muted-foreground">这里分析的是 kana 的瞬时反应，但你脑内如果突然联想到 Kana，也算一种专属 buff。</p>
    </>
  )
}

function ReportLogs({ review }: { review: StoredSessionReview }) {
  const [page, setPage] = useState(0)
  const logs = review.logs ?? []
  if (!logs.length) return <p className="py-6 text-sm text-muted-foreground">这组没有逐题记录</p>
  const start = page * 50
  const pages = Math.ceil(logs.length / 50)
  return (
    <div className="pb-4">
      <div className="flex items-center justify-between gap-1 py-2 text-xs text-muted-foreground">
        <span>最新在上</span>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" aria-label="上一页" disabled={page === 0} onClick={() => setPage(page - 1)}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span>{page + 1} / {pages}</span>
          <Button variant="ghost" size="sm" aria-label="下一页" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
      <LogRows logs={logs.slice(start, start + 50)} firstNumber={review.total - start} />
    </div>
  )
}
