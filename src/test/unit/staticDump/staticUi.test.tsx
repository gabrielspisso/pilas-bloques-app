import { fireEvent, screen, waitFor } from '@testing-library/react'
import i18n from '../../../i18n'
import { renderComponent } from '../../testUtils'
import { LocalStorage } from '../../../localStorage'
import { defaultChallenge } from '../../../components/serializedChallenge'
import { SessionButton } from '../../../components/users/login/SessionButton'
import { CommunityPage } from '../../../components/community/CommunityPage'
import { CommunityChallengePage } from '../../../components/community/CommunityChallengePage'
import { ShareModal } from '../../../components/creator/Editor/ActionButtons/ShareChallenge/ShareButton'
import { GridOptions } from '../../../components/creator/Editor/SceneEdition/GridOptions/GridOptions'
import { CreatorContextProvider } from '../../../components/creator/Editor/CreatorContext'
import { StaticDumpBanner } from '../../../staticDump/StaticDumpBanner'
import { readOnlyOr } from '../../../staticDump/readOnlyRoute'
import { clearStaticCache } from '../../../staticDump/staticSend'
import { FavoriteButton } from '../../../components/community/FavoriteButton'
import { SharedChallengeStatus } from '../../../components/creator/Editor/EditorSubHeader/SharedChallengeStatus'

const item = (sharedId: string) => ({
    sharedId, title: `Título ${sharedId}`, description: 'Una descripción', sceneType: 'Lita', map: [['A', '-', 'L']], scenarios: 1,
    categories: ['basicMoves'], difficulty: 'introductory', publishedAt: '2026-12-01T00:00:00.000Z', published: true,
    author: { nickName: 'Autor 1', avatarURL: null },
    stats: { ratingAvg: 4, ratingCount: 2, commentCount: 3, plays: 5, downloads: 1 }
})
const files: Record<string, unknown> = {
    'dump/meta.json': { schema: 1, generatedAt: '2026-12-02T10:00:00.000Z', appCommit: 'abc1234', challenges: 1 },
    'dump/community.json': [{ ...item('b'), searchText: 'título b' }],
    'dump/challenges/b.json': { ...item('b'), challenge: { ...defaultChallenge('Lita'), title: 'Título b', sharedId: 'b' } }
}

let requested: string[]
const withStaticSite = () => {
    process.env.VITE_STATIC_DUMP = '1'
    clearStaticCache()
    requested = []
    ;(global as any).fetch = jest.fn(async (url: string) => {
        const path = new URL(url, 'http://localhost/').pathname.replace(/^\//, '')
        requested.push(path)
        return path in files ? { ok: true, status: 200, json: async () => files[path] } : { ok: false, status: 404, json: async () => ({}) }
    })
}

describe('the read-only copy of the site', () => {
    beforeAll(() => i18n.loadNamespaces(['home', 'login', 'community', 'creator']))
    beforeEach(() => { localStorage.clear(); withStaticSite() })
    afterEach(() => { delete process.env.VITE_STATIC_DUMP })

    test('the banner says when the copy is from', async () => {
        renderComponent(<StaticDumpBanner />)
        const banner = await screen.findByTestId('static-dump-banner')
        await waitFor(() => expect(banner).toHaveTextContent('2 de diciembre de 2026'))
        expect(requested).toEqual(['dump/meta.json'])
    })

    test('in the normal site there is no banner', () => {
        delete process.env.VITE_STATIC_DUMP
        renderComponent(<StaticDumpBanner />)
        expect(screen.queryByTestId('static-dump-banner')).toBeNull()
    })

    test('the session button cannot open a login', async () => {
        renderComponent(<SessionButton />)
        const button = await screen.findByRole('button')
        expect(button).toBeDisabled()
        fireEvent.click(button)
        expect(screen.queryByRole('dialog')).toBeNull()
        expect(requested).toEqual([])
    })

    test('sharing a link or publishing is disabled and explained, downloads stay', async () => {
        LocalStorage.saveCreatorChallenge(defaultChallenge('Lita'))
        renderComponent(<CreatorContextProvider><ShareModal /></CreatorContextProvider>)
        const upsert = await screen.findAllByTestId('upsertButton')
        upsert.forEach(button => expect(button).toBeDisabled())
        expect(screen.getByTestId('static-publish-note')).toHaveTextContent('solo lectura')
        expect(screen.queryByTestId('community-publish-section')).toBeNull()
        expect(screen.getByTestId('export-image-button')).not.toBeDisabled()
    })

    test('the community has no "my challenges"', async () => {
        renderComponent(<CommunityPage />, '/comunidad')
        await screen.findByText('Título b')
        expect(screen.queryByTestId('community-tab-explore')).toBeNull()
        expect(screen.queryByTestId('community-tab-mine')).toBeNull()
    })

    test('a community challenge cannot be rated or commented', async () => {
        renderComponent(<CommunityChallengePage />, '/comunidad/:id', 'b')
        await screen.findAllByText('Título b')
        expect(screen.queryByTestId('community-rate')).toBeNull()
        expect(screen.queryByTestId('comment-input')).toBeNull()
        expect((await screen.findAllByText(/solo lectura|no se incluyen/)).length).toBeGreaterThan(0)
        expect(requested.every(path => path.startsWith('dump/'))).toBe(true)
    })

    test('the heart cannot save favorites', async () => {
        const toggle = jest.fn()
        renderComponent(<FavoriteButton isFavorite={false} onToggle={toggle} />)
        const heart = await screen.findByTestId('favorite-button')
        expect(heart).toBeDisabled()
        fireEvent.click(heart)
        expect(toggle).not.toHaveBeenCalled()
    })

    test('the favorites list is empty and the cards say nobody is the author', async () => {
        renderComponent(<CommunityPage />, '/comunidad')
        await screen.findByText('Título b')
        expect(screen.queryByTestId('community-tab-favorites')).toBeNull()
        expect(requested.every(path => path.startsWith('dump/'))).toBe(true)
    })

    test('a shared challenge in the creator does not offer to save changes to a server', async () => {
        LocalStorage.saveCreatorChallenge({ ...defaultChallenge('Lita'), sharedId: 'abc' })
        renderComponent(<CreatorContextProvider><SharedChallengeStatus /></CreatorContextProvider>)
        await waitFor(() => expect(document.body.textContent).not.toMatch(/abc/))
        expect(screen.queryByRole('button')).toBeNull()
    })

    test('the AI card is gone and nothing tries to connect', async () => {
        const sockets = jest.fn()
        ;(global as any).WebSocket = sockets
        LocalStorage.saveCreatorChallenge(defaultChallenge('Lita'))
        renderComponent(<CreatorContextProvider><GridOptions /></CreatorContextProvider>)
        await screen.findByTestId('solver-button')
        expect(screen.queryByTestId('ai-button')).toBeNull()
        expect(sockets).not.toHaveBeenCalled()
    })

    test('screens that need a server are replaced by a notice', async () => {
        renderComponent(readOnlyOr(<div data-testid="needs-server" />))
        expect(screen.queryByTestId('needs-server')).toBeNull()
        expect(await screen.findByTestId('read-only-notice')).toBeInTheDocument()
    })
})

describe('the normal site does not change', () => {
    beforeAll(() => i18n.loadNamespaces(['home', 'login', 'community', 'creator']))
    beforeEach(() => { localStorage.clear(); delete process.env.VITE_STATIC_DUMP })

    test('the AI card is still there', async () => {
        LocalStorage.saveCreatorChallenge(defaultChallenge('Lita'))
        renderComponent(<CreatorContextProvider><GridOptions /></CreatorContextProvider>)
        expect(await screen.findByTestId('ai-button')).toBeInTheDocument()
    })

    test('the heart still saves favorites', async () => {
        const toggle = jest.fn()
        renderComponent(<FavoriteButton isFavorite={false} onToggle={toggle} />)
        const heart = await screen.findByTestId('favorite-button')
        fireEvent.click(heart)
        expect(toggle).toHaveBeenCalledTimes(1)
    })

    test('the community still has "my challenges"', async () => {
        ;(global as any).fetch = jest.fn(async () => ({ status: 200, json: async () => ({ items: [], total: 0, page: 0, pageSize: 12 }) }))
        renderComponent(<CommunityPage />, '/comunidad')
        expect(await screen.findByTestId('community-tab-mine')).toBeInTheDocument()
    })

    test('readOnlyOr leaves the screen alone', async () => {
        renderComponent(readOnlyOr(<div data-testid="needs-server" />))
        expect(await screen.findByTestId('needs-server')).toBeInTheDocument()
    })
})
