/**
 * How the community orders challenges by "relevance": the formula of the backend
 * (pilas-bloques-backend, src/api/routes/communityRanking.ts), copied because the read-only copy has no backend.
 *
 * score = weighted rating + engagement + freshness
 * - weighted rating: the average pulled toward a prior of 3 stars;
 * - engagement: logarithm of plays, downloads, favorites and comments;
 * - freshness: 1.5 on the day it is published, half of that after a month, fading without reaching zero.
 */
export const RELEVANCE = {
  priorStars: 3,
  priorWeight: 5,
  engagementWeight: 0.5,
  freshnessWeight: 1.5,
  freshnessDays: 30,
  activityWeights: { plays: 1, downloads: 2, favoriteCount: 3, commentCount: 2 }
} as const

const DAY_MS = 24 * 60 * 60 * 1000

type Stats = { ratingAvg?: number, ratingCount?: number, plays?: number, downloads?: number, favoriteCount?: number, commentCount?: number }

/** `now` is the moment the score is worked out at: for the copy, the day it was made. */
export const relevanceScore = (stats: Stats | undefined, publishedAt: string | Date, now: number): number => {
  const { priorStars, priorWeight, engagementWeight, freshnessWeight, freshnessDays, activityWeights } = RELEVANCE
  const value = (field: keyof Stats) => stats?.[field] || 0

  const votes = value('ratingCount')
  const rating = (value('ratingAvg') * votes + priorStars * priorWeight) / (votes + priorWeight)
  const activity = value('plays') * activityWeights.plays + value('downloads') * activityWeights.downloads +
    value('favoriteCount') * activityWeights.favoriteCount + value('commentCount') * activityWeights.commentCount
  const ageDays = Math.max(0, (now - new Date(publishedAt).getTime()) / DAY_MS)

  return rating + engagementWeight * Math.log(1 + activity) + freshnessWeight / (1 + ageDays / freshnessDays)
}
