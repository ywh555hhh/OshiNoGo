import { useState } from 'react'

import { clamp } from '@/lib/utils'

interface SessionSizeFieldProps {
  id: string
  size: number
  poolSize: number
  started: boolean
  onChange: (size: number) => void
}

export function SessionSizeField({ id, size, poolSize, started, onChange }: SessionSizeFieldProps) {
  const [draft, setDraft] = useState<string | null>(null)
  const full = size >= poolSize
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="text-sm font-medium text-muted-foreground">
        {started ? '下一组题量' : '本组题量'}
      </label>
      <input
        id={id}
        type="number"
        className="flex h-10 w-full rounded-full border border-input bg-background px-4 py-2 text-sm"
        min={10}
        max={500}
        inputMode="numeric"
        value={draft ?? size}
        onChange={(event) => {
          const value = Number(event.target.value)
          if (Number.isInteger(value) && value >= 10 && value <= 500) {
            setDraft(null)
            onChange(value)
          } else {
            setDraft(event.target.value)
          }
        }}
        onBlur={() => {
          if (draft) onChange(clamp(Math.round(Number(draft)), 10, 500))
          setDraft(null)
        }}
      />
      <div className="flex flex-wrap items-center justify-between gap-1 text-xs text-muted-foreground" aria-live="polite">
        <span>可覆盖 {Math.min(size, poolSize)} / {poolSize} 个</span>
        {full ? (
          <span>每个至少 {Math.floor(size / poolSize)} 次</span>
        ) : (
          <button
            type="button"
            className="min-h-7 font-medium text-blue-700 underline underline-offset-4 focus-visible:ring-2 focus-visible:ring-ring dark:text-blue-300"
            onClick={() => {
              setDraft(null)
              onChange(poolSize)
            }}
          >
            补到 {poolSize} 题
          </button>
        )}
      </div>
    </div>
  )
}
