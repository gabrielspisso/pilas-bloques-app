import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { I18nextProvider } from 'react-i18next'
import i18n from '../../../../i18n'
import { CommunityPage } from '../../../../components/community/CommunityPage'
import { CommunityChallengePage } from '../../../../components/community/CommunityChallengePage'
import { LocalStorage } from '../../../../localStorage'
import { CommunityChallengeDetail, CommunityChallengeSummary, PilasBloquesApi, User } from '../../../../pbApi'
import { SerializedChallenge } from '../../../../components/serializedChallenge'

jest.mock('../../../../pbApi', () => {
    const actual = jest.requireActual('../../../../pbApi')
    return {
        ...actual,
        PilasBloquesApi: {
            communityChallenges: jest.fn(),
            communityChallenge: jest.fn(),
            myCommunityChallenges: jest.fn(),
            favoriteChallenges: jest.fn(),
            favoriteChallenge: jest.fn(),
            unfavoriteChallenge: jest.fn(),
            challengeComments: jest.fn(),
            countChallengeUse: jest.fn(),
            getSharedChallenge: jest.fn(),
            login: jest.fn()
        }
    }
})

const api = PilasBloquesApi as jest.Mocked<typeof PilasBloquesApi>
const user: User = { id: 'u1', token: 'token', nickName: 'Docente', avatarURL: 'a.png', answeredQuestionIds: [] }

const challenge: SerializedChallenge = {
    fileVersion: 1, title: 'Ensalada de tomates', statement: { description: 'Ayudá a **Lita**' },
    scene: { type: 'Lita', maps: [[['A', 'L&T'], ['-', 'E']]] }, toolbox: { blocks: ['MoverACasillaDerecha'] }, sharedId: '42'
}

const summary = (overrides: Partial<CommunityChallengeSummary> = {}): CommunityChallengeSummary => ({
    sharedId: '42', title: 'Ensalada de tomates', description: 'Ayudá a Lita', sceneType: 'Lita',
    map: [['A', 'L&T'], ['-', 'E']], scenarios: 1, categories: ['basicMoves'], difficulty: 'introductory',
    publishedAt: '2026-11-30T12:00:00.000Z', published: true, isFavorite: false, isMine: false, author: { nickName: 'Profe Ana', avatarURL: null },
    stats: { ratingAvg: 4.5, ratingCount: 2, commentCount: 1, favoriteCount: 3, plays: 7, downloads: 3 },
    ...overrides
})
const page = (items: CommunityChallengeSummary[], extra = {}) => ({ items, total: items.length, page: 0, pageSize: 12, ...extra })
const detail = (overrides: Partial<CommunityChallengeDetail> = {}): CommunityChallengeDetail =>
    ({ ...summary(), challenge, isOwner: false, myRating: null, ...overrides })

const Location = () => { const location = useLocation(); return <div data-testid="location">{location.pathname + location.search}</div> }
const renderAt = (path: string, element: JSX.Element, routePath: string) => render(
    <MemoryRouter initialEntries={[path]}>
        <I18nextProvider i18n={i18n}>
            <Routes><Route path={routePath} element={element} /></Routes>
            <Location />
        </I18nextProvider>
    </MemoryRouter>)
const renderCommunity = (query = '') => renderAt(`/comunidad${query}`, <CommunityPage />, '/comunidad')
const lastQuery = () => api.communityChallenges.mock.calls[api.communityChallenges.mock.calls.length - 1][0]
const location = () => screen.getByTestId('location').textContent
const text = (key: string, values: object = {}) => i18n.t(key, { ns: 'community', ...values }) as string

const logIn = () => LocalStorage.saveUser(user)

beforeAll(() => i18n.loadNamespaces(['community', 'home']))
beforeEach(() => {
    jest.clearAllMocks()
    localStorage.clear()
    api.communityChallenges.mockResolvedValue(page([summary()]))
    api.challengeComments.mockResolvedValue([])
    api.countChallengeUse.mockResolvedValue(undefined)
})

describe('Explore: period', () => {
    test('has the tabs Annual, Monthly and All time, and starts with all time', async () => {
        renderCommunity()

        await screen.findByTestId('community-card')
        const tabs = within(screen.getByRole('tablist', { name: text('periods.label') })).getAllByRole('tab')
        expect(tabs.map(tab => tab.textContent)).toEqual([text('periods.year'), text('periods.month'), text('periods.all')])
        expect(screen.getByTestId('community-period-all')).toHaveAttribute('aria-selected', 'true')
        expect(lastQuery()).toMatchObject({ period: 'all', sort: 'relevance' })
    })

    test.each([['year'], ['month']])('choosing %s asks for that period and keeps it in the address', async period => {
        renderCommunity()
        await screen.findByTestId('community-card')

        fireEvent.click(screen.getByTestId(`community-period-${period}`))

        await waitFor(() => expect(lastQuery()).toMatchObject({ period }))
        expect(location()).toContain(`period=${period}`)
        expect(screen.getByTestId(`community-period-${period}`)).toHaveAttribute('aria-selected', 'true')
    })

    test('going back to all time clears it from the address', async () => {
        renderCommunity('?period=month')
        await screen.findByTestId('community-card')

        fireEvent.click(screen.getByTestId('community-period-all'))

        await waitFor(() => expect(lastQuery()).toMatchObject({ period: 'all' }))
        expect(location()).not.toContain('period')
    })

    test('opens on the period of the address, and ignores an unknown one', async () => {
        renderCommunity('?period=year')
        await screen.findByTestId('community-card')
        expect(lastQuery()).toMatchObject({ period: 'year' })

        renderCommunity('?period=decade')
        await waitFor(() => expect(lastQuery()).toMatchObject({ period: 'all' }))
    })

    test('an empty period offers to look at all time', async () => {
        api.communityChallenges.mockImplementation(async query => query.period === 'month' ? page([]) : page([summary()]))
        renderCommunity('?period=month')

        expect(await screen.findByText(text('periodEmpty'))).toBeInTheDocument()
        fireEvent.click(screen.getByTestId('community-period-empty-action'))

        expect(await screen.findByTestId('community-card')).toBeInTheDocument()
        expect(lastQuery()).toMatchObject({ period: 'all' })
    })

    test('clearing the filters keeps the period and the order', async () => {
        renderCommunity('?period=year&sort=oldest&difficulty=advanced')
        await screen.findByTestId('community-card')

        fireEvent.click(screen.getByText(text('filters.clear')))

        await waitFor(() => expect(lastQuery()).toMatchObject({ period: 'year', sort: 'oldest', difficulty: '' }))
    })
})

describe('Explore: order', () => {
    const openSort = () => fireEvent.mouseDown(within(screen.getByTestId('community-filter-sort').parentElement!).getByRole('button'))

    test('offers relevance, newest, oldest and best rated, and starts with relevance', async () => {
        renderCommunity()
        await screen.findByTestId('community-card')

        openSort()

        const options = within(screen.getByRole('listbox')).getAllByRole('option')
        expect(options.map(option => option.textContent)).toEqual([text('sorts.relevance'), text('sorts.recent'), text('sorts.oldest'), text('sorts.rating')])
        expect(options[0]).toHaveAttribute('aria-selected', 'true')
    })

    test('choosing an order asks for it and keeps it in the address', async () => {
        renderCommunity()
        await screen.findByTestId('community-card')

        openSort()
        fireEvent.click(within(screen.getByRole('listbox')).getByText(text('sorts.oldest')))

        await waitFor(() => expect(lastQuery()).toMatchObject({ sort: 'oldest' }))
        expect(location()).toContain('sort=oldest')
    })

    test('an old address with the order "popular" still works, as relevance', async () => {
        renderCommunity('?sort=popular')
        await screen.findByTestId('community-card')
        expect(lastQuery()).toMatchObject({ sort: 'relevance' })
    })
})

describe('Favorites', () => {
    test('the heart of a card marks it and shows the new count', async () => {
        logIn()
        api.favoriteChallenge.mockResolvedValue({ isFavorite: true, favoriteCount: 4 })
        renderCommunity()
        const heart = await screen.findByTestId('favorite-button')
        expect(heart).toHaveAttribute('aria-pressed', 'false')
        expect(heart).toHaveAccessibleName(text('favorites.add'))

        fireEvent.click(heart)

        await waitFor(() => expect(heart).toHaveAttribute('aria-pressed', 'true'))
        expect(api.favoriteChallenge).toHaveBeenCalledWith('42')
        expect(heart).toHaveAccessibleName(text('favorites.remove'))
        expect(screen.getByTestId('community-card')).toHaveTextContent(text('favorites.count', { count: 4 }))
    })

    test('the heart of a favorite unmarks it', async () => {
        logIn()
        api.communityChallenges.mockResolvedValue(page([summary({ isFavorite: true })]))
        api.unfavoriteChallenge.mockResolvedValue({ isFavorite: false, favoriteCount: 2 })
        renderCommunity()

        fireEvent.click(await screen.findByTestId('favorite-button'))

        await waitFor(() => expect(screen.getByTestId('favorite-button')).toHaveAttribute('aria-pressed', 'false'))
        expect(api.unfavoriteChallenge).toHaveBeenCalledWith('42')
    })

    test('without a session the heart asks to log in and marks nothing', async () => {
        renderCommunity()

        fireEvent.click(await screen.findByTestId('favorite-button'))

        expect(api.favoriteChallenge).not.toHaveBeenCalled()
        expect(await screen.findByRole('dialog')).toBeInTheDocument()
    })

    test('a failure leaves the heart as it was and says so', async () => {
        logIn()
        api.favoriteChallenge.mockRejectedValue(new Error('down'))
        renderCommunity()

        fireEvent.click(await screen.findByTestId('favorite-button'))

        expect(await screen.findByText(text('favorites.error'))).toBeInTheDocument()
        expect(screen.getByTestId('favorite-button')).toHaveAttribute('aria-pressed', 'false')
    })

    test('the Favorites tab lists them, and unmarking removes the card', async () => {
        logIn()
        api.favoriteChallenges.mockResolvedValue(page([summary({ isFavorite: true }), summary({ sharedId: '43', title: 'Otro', isFavorite: true })]))
        api.unfavoriteChallenge.mockResolvedValue({ isFavorite: false, favoriteCount: 0 })
        renderCommunity('?tab=favorites')

        expect(await screen.findAllByTestId('community-card')).toHaveLength(2)
        expect(api.favoriteChallenges).toHaveBeenCalledWith(0, 12)

        fireEvent.click(screen.getAllByTestId('favorite-button')[0])

        await waitFor(() => expect(screen.getAllByTestId('community-card')).toHaveLength(1))
        expect(screen.queryByText('Ensalada de tomates')).toBeNull()
    })

    test('the main tabs are Explore, Favorites and My challenges', async () => {
        renderCommunity()
        await screen.findByTestId('community-card')

        expect(within(screen.getByRole('tablist', { name: text('tabs.label') })).getAllByRole('tab').map(tab => tab.textContent))
            .toEqual([text('tabs.explore'), text('tabs.favorites'), text('tabs.mine')])

        fireEvent.click(screen.getByTestId('community-tab-favorites'))
        await waitFor(() => expect(location()).toContain('tab=favorites'))
    })

    test('an empty list explains how to add one', async () => {
        logIn()
        api.favoriteChallenges.mockResolvedValue(page([]))
        renderCommunity('?tab=favorites')

        expect(await screen.findByText(text('favorites.empty'))).toBeInTheDocument()
    })

    test('without a session, the tab asks to log in', async () => {
        renderCommunity('?tab=favorites')

        expect(await screen.findByText(text('favorites.loginTitle'))).toBeInTheDocument()
        expect(api.favoriteChallenges).not.toHaveBeenCalled()
    })

    test('the list is paginated', async () => {
        logIn()
        api.favoriteChallenges.mockResolvedValue(page([summary()], { total: 30 }))
        renderCommunity('?tab=favorites')
        await screen.findByTestId('community-card')

        fireEvent.click(screen.getByRole('button', { name: /go to page 2|ir a la página 2|2/i }))

        await waitFor(() => expect(api.favoriteChallenges).toHaveBeenLastCalledWith(1, 12))
    })

    test('the detail has the heart too, with the count', async () => {
        logIn()
        api.communityChallenge.mockResolvedValue(detail())
        api.favoriteChallenge.mockResolvedValue({ isFavorite: true, favoriteCount: 4 })
        renderAt('/comunidad/42', <CommunityChallengePage />, '/comunidad/:id')

        const heart = await screen.findByTestId('favorite-button')
        fireEvent.click(heart)

        await waitFor(() => expect(heart).toHaveAttribute('aria-pressed', 'true'))
        expect(screen.getByText(new RegExp(text('favorites.count', { count: 4 })))).toBeInTheDocument()
    })
})


describe('Own challenges', () => {
    const mine = () => summary({ isMine: true })
    /** What the server sends for a shared challenge: the file plus fields that only the server uses. */
    const stored = { ...challenge, _id: 'mongo-id', user: 'u1', publication: { difficulty: 'introductory' }, community: { plays: 7 } }
    const draft = () => LocalStorage.getCreatorChallenge()

    beforeEach(() => {
        logIn()
        api.communityChallenges.mockResolvedValue(page([mine(), summary({ sharedId: '43', title: 'De otra persona' })]))
        api.getSharedChallenge.mockResolvedValue(stored as any)
    })

    test('only my cards say so and offer the pencil', async () => {
        renderCommunity()

        const cards = await screen.findAllByTestId('community-card')
        expect(within(cards[0]).getByText(text('mine.yours'))).toBeInTheDocument()
        expect(within(cards[0]).getByRole('button', { name: text('edit.tooltip') })).toBeInTheDocument()
        expect(within(cards[1]).queryByText(text('mine.yours'))).toBeNull()
        expect(within(cards[1]).queryByRole('button', { name: text('edit.tooltip') })).toBeNull()
    })

    test('the pencil opens it in the creator to edit the same challenge, without the server fields', async () => {
        renderCommunity()

        fireEvent.click(await screen.findByRole('button', { name: text('edit.tooltip') }))

        await waitFor(() => expect(location()).toBe('/creador/editar'))
        expect(api.getSharedChallenge).toHaveBeenCalledWith('42')
        expect(draft()).toEqual(challenge)
        expect(draft()).toHaveProperty('sharedId', '42')
        // The creator can tell that nothing was edited yet: it matches the saved challenge.
        expect(LocalStorage.getCreatorSynced()).toBe('42')
    })

    test('with another draft in the creator it asks before replacing it', async () => {
        LocalStorage.saveCreatorChallenge({ ...challenge, sharedId: undefined, title: 'Borrador' })
        renderCommunity()

        fireEvent.click(await screen.findByRole('button', { name: text('edit.tooltip') }))
        expect(await screen.findByText(text('edit.confirm'))).toBeInTheDocument()
        expect(draft()!.title).toBe('Borrador')

        fireEvent.click(screen.getByText(text('edit.cancel')))
        await waitFor(() => expect(screen.queryByText(text('edit.confirm'))).toBeNull())
        expect(draft()!.title).toBe('Borrador')
        expect(location()).toBe('/comunidad')

        fireEvent.click(screen.getByRole('button', { name: text('edit.tooltip') }))
        fireEvent.click(await screen.findByTestId('edit-replace'))
        await waitFor(() => expect(location()).toBe('/creador/editar'))
        expect(draft()!.title).toBe('Ensalada de tomates')
    })

    test('if that challenge is already the draft, it does not ask', async () => {
        LocalStorage.saveCreatorChallenge({ ...challenge, title: 'Editado a medias' })
        renderCommunity()

        fireEvent.click(await screen.findByRole('button', { name: text('edit.tooltip') }))

        await waitFor(() => expect(location()).toBe('/creador/editar'))
        expect(screen.queryByText(text('edit.confirm'))).toBeNull()
    })

    test('a failure says so and keeps the draft', async () => {
        LocalStorage.saveCreatorChallenge({ ...challenge, title: 'Borrador', sharedId: undefined })
        api.getSharedChallenge.mockRejectedValue(new Error('down'))
        renderCommunity()

        fireEvent.click(await screen.findByRole('button', { name: text('edit.tooltip') }))

        expect(await screen.findByText(text('edit.error'))).toBeInTheDocument()
        expect(draft()!.title).toBe('Borrador')
    })

    test('"My challenges" has the pencil on each one, published or not', async () => {
        api.myCommunityChallenges.mockResolvedValue({ items: [mine(), summary({ sharedId: '44', title: 'Sin publicar', published: false, isMine: true })] })
        renderCommunity('?tab=mine')

        expect(await screen.findAllByRole('button', { name: text('edit.tooltip') })).toHaveLength(2)
    })

    test('the favorites tab marks mine as well', async () => {
        api.favoriteChallenges.mockResolvedValue(page([summary({ isMine: true, isFavorite: true })]))
        renderCommunity('?tab=favorites')

        expect(await screen.findByText(text('mine.yours'))).toBeInTheDocument()
    })

    test('the detail has an Edit button only for the author', async () => {
        api.communityChallenge.mockResolvedValue(detail({ isOwner: true, isMine: true }))
        const view = renderAt('/comunidad/42', <CommunityChallengePage />, '/comunidad/:id')
        fireEvent.click(await screen.findByTestId('community-edit'))
        await waitFor(() => expect(location()).toBe('/creador/editar'))
        expect(draft()).toHaveProperty('sharedId', '42')
        view.unmount()

        api.communityChallenge.mockResolvedValue(detail({ isOwner: false }))
        renderAt('/comunidad/42', <CommunityChallengePage />, '/comunidad/:id')
        await screen.findByTestId('favorite-button')
        expect(screen.queryByTestId('community-edit')).toBeNull()
    })
})
