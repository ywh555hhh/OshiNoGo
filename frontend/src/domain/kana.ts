import { KANA } from '@/data/kana'
import type { KanaItem, KanaSet, ScriptMode } from '@/types/training'

export function getActiveKanaPool(
  kana: KanaItem[],
  activeSets: KanaSet[],
  scriptMode: ScriptMode,
) {
  const activeSetLookup = new Set(activeSets)
  const bySet = kana.filter((item) => activeSetLookup.has(item.set))

  let byScript = bySet
  if (scriptMode === 'hiragana') {
    byScript = bySet.filter((item) => item.script === 'hiragana')
  } else if (scriptMode === 'katakana') {
    byScript = bySet.filter((item) => item.script === 'katakana')
  }

  if (byScript.length) {
    return byScript
  }

  if (bySet.length) {
    return bySet
  }

  return kana
}

export function toggleKanaSetSelection(activeSets: KanaSet[], target: KanaSet) {
  if (activeSets.includes(target)) {
    return activeSets.length > 1
      ? activeSets.filter((item) => item !== target)
      : activeSets
  }

  return [...activeSets, target]
}

export function normalizeRomaji(input: string) {
  return input.normalize('NFKC').trim().toLowerCase()
}

export type KanaMode = 'recognition' | 'dictation'

function buildVocabulary(values: string[]) {
  const prefixes = new Set<string>()
  for (const value of values) {
    for (let i = 1; i < value.length; i++) prefixes.add(value.slice(0, i))
  }
  return { answers: new Set(values), prefixes }
}

// A real answer outside the current selection is still a scorable mistake.
const vocabulary = {
  recognition: buildVocabulary(KANA.map((item) => item.romaji)),
  dictation: buildVocabulary(KANA.map((item) => item.kana)),
}

export function checkInput(mode: KanaMode, raw: string) {
  const input = mode === 'recognition' ? normalizeRomaji(raw) : raw.trim().normalize('NFKC')
  const { answers, prefixes } = vocabulary[mode]
  if (!input) return { status: 'empty', input } as const
  if (answers.has(input)) return { status: 'valid', input } as const
  if (prefixes.has(input)) return { status: 'incomplete', input } as const
  return { status: 'invalid', input } as const
}
