import type { KanaItem } from '@/types/training'

// A round is independent of the group size. Even a partial round has no duplicates.
export function shuffleRound(pool: KanaItem[], previous?: KanaItem) {
  const round = pool.slice()
  for (let index = round.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1))
    ;[round[index], round[swapIndex]] = [round[swapIndex], round[index]]
  }

  if (round.length > 1 && round[0] === previous) {
    const swapIndex = 1 + Math.floor(Math.random() * (round.length - 1))
    ;[round[0], round[swapIndex]] = [round[swapIndex], round[0]]
  }
  return round
}

export function advanceRound(round: KanaItem[], pool: KanaItem[]) {
  return round.length > 1 ? round.slice(1) : shuffleRound(pool, round[0])
}

// "换一个" postpones the current prompt within the remaining round without scoring it.
export function deferQuestion(round: KanaItem[], lastScored?: string) {
  if (round.length < 2) return round
  // A change right at the start of a round must not bring back the last scored symbol.
  if (round[1].kana === lastScored) {
    return round.length > 2 ? [...round.slice(2), round[1], round[0]] : round
  }
  return [...round.slice(1), round[0]]
}
