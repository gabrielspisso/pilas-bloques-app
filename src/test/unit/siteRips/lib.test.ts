export {}

// The dump library is plain CommonJS so that it runs with Node, without a build step.
// eslint-disable-next-line @typescript-eslint/no-var-requires
const lib = require('../../../../site-rips/lib')

/** What the (newer) backend returns for a published challenge, with fields the dump must never keep. */
const backendDetail = (overrides: any = {}) => ({
    challenge: {
        fileVersion: 1,
        title: 'Ensalada en la huerta',
        statement: { description: 'Ayudá a **Lita** a juntar la lechuga y el tomate.', clue: 'Empezá por la lechuga' },
        scene: { type: 'Lita', maps: [[['A', '-', 'L']]] },
        toolbox: { blocks: ['MoverACasillaDerecha'] },
        sharedId: 'abc123',
        user: 'secret-user-id',
        _id: 'secret-mongo-id'
    },
    sharedId: 'abc123',
    title: 'Ensalada en la huerta',
    description: 'Ayudá a **Lita** a juntar la lechuga y el tomate.',
    sceneType: 'Lita',
    map: [['A', '-', 'L']],
    scenarios: 1,
    categories: ['basicMoves'],
    difficulty: 'introductory',
    publishedAt: '2026-12-01T05:25:10.595Z',
    published: true,
    isFavorite: true,
    isMine: true,
    isOwner: true,
    myRating: 4,
    author: { nickName: 'maria.gonzalez', avatarURL: 'imagenes/avatars/avatar-7.png', email: 'maria@example.com' },
    stats: { ratingAvg: 4.5, ratingCount: 2, commentCount: 3, favoriteCount: 9, plays: 10, downloads: 1 },
    ...overrides
})

describe('author labels', () => {
    test('the same author always gets the same label, another author another one', () => {
        const label = lib.authorLabeler()
        const first = { nickName: 'maria.gonzalez', avatarURL: 'a.png' }
        expect(label(first)).toBe('Autor 1')
        expect(label({ nickName: 'juan', avatarURL: null })).toBe('Autor 2')
        expect(label({ ...first })).toBe('Autor 1')
    })
})

describe('dump items and details', () => {
    const label = 'Autor 1'

    test('only the allowed fields are kept', () => {
        const item = lib.toDumpItem(backendDetail(), label)
        expect(Object.keys(item).sort()).toEqual([
            'author', 'categories', 'description', 'difficulty', 'isFavorite', 'isMine', 'map', 'published', 'publishedAt',
            'scenarios', 'sceneType', 'searchText', 'sharedId', 'stats', 'title'
        ])
        // Nobody is the author or has favorites in a copy that has no accounts.
        expect(item).toMatchObject({ isFavorite: false, isMine: false })
        expect(Object.keys(item.stats).sort()).toEqual(['commentCount', 'downloads', 'favoriteCount', 'plays', 'ratingAvg', 'ratingCount'])
        expect(item.stats.favoriteCount).toBe(9)
        expect(item.author).toEqual({ nickName: 'Autor 1', avatarURL: null })
    })

    test('the search text covers title, the whole description and the clue, in lowercase', () => {
        const long = 'x'.repeat(300) + ' Final'
        const item = lib.toDumpItem(backendDetail({ description: long.slice(0, 200), challenge: { ...backendDetail().challenge, statement: { description: long, clue: 'Una PISTA' } } }), label)
        expect(item.searchText).toContain('ensalada en la huerta')
        expect(item.searchText).toContain('final')
        expect(item.searchText).toContain('una pista')
        expect(item.searchText).toBe(item.searchText.toLowerCase())
    })

    test('the detail keeps the challenge, without internal fields, and nothing from the author', () => {
        const detail = lib.toDumpDetail(backendDetail(), label)
        expect(detail.challenge.scene.maps).toEqual([[['A', '-', 'L']]])
        expect(detail.challenge.sharedId).toBe('abc123')
        expect(detail.searchText).toBeUndefined()
        expect(detail.isOwner).toBeUndefined()
        expect(detail.myRating).toBeUndefined()
        expect(detail.isMine).toBe(false)
        expect(detail.challenge.user).toBeUndefined()
        expect(detail.challenge._id).toBeUndefined()
    })

    test('no trace of the real author in the result', () => {
        const output = JSON.stringify([lib.toDumpItem(backendDetail(), label), lib.toDumpDetail(backendDetail(), label)])
        for (const secret of ['maria', 'gonzalez', 'avatar-7', 'example.com', 'secret-user-id', 'secret-mongo-id', 'isOwner', 'myRating'])
            expect(output).not.toContain(secret)
    })
})

describe('personal data scan', () => {
    test.each([
        ['mail', 'Escribime a ana@example.com', ['email']],
        ['phone with spaces and dashes', 'Llamá al 011 4444-5555', ['longNumber']],
        ['international phone', 'Mi número es +54 9 11 1234 5678', ['longNumber']],
        ['plain long number', 'DNI 12345678', ['longNumber']]
    ])('detects a %s', (_, text, expected) => {
        expect(lib.findPersonalData(text)).toEqual(expect.arrayContaining(expected))
    })

    test.each(['Lita junta 12 lechugas', 'Ayudá a Capy en 3 pasos: 1, 2 y 3', '', '[["A","-","L"]]'])('does not flag %j', text => {
        expect(lib.findPersonalData(text)).toEqual([])
    })

    test('scanDump says which challenge and field, without repeating the text', () => {
        const details = [
            backendDetail(),
            backendDetail({ sharedId: 'zzz', challenge: { ...backendDetail().challenge, statement: { description: 'Escribime a ana@example.com', clue: 'Llamá al 011 4444-5555' } } })
        ]
        const findings = lib.scanDump(details)
        expect(findings).toEqual([
            { sharedId: 'zzz', field: 'statement.description', finding: 'email' },
            { sharedId: 'zzz', field: 'statement.clue', finding: 'longNumber' }
        ])
        expect(JSON.stringify(findings)).not.toContain('ana@')
    })

    test('a clean set has no findings', () => {
        expect(lib.scanDump([backendDetail()])).toEqual([])
    })
})
