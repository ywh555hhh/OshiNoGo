import { useState } from 'react'

import type { RecognitionPreferences } from '@/hooks/useAppPreferences'
import { useKanaSession, type SessionOptions } from '@/hooks/useKanaSession'
import { playResultSound } from '@/lib/audio'
import { getSpeechCapability, speakJapanese } from '@/lib/speech'

export function useRecognitionSession(options: SessionOptions<RecognitionPreferences>) {
  const [submitFeedbackMessage, setSubmitFeedbackMessage] = useState('')

  function playFeedback(ok: boolean, kana: string, skipped: boolean) {
    if (skipped || options.preferences.answerFeedbackMode === 'result-sound') {
      playResultSound(ok)
      setSubmitFeedbackMessage('')
    } else if (getSpeechCapability().status === 'unsupported') {
      playResultSound(ok)
      setSubmitFeedbackMessage('当前浏览器暂不支持读出假名，本次已自动回退到正误音效。')
    } else {
      setSubmitFeedbackMessage(speakJapanese(kana).message)
    }
  }

  const session = useKanaSession(options, 'recognition', playFeedback)
  return { ...session, submitFeedbackMessage }
}
