import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'

import type { KanaMode } from '@/domain/kana'
import { compareMistake, type sessionMistakes } from '@/domain/review'
import { cn } from '@/lib/utils'

interface RecentMistakesProps {
  mode: KanaMode
  mistakes: ReturnType<typeof sessionMistakes>
}

export function RecentMistakes({ mistakes, mode }: RecentMistakesProps) {
  const [index, setIndex] = useState(0)
  const selected = mistakes[index]
  if (!selected) return null

  const { log, question } = selected
  const { prompt, answer, match, sameReading } = compareMistake(log, mode)

  return (
    <aside
      aria-label="本组错题回看"
      className={cn(
        'mt-4 rounded-2xl border bg-card px-3 py-2 text-left md:absolute md:right-5 md:mt-0 md:w-[30%] md:max-w-60 md:-translate-y-1/2',
        mode === 'dictation' ? 'md:top-20' : 'md:top-1/2',
      )}
    >
      <div className="flex min-h-7 items-center justify-between gap-1">
        <h3 className="text-xs font-medium text-muted-foreground">
          {index === 0 ? '上次答错' : '回看错题'} · 第 {question} 题
        </h3>
        {mistakes.length > 1 && (
          <div className="flex items-center">
            <button
              type="button"
              aria-label="更早的错题"
              className="grid h-7 w-8 place-items-center rounded-lg hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-30"
              disabled={index === mistakes.length - 1}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => setIndex(index + 1)}
            >
              <ChevronLeft aria-hidden className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="更近的错题"
              className="grid h-7 w-8 place-items-center rounded-lg hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-30"
              disabled={index === 0}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => setIndex(index - 1)}
            >
              <ChevronRight aria-hidden className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
      <div className="flex flex-wrap gap-x-5 gap-y-0.5 md:block">
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">正解</span>
          <span className="text-lg font-medium">{prompt}</span>
          <ArrowRight aria-label="对应" className="h-3.5 w-3.5 text-muted-foreground" />
          <strong className="text-lg font-semibold text-emerald-700 dark:text-emerald-300">{answer}</strong>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">你填</span>
          <span className="text-base font-medium text-rose-700 dark:text-rose-300">{log.input}</span>
          {match && (
            <>
              <ArrowRight aria-label="对应" className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="text-base">{match}</span>
            </>
          )}
        </div>
      </div>
      {sameReading && <p className="text-xs text-muted-foreground">读音相同，字形不同</p>}
    </aside>
  )
}
