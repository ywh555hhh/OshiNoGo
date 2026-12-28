import { useRef, useState } from 'react'

import { Button } from '@/components/ui/button'
import { checkInput, type KanaMode } from '@/domain/kana'
import { cn } from '@/lib/utils'
import type { FeedbackState } from '@/types/training'

interface AnswerFieldProps {
  mode: KanaMode
  feedback: FeedbackState
  onSubmit: (input: string) => void
  onSkip: () => void
}

export function AnswerField({ mode, feedback, onSubmit, onSkip }: AnswerFieldProps) {
  const ref = useRef<HTMLInputElement>(null)
  const [issue, setIssue] = useState('')
  const recognition = mode === 'recognition'
  const id = recognition ? 'rec-input' : 'dic-input'

  function submit() {
    const field = ref.current
    if (!field) return
    const { input, status } = checkInput(mode, field.value)
    if (status === 'valid') {
      setIssue('')
      onSubmit(input)
      return
    }

    field.focus()
    if (status === 'empty') return
    if (status === 'incomplete') {
      setIssue('还没输完，补全后再提交。')
      field.setSelectionRange(field.value.length, field.value.length)
    } else {
      setIssue(recognition ? '题库里没有这个拼法，请重输。不计错。' : '题库里没有这个假名，请重输。不计错。')
      field.select()
    }
  }

  return (
    <div className="space-y-3">
      <label htmlFor={id} className="text-sm font-medium text-muted-foreground">
        {recognition ? '罗马音' : '写出假名'}
      </label>
      <div className="flex flex-col gap-3 sm:flex-row">
        <input
          id={id}
          ref={ref}
          autoFocus
          className="flex h-10 w-full rounded-full border border-input bg-background px-4 py-2 text-sm"
          placeholder={recognition ? '例如：a / ka / shi' : '例如：あ、か、し……'}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          aria-invalid={!!issue}
          aria-describedby={id + '-feedback'}
          onChange={() => setIssue('')}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.nativeEvent.isComposing && event.keyCode !== 229) {
              event.preventDefault()
              submit()
            }
          }}
        />
        <Button onClick={submit}>确认</Button>
        <Button variant="outline" onClick={onSkip}>跳过</Button>
      </div>
      <div
        id={id + '-feedback'}
        className={cn('min-h-6 text-sm text-muted-foreground', {
          'text-amber-800 dark:text-amber-300': issue,
          'text-emerald-600 dark:text-emerald-300': !issue && feedback.tone === 'success',
          'text-rose-600 dark:text-rose-300': !issue && feedback.tone === 'error',
        })}
        role="status"
      >
        {issue || feedback.message || (recognition ? '输入后按 Enter 提交。' : '先播放，再输入。')}
      </div>
    </div>
  )
}
