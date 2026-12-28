import { isSkipped } from '@/domain/stats'
import { formatClock, formatMs } from '@/lib/utils'
import type { RecognitionLogEntry } from '@/types/training'

interface LogTableProps {
  logs: RecognitionLogEntry[]
  total: number
  page: number
  totalPages: number
  emptyMessage?: string
}

export function LogTable({ logs, page, totalPages, total, emptyMessage }: LogTableProps) {
  return (
    <div className="space-y-2">
      <div className="text-right text-xs text-muted-foreground">第 {page} / {totalPages} 页</div>
      <div className="max-h-[65vh] overflow-y-auto rounded-2xl border">
        <LogRows logs={logs} firstNumber={total - (page - 1) * 50} />
        {!logs.length && <p className="py-8 text-center text-sm text-muted-foreground">{emptyMessage}</p>}
      </div>
    </div>
  )
}

export function LogRows({ logs, firstNumber }: { logs: RecognitionLogEntry[]; firstNumber: number }) {
  return (
    <table className="w-full table-fixed text-left text-sm tabular-nums">
      <thead className="sticky top-0 bg-muted text-xs text-muted-foreground [[role=dialog]_&]:top-[43px]">
        <tr className="[&>th]:py-2.5 [&>th]:font-medium">
          <th className="w-10 pl-2 sm:w-14">题号</th>
          <th className="w-14 sm:w-28">正解</th>
          <th>你的输入</th>
          <th className="w-10 sm:w-16">结果</th>
          <th className="w-16 pr-2 text-right sm:w-24">反应 ms</th>
          <th className="hidden w-24 pr-3 text-right sm:table-cell">时间</th>
        </tr>
      </thead>
      <tbody className="divide-y">
        {logs.map((log, index) => {
          const skipped = isSkipped(log)
          return (
            <tr key={firstNumber - index} className="[&>td]:py-2">
              <td className="pl-2 text-xs text-muted-foreground">{firstNumber - index}</td>
              <td>
                <strong className="mr-1 font-semibold">{log.kana}</strong>
                <span className="block text-xs text-muted-foreground sm:inline">{log.romaji}</span>
              </td>
              <td className="break-all pr-1">{skipped ? '—' : log.input || '—'}</td>
              <td className={skipped ? 'text-muted-foreground' : log.ok ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-700 dark:text-rose-300'}>
                {skipped ? '跳过' : log.ok ? '正确' : '错误'}
              </td>
              <td className="pr-2 text-right">
                {log.reactionMs ? formatMs(log.reactionMs) : '—'}
                <span className="block text-[10px] text-muted-foreground sm:hidden">{formatClock(log.timestamp)}</span>
              </td>
              <td className="hidden pr-3 text-right text-muted-foreground sm:table-cell">{formatClock(log.timestamp)}</td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}
