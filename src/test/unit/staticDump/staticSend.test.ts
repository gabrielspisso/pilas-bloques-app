import { ApiError } from '../../../pbApi'
import { staticSend, clearStaticCache } from '../../../staticDump/staticSend'
import { READ_ONLY_MESSAGE_KEY } from '../../../staticDump/staticDump'

/** Invented dump files, served by a fake fetch that records every URL it is asked for. */
const item = (sharedId: string, extra: any = {}) => ({
    sharedId, title: `Título ${sharedId}`, description: `Descripción ${sharedId}`, sceneType: 'Lita', map: [['A', '-']], scenarios: 1,
    categories: ['basicMoves'], difficulty: 'introductory', publishedAt: '2026-12-01T00:00:00.000Z', published: true,
    author: { nickName: 'Autor 1', avatarURL: null },
    stats: { ratingAvg: 0, ratingCount: 0, commentCount: 0, plays: 0, downloads: 0 },
    searchText: `título ${sharedId} descripción ${sharedId}`,
    ...extra
})
const withStats = (stats: any) => ({ stats: { ratingAvg: 0, ratingCount: 0, commentCount: 0, plays: 0, downloads: 0, ...stats } })

const COMMUNITY = [
    item('a', { publishedAt: '2026-12-01T00:00:00.000Z', ...withStats({ plays: 5, downloads: 0, ratingAvg: 3, ratingCount: 4 }) }),
    item('b', { publishedAt: '2026-12-02T00:00:00.000Z', ...withStats({ plays: 1, downloads: 1, ratingAvg: 5, ratingCount: 1 }), categories: ['procedures'], difficulty: 'advanced', sceneType: 'Duba' }),
    item('c', { publishedAt: '2026-12-03T00:00:00.000Z', ...withStats({ plays: 2, downloads: 3, ratingAvg: 3, ratingCount: 9 }), searchText: 'árboles una ensalada con árboles', title: 'Árboles' }),
    item('d', { publishedAt: '2026-12-04T00:00:00.000Z', ...withStats({ plays: 5, downloads: 0, ratingAvg: 3, ratingCount: 4 }) })
]
const DETAIL_B = { ...item('b'), challenge: { fileVersion: 1, title: 'Título b', statement: { description: 'x' }, scene: { type: 'Duba', maps: [[['A']]] }, toolbox: { blocks: [] }, sharedId: 'b' } }

let requested: string[]
const files: Record<string, unknown> = { 'dump/community.json': COMMUNITY, 'dump/challenges/b.json': DETAIL_B }

beforeEach(() => {
    requested = []
    clearStaticCache()
    ;(global as any).fetch = jest.fn(async (url: string) => {
        const path = new URL(url, 'http://localhost/').pathname.replace(/^\//, '')
        requested.push(path)
        return path in files
            ? { ok: true, status: 200, json: async () => files[path] }
            : { ok: false, status: 404, json: async () => { throw new Error('no body') } }
    })
})

const list = async (query = '') => staticSend('GET', `community/challenges${query}`) as Promise<any>
const ids = (page: any) => page.items.map((i: any) => i.sharedId)

describe('listing the community', () => {
    test('newest first by default, with the page data and without the search text', async () => {
        const page = await list('?limit=12&page=0')
        expect(ids(page)).toEqual(['d', 'c', 'b', 'a'])
        expect(page).toMatchObject({ total: 4, page: 0, pageSize: 12 })
        expect(page.items[0].searchText).toBeUndefined()
    })

    test('popular is plays + downloads, ties by date; rating is average, count, date', async () => {
        expect(ids(await list('?sort=popular'))).toEqual(['d', 'c', 'a', 'b'])
        expect(ids(await list('?sort=rating'))).toEqual(['b', 'c', 'd', 'a'])
        expect(ids(await list('?sort=nonsense'))).toEqual(['d', 'c', 'b', 'a'])
    })

    test('pages: limit 2, second page, a limit above 48 is cut, an empty page keeps the total', async () => {
        expect(ids(await list('?limit=2&page=0'))).toEqual(['d', 'c'])
        expect(ids(await list('?limit=2&page=1'))).toEqual(['b', 'a'])
        expect((await list('?limit=100')).pageSize).toBe(48)
        expect(await list('?limit=2&page=7')).toMatchObject({ items: [], total: 4, page: 7 })
        expect((await list('?limit=0')).pageSize).toBe(1)
    })

    test('filters by category, difficulty and scene; unknown values are ignored like the backend does', async () => {
        expect(ids(await list('?category=procedures'))).toEqual(['b'])
        expect(ids(await list('?difficulty=advanced'))).toEqual(['b'])
        expect(ids(await list('?scene=Lita'))).toEqual(['d', 'c', 'a'])
        expect((await list('?category=bogus')).total).toBe(4)
    })

    test('the text search ignores case and covers the whole search text', async () => {
        expect(ids(await list('?q=ENSALADA'))).toEqual(['c'])
        expect(ids(await list('?q=%C3%A1rboles'))).toEqual(['c'])
        expect(ids(await list(`?q=${'x'.repeat(200)}`))).toEqual([])
    })
})

describe('a challenge', () => {
    test('the detail comes from its own file, as seen by a visitor', async () => {
        const detail = await staticSend('GET', 'community/challenges/b') as any
        expect(detail).toMatchObject({ sharedId: 'b', isOwner: false, myRating: null })
        expect(detail.challenge.scene.type).toBe('Duba')
    })

    test('the shared link returns just the challenge', async () => {
        expect(await staticSend('GET', 'userChallenge/b')).toEqual(DETAIL_B.challenge)
    })

    test('a challenge that is not in the dump is a 404', async () => {
        await expect(staticSend('GET', 'community/challenges/zzz')).rejects.toMatchObject({ status: 404 })
        await expect(staticSend('GET', 'userChallenge/zzz')).rejects.toBeInstanceOf(ApiError)
        // Ids cannot walk out of the dump folder.
        await expect(staticSend('GET', 'community/challenges/..%2F..%2Fmeta')).rejects.toMatchObject({ status: 404 })
        expect(requested.every(path => /^dump\/(community\.json|challenges\/[\w-]+\.json)$/.test(path))).toBe(true)
    })

    test('comments are always empty', async () => {
        expect(await staticSend('GET', 'community/challenges/b/comments')).toEqual([])
    })
})

describe('what cannot be done', () => {
    test.each([
        ['POST', 'community/challenges/b/plays'],
        ['POST', 'community/challenges/b/downloads'],
        ['POST', 'solutions'],
        ['PUT', 'solutions/123'],
        ['GET', 'challenges/1001/solution']
    ])('%s %s resolves and does nothing', async (method, resource) => {
        await expect(staticSend(method as any, resource, {})).resolves.toBeUndefined()
        expect(requested).toEqual([])
    })

    test.each([
        ['POST', 'login'], ['POST', 'register'], ['PUT', 'credentials'], ['GET', 'user-ip'],
        ['PUT', 'community/challenges/b/publication'], ['PUT', 'community/challenges/b/rating'],
        ['POST', 'community/challenges/b/comments'], ['POST', 'userChallenge'], ['PUT', 'userChallenge/b'], ['GET', 'community/mine']
    ])('%s %s is rejected as read only', async (method, resource) => {
        await expect(staticSend(method as any, resource, {})).rejects.toMatchObject({ status: 403, message: READ_ONLY_MESSAGE_KEY })
    })

    test('only files of the dump are ever requested', async () => {
        await list('?q=ensalada')
        await staticSend('GET', 'community/challenges/b')
        await staticSend('GET', 'userChallenge/b')
        expect(requested.sort()).toEqual(['dump/challenges/b.json', 'dump/community.json'])
    })
})
