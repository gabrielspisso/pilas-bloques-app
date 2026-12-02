import { ApiError } from "../apiError"
import { READ_ONLY_MESSAGE_KEY, dumpUrl } from "./staticDump"

type Method = 'GET' | 'POST' | 'PUT' | 'DELETE'

const CATEGORIES = ['basicMoves', 'procedures', 'repetitions', 'alternatives', 'sensors', 'values']
const DIFFICULTIES = ['introductory', 'intermediate', 'advanced']
// Same limits as the backend (community.ts).
const DEFAULT_PAGE_SIZE = 12
const MAX_PAGE_SIZE = 48
const MAX_QUERY_LENGTH = 80

const cache = new Map<string, Promise<any>>()
export const clearStaticCache = () => cache.clear()

/** Reads a dump file once. A missing file is a 404, like an unknown challenge on the server. */
const readDump = (path: string): Promise<any> => {
  if (!cache.has(path)) {
    cache.set(path, fetch(dumpUrl(path)).then(response => {
      if (!response.ok) throw new ApiError(response.status === 404 ? 404 : 500, `Dump file not found: ${path}`)
      return response.json()
    }))
    cache.get(path)!.catch(() => cache.delete(path))
  }
  return cache.get(path)!
}

const intParam = (value: string | null, fallback: number, min: number, max: number) => {
  const number = parseInt(String(value), 10)
  return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : fallback
}

const oneOf = (value: string | null, allowed: string[]) => value !== null && allowed.includes(value) ? value : undefined

const byPublication = (a: any, b: any) => String(b.publishedAt).localeCompare(String(a.publishedAt))
const popularity = (item: any) => item.stats.plays + item.stats.downloads

const ORDERS: Record<string, (a: any, b: any) => number> = {
  recent: byPublication,
  popular: (a, b) => popularity(b) - popularity(a) || byPublication(a, b),
  rating: (a, b) => b.stats.ratingAvg - a.stats.ratingAvg || b.stats.ratingCount - a.stats.ratingCount || byPublication(a, b)
}

/** The community listing, with the semantics of the backend's GET community/challenges. */
const listCommunity = async (query: URLSearchParams) => {
  const all: any[] = await readDump('community.json')
  const text = (query.get('q') || '').trim().slice(0, MAX_QUERY_LENGTH).toLowerCase()
  const category = oneOf(query.get('category'), CATEGORIES)
  const difficulty = oneOf(query.get('difficulty'), DIFFICULTIES)
  const scene = query.get('scene')
  const sort = ORDERS[query.get('sort') || ''] || ORDERS.recent
  const page = intParam(query.get('page'), 0, 0, 10_000)
  const pageSize = intParam(query.get('limit'), DEFAULT_PAGE_SIZE, 1, MAX_PAGE_SIZE)

  const matching = all
    .filter(item => !text || item.searchText.includes(text))
    .filter(item => !category || item.categories.includes(category))
    .filter(item => !difficulty || item.difficulty === difficulty)
    .filter(item => !scene || item.sceneType === scene)
    .sort(sort)

  return {
    items: matching.slice(page * pageSize, (page + 1) * pageSize).map(({ searchText, ...visible }) => visible),
    total: matching.length,
    page,
    pageSize
  }
}

const challengeDetail = (rawId: string): Promise<any> => {
  const id = decodeURIComponent(rawId)
  // Ids are digits and letters: anything else cannot be in the dump and must not reach a file path.
  if (!/^[\w-]+$/.test(id)) return Promise.reject(new ApiError(404, 'Published challenge not found'))
  return readDump(`challenges/${id}.json`)
}

const readOnly = () => Promise.reject(new ApiError(403, READ_ONLY_MESSAGE_KEY))

/** Answers the requests of the app from the dump. Anything that would write, or needs a user, is rejected. */
export const staticSend = async (method: Method, resource: string, _body?: unknown): Promise<any> => {
  const [path, queryString = ''] = resource.split('?')
  const parts = path.split('/')

  if (method === 'GET' && path === 'community/challenges') return listCommunity(new URLSearchParams(queryString))
  if (method === 'GET' && parts[0] === 'community' && parts[1] === 'challenges' && parts.length === 3)
    return { ...(await challengeDetail(parts[2])), isOwner: false, myRating: null }
  if (method === 'GET' && parts[0] === 'community' && parts[1] === 'challenges' && parts.length === 4 && parts[3] === 'comments') return []
  if (method === 'GET' && parts[0] === 'userChallenge' && parts.length === 2) return (await challengeDetail(parts[1])).challenge

  // Counters and the history of solutions are not kept: the request succeeds and nothing happens.
  if (method === 'POST' && parts[0] === 'community' && parts.length === 4 && (parts[3] === 'plays' || parts[3] === 'downloads')) return undefined
  if (parts[0] === 'solutions' && (method === 'POST' || method === 'PUT')) return undefined
  if (method === 'GET' && parts[0] === 'challenges' && parts[2] === 'solution') return undefined

  return readOnly()
}
