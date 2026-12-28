// Multiple checkpoints may arrive out of order. Each attempt advances
// monotonically from paddle to ride to a single terminal phase.
const rank = { paddle: 0, ride: 1, complete: 2, wipeout: 2 }
export function summarize(batches) {
  const latest = new Map()
  for (const { session, returning, attempts } of batches) {
    for (const attempt of attempts) {
      const key = session + '/' + attempt.index
      const prev = latest.get(key)
      if (
        !prev ||
        rank[attempt.phase] > rank[prev.phase] ||
        (attempt.phase === prev.phase && attempt.seconds > prev.seconds)
      )
        latest.set(key, { ...attempt, session, returning })
    }
  }
  const all = [...latest.values()]
  const surf = all.filter((a) => a.mode !== 'Lesson')
  const lessons = all.filter((a) => a.mode === 'Lesson')
  const sessions = (rows) => new Set(rows.map((a) => a.session)).size
  const tookOff = (a) => a.phase !== 'paddle'
  const complete = (a) => a.phase === 'complete'
  const wiped = (a) => a.phase === 'wipeout'
  const retried = (a) => a.retry
  const mean = (total, n) => (n ? +(total / n).toFixed(1) : null)
  function totals(rows) {
    const rides = rows.filter(tookOff)
    return {
      sessions: sessions(rows),
      attempts: rows.length,
      takeoffs: rides.length,
      wipeouts: rows.filter(wiped).length,
      completed: rows.filter(complete).length,
      retries: rows.filter(retried).length,
      avgRideSeconds: mean(
        rides.reduce((sum, a) => sum + a.rideSeconds, 0),
        rides.length,
      ),
      avgPlaySecondsPerSession: mean(
        rows.reduce((sum, a) => sum + a.seconds, 0),
        sessions(rows),
      ),
    }
  }
  function groupBy(key) {
    return Object.fromEntries(
      Object.entries(Object.groupBy(surf, (a) => a[key])).map(([label, rows]) => [label, totals(rows)]),
    )
  }
  return {
    surf: totals(surf),
    sessionsWithTakeoff: sessions(surf.filter(tookOff)),
    sessionsWithWipeout: sessions(surf.filter(wiped)),
    sessionsWithRetry: sessions(surf.filter(retried)),
    sessionsWithCompletion: sessions(surf.filter(complete)),
    returningSessions: sessions(surf.filter((a) => a.returning === true)),
    unknownReturnStatus: sessions(surf.filter((a) => a.returning === null)),
    lessons: { starts: lessons.length, completed: lessons.filter(complete).length },
    spots: groupBy('spot'),
    modes: groupBy('mode'),
  }
}
