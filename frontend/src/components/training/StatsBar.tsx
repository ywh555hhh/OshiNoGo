import { Card, CardContent } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { formatMs } from '@/lib/utils'

interface StatsBarProps {
  title: string
  coverage?: string
  progress?: number
  progressLabel?: string
  accuracy: number
  averageMs: number
  total: number
  correct: number
  highlight?: string
}

export function StatsBar({
  title, coverage, progress, progressLabel, accuracy, averageMs, total, correct, highlight,
}: StatsBarProps) {
  return (
    <Card className="border-dashed bg-muted/30 shadow-none">
      <CardContent className="space-y-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">{title}</h3>
          <span className="text-xs text-muted-foreground">{coverage ?? '平均反应取最近 200 次作答'}</span>
        </div>
        <dl className="grid grid-cols-3 gap-2 tabular-nums">
          <StatItem label="正确 / 总题数" value={`${correct} / ${total}`} />
          <StatItem label="准确率" value={total ? `${Number(accuracy.toFixed(1))}%` : '—'} />
          <StatItem label="平均反应" value={averageMs ? `${formatMs(averageMs)} ms` : '—'} />
        </dl>
        {progress !== undefined && (
          <div className="space-y-2">
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>{progressLabel}</span>
              <span>{Math.round(progress)}%</span>
            </div>
            <Progress value={progress} className="h-2" aria-label={progressLabel} />
          </div>
        )}
        {highlight && <div className="text-sm text-emerald-700 dark:text-emerald-300">{highlight}</div>}
      </CardContent>
    </Card>
  )
}

function StatItem({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-base font-semibold sm:text-lg">{value}</dd>
    </div>
  )
}
