import { PilasBloquesApi } from '../../../pbApi'
import { clearStaticCache } from '../../../staticDump/staticSend'

describe('PilasBloquesApi in the read-only copy', () => {
    const original = process.env.VITE_STATIC_DUMP
    afterEach(() => {
        if (original === undefined) delete process.env.VITE_STATIC_DUMP
        else process.env.VITE_STATIC_DUMP = original
    })

    test('with the flag it reads the dump and never calls the server', async () => {
        process.env.VITE_STATIC_DUMP = '1'
        clearStaticCache()
        const fetchSpy = jest.fn(async () => ({ ok: true, status: 200, json: async () => [] }))
        ;(global as any).fetch = fetchSpy
        const page = await PilasBloquesApi.communityChallenges({})
        expect(page).toMatchObject({ items: [], total: 0 })
        const urls = () => fetchSpy.mock.calls.map(call => (call as any[])[0] as string)
        // The list and the day the copy was made: both are files of the dump, nothing else.
        expect(urls().sort().map(url => url.replace(/^.*\/dump\//, 'dump/'))).toEqual(['dump/community.json', 'dump/meta.json'])
        const before = fetchSpy.mock.calls.length
        await expect(PilasBloquesApi.login({ username: 'x', password: 'y' })).rejects.toMatchObject({ status: 403 })
        expect(fetchSpy.mock.calls.length).toBe(before)
    })

    test('without the flag it keeps asking the server', async () => {
        delete process.env.VITE_STATIC_DUMP
        const fetchSpy = jest.fn(async () => ({ status: 200, json: async () => ({ items: [] }) }))
        ;(global as any).fetch = fetchSpy
        await PilasBloquesApi.communityChallenges({})
        expect((fetchSpy.mock.calls[0] as any[])[0]).toMatch(/community\/challenges\?/)
    })
})
