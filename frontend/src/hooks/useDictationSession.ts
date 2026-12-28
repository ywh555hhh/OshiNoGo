import { useEffect } from 'react'

import type { DictationPreferences } from '@/hooks/useAppPreferences'
import { useKanaSession, type SessionOptions } from '@/hooks/useKanaSession'
import { speakJapanese } from '@/lib/speech'

export function useDictationSession(options: SessionOptions<DictationPreferences>) {
  const session = useKanaSession(options, 'dictation')
  const { current } = session
  useEffect(() => {
    if (current) speakJapanese(current.kana)
  }, [current])
  return session
}
