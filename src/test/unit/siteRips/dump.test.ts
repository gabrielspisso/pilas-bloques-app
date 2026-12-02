export {}

import fs from 'fs'
import os from 'os'
import path from 'path'
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { buildDump, run } = require('../../../../site-rips/dump')

const PAGE_SIZE = 48

/** A fake backend with `count` published challenges; `edit` changes the details of some of them. */
const fakeBackend = (count: number, edit: (id: string, detail: any) => any = (_, detail) => detail) => {
    const ids = Array.from({ length: count }, (_, i) => `id${String(i).padStart(3, '0')}`)
    const detailOf = (id: string, i: number) => ({
        sharedId: id, title: `Desafío ${i}`, description: 'Una descripción', sceneType: 'Lita', map: [['A', '-', 'L']], scenarios: 1,
        categories: ['basicMoves'], difficulty: 'introductory', published: true,
        // Challenge i was published i minutes after the first one.
        publishedAt: new Date(Date.UTC(2026, 11, 1, 0, i)).toISOString(),
        author: { nickName: i % 2 ? 'nombre.real' : 'otra.persona', avatarURL: null },
        stats: { ratingAvg: 0, ratingCount: 0, commentCount: 0, plays: i, downloads: 0 },
        isFavorite: false,
        challenge: { fileVersion: 1, title: `Desafío ${i}`, statement: { description: 'Una descripción' }, scene: { type: 'Lita', maps: [[['A', '-', 'L']]] }, toolbox: { blocks: [] }, sharedId: id }
    })
    const calls: string[] = []
    const fetchJson = async (resource: string) => {
        calls.push(resource)
        const list = /^community\/challenges\?limit=(\d+)&page=(\d+)$/.exec(resource)
        if (list) {
            const [limit, page] = [Number(list[1]), Number(list[2])]
            return { items: ids.slice(page * limit, page * limit + limit).map(id => ({ sharedId: id })), total: count, page, pageSize: limit }
        }
        const id = /^community\/challenges\/(\w+)$/.exec(resource)?.[1]
        const index = ids.indexOf(id!)
        if (index < 0) throw Object.assign(new Error('not found'), { status: 404 })
        return edit(id!, detailOf(id!, index))
    }
    return { fetchJson, calls, ids }
}

describe('buildDump', () => {
    test('reads every page and every detail, newest first, with anonymous authors', async () => {
        const backend = fakeBackend(50)
        const result = await buildDump({ fetchJson: backend.fetchJson })
        expect(backend.calls.filter(call => call.startsWith('community/challenges?'))).toHaveLength(2)
        expect(result.items).toHaveLength(50)
        expect(result.items[0].sharedId).toBe('id049')
        expect(result.items[49].sharedId).toBe('id000')
        // The author of the oldest challenge is "Autor 1".
        expect(result.items[49].author.nickName).toBe('Autor 1')
        expect(new Set(result.items.map((item: any) => item.author.nickName))).toEqual(new Set(['Autor 1', 'Autor 2']))
        expect(JSON.stringify(result)).not.toContain('nombre.real')
        expect(result.findings).toEqual([])
    })

    test('a challenge whose detail fails is reported and skipped', async () => {
        const backend = fakeBackend(3)
        const failing = async (resource: string) => {
            if (resource.endsWith('/id001')) throw Object.assign(new Error('gone'), { status: 404 })
            return backend.fetchJson(resource)
        }
        const result = await buildDump({ fetchJson: failing })
        expect(result.items.map((item: any) => item.sharedId)).toEqual(['id002', 'id000'])
        expect(result.skipped).toEqual([{ sharedId: 'id001', reason: 'gone' }])
    })

    test('personal data is reported, and --exclude leaves that challenge out', async () => {
        const dirty = (id: string, detail: any) => id === 'id001'
            ? { ...detail, challenge: { ...detail.challenge, statement: { description: 'Escribime a ana@example.com' } } } : detail
        const backend = fakeBackend(3, dirty)
        const found = await buildDump({ fetchJson: backend.fetchJson })
        expect(found.findings).toEqual([{ sharedId: 'id001', field: 'statement.description', finding: 'email' }])
        const excluded = await buildDump({ fetchJson: backend.fetchJson, exclude: ['id001'] })
        expect(excluded.findings).toEqual([])
        expect(excluded.excluded).toEqual(['id001'])
        expect(excluded.items.map((item: any) => item.sharedId)).toEqual(['id002', 'id000'])
    })
})

describe('run', () => {
    let out: string
    beforeEach(() => { out = fs.mkdtempSync(path.join(os.tmpdir(), 'dump-')) })
    afterEach(() => fs.rmSync(out, { recursive: true, force: true }))
    const options = { now: new Date('2026-12-02T10:00:00Z'), commit: 'abc1234', log: () => { } }

    test('writes meta, the list and one file per challenge, replacing what was there', async () => {
        fs.mkdirSync(path.join(out, 'challenges'), { recursive: true })
        fs.writeFileSync(path.join(out, 'challenges', 'stale.json'), '{}')
        const backend = fakeBackend(3)
        const { code } = await run({ ...options, fetchJson: backend.fetchJson, outDir: out })
        expect(code).toBe(0)
        expect(JSON.parse(fs.readFileSync(path.join(out, 'meta.json'), 'utf8')))
            .toEqual({ schema: 1, generatedAt: '2026-12-02T10:00:00.000Z', appCommit: 'abc1234', challenges: 3 })
        const list = JSON.parse(fs.readFileSync(path.join(out, 'community.json'), 'utf8'))
        expect(list.map((item: any) => item.sharedId)).toEqual(['id002', 'id001', 'id000'])
        expect(list[0].searchText).toContain('desafío 2')
        const detail = JSON.parse(fs.readFileSync(path.join(out, 'challenges', 'id001.json'), 'utf8'))
        expect(detail.challenge.scene.type).toBe('Lita')
        expect(detail.searchText).toBeUndefined()
        expect(fs.existsSync(path.join(out, 'challenges', 'stale.json'))).toBe(false)
    })

    test('with personal data it writes nothing and fails', async () => {
        const dirty = (_: string, detail: any) => ({ ...detail, challenge: { ...detail.challenge, statement: { description: 'Mi mail es ana@example.com' } } })
        const { code, findings } = await run({ ...options, fetchJson: fakeBackend(2, dirty).fetchJson, outDir: out })
        expect(code).toBe(1)
        expect(findings).toHaveLength(2)
        expect(fs.readdirSync(out)).toEqual([])
    })

    test('without challenges the files are still valid', async () => {
        const { code } = await run({ ...options, fetchJson: fakeBackend(0).fetchJson, outDir: out })
        expect(code).toBe(0)
        expect(JSON.parse(fs.readFileSync(path.join(out, 'community.json'), 'utf8'))).toEqual([])
        expect(JSON.parse(fs.readFileSync(path.join(out, 'meta.json'), 'utf8')).challenges).toBe(0)
    })
})
