import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { I18nextProvider } from 'react-i18next'
import { render } from '@testing-library/react'
import i18n from '../../../../i18n'
import { CommunityPage } from '../../../../components/community/CommunityPage'
import { CommunityChallengePage } from '../../../../components/community/CommunityChallengePage'
import { PublishDialog } from '../../../../components/community/PublishDialog'
import { CommunityPublishSection } from '../../../../components/community/CommunityPublishSection'
import { BoardThumbnail } from '../../../../components/community/BoardThumbnail'
import { remixOf, suggestedCategories } from '../../../../components/community/community'
import { LocalStorage } from '../../../../localStorage'
import { ApiError, CommunityChallengeDetail, CommunityChallengeSummary, PilasBloquesApi, User } from '../../../../pbApi'
import { SerializedChallenge } from '../../../../components/serializedChallenge'

jest.mock('../../../../pbApi', () => {
    const actual = jest.requireActual('../../../../pbApi')
    return {
        ...actual,
        PilasBloquesApi: {
            communityChallenges: jest.fn(),
            communityChallenge: jest.fn(),
            myCommunityChallenges: jest.fn(),
            publishChallenge: jest.fn(),
            unpublishChallenge: jest.fn(),
            rateChallenge: jest.fn(),
            challengeComments: jest.fn(),
            commentChallenge: jest.fn(),
            deleteComment: jest.fn(),
            countChallengeUse: jest.fn(),
            getSharedChallenge: jest.fn(),
            saveChallenge: jest.fn(),
            login: jest.fn()
        }
    }
})

const api = PilasBloquesApi as jest.Mocked<typeof PilasBloquesApi>

const user: User = { id: 'u1', token: 'token', nickName: 'Docente', avatarURL: 'a.png', answeredQuestionIds: [] }

const challenge: SerializedChallenge = {
    fileVersion: 1,
    title: 'Ensalada de tomates',
    statement: { description: 'Ayudá a **Lita**', clue: 'Usá repetir' },
    scene: { type: 'Lita', maps: [[['A', 'L&T'], ['-', 'E']]] },
    toolbox: { blocks: ['MoverACasillaDerecha', 'Repetir', 'AgarrarLechuga'] },
    sharedId: '42'
}

const summary = (overrides: Partial<CommunityChallengeSummary> = {}): CommunityChallengeSummary => ({
    sharedId: '42', title: 'Ensalada de tomates', description: 'Ayudá a Lita', sceneType: 'Lita',
    map: [['A', 'L&T'], ['-', 'E']], scenarios: 1, categories: ['basicMoves', 'repetitions'], difficulty: 'introductory',
    publishedAt: '2026-11-30T12:00:00.000Z', published: true, isFavorite: false, isMine: false, author: { nickName: 'Profe Ana', avatarURL: null },
    stats: { ratingAvg: 4.5, ratingCount: 2, commentCount: 1, favoriteCount: 0, plays: 7, downloads: 3 },
    ...overrides
})

const detail = (overrides: Partial<CommunityChallengeDetail> = {}): CommunityChallengeDetail =>
    ({ ...summary(), challenge, isOwner: false, myRating: null, ...overrides })

/** Shows the current location, to check navigation. */
const Location = () => { const location = useLocation(); return <div data-testid="location">{location.pathname + location.search}</div> }

const renderAt = (path: string, element: JSX.Element, routePath: string) => render(
    <MemoryRouter initialEntries={[path]}>
        <I18nextProvider i18n={i18n}>
            <Routes>
                <Route path={routePath} element={element} />
                <Route path="*" element={<div>other page</div>} />
            </Routes>
            <Location />
        </I18nextProvider>
    </MemoryRouter>)

beforeEach(() => {
    jest.clearAllMocks()
    localStorage.clear()
    api.challengeComments.mockResolvedValue([])
    api.countChallengeUse.mockResolvedValue(undefined)
})

describe('Community helpers', () => {
    test('suggests categories from the blocks of the toolbox', () => {
        expect(suggestedCategories(challenge)).toEqual(['basicMoves', 'repetitions'])
        expect(suggestedCategories({ toolbox: { blocks: [] } })).toEqual([])
        expect(suggestedCategories(null)).toEqual([])
    })

    test('a remix is the same challenge without the link of the original', () => {
        const copy = remixOf(challenge)
        expect(copy).not.toHaveProperty('sharedId')
        expect(copy.title).toBe(challenge.title)
    })

    test('the board thumbnail draws every cell and every object of a cell', () => {
        render(<BoardThumbnail sceneType="Lita" map={[['A', 'L&T'], ['-', 'E']]} label="tablero" />)
        const board = screen.getByRole('img', { name: 'tablero' })
        expect(board.children).toHaveLength(4)
        const sources = Array.from(board.querySelectorAll('img')).map(img => img.getAttribute('src'))
        expect(sources).toEqual(['imagenes/sceneImages/Lita/A.png', 'imagenes/sceneImages/Lita/L.png', 'imagenes/sceneImages/Lita/T.png', 'imagenes/sceneImages/Lita/E.png'])
    })
})

describe('Community page', () => {
    test('lists the published challenges with their author, difficulty and rating', async () => {
        api.communityChallenges.mockResolvedValue({ items: [summary()], total: 1, page: 0, pageSize: 12 })
        renderAt('/comunidad', <CommunityPage />, '/comunidad')

        const card = await screen.findByTestId('community-card')
        expect(within(card).getByText('Ensalada de tomates')).toBeInTheDocument()
        expect(within(card).getByText(/por Profe Ana/)).toBeInTheDocument()
        expect(within(card).getByText('Introductorio')).toBeInTheDocument()
        expect(within(card).getByText('Repeticiones')).toBeInTheDocument()
        expect(within(card).getByText('4.5 de 5 (2)')).toBeInTheDocument()
        expect(within(card).getByRole('link')).toHaveAttribute('href', '/comunidad/42')
        expect(api.communityChallenges).toHaveBeenCalledWith(expect.objectContaining({ sort: 'relevance', period: 'all', page: 0 }))
    })

    test('the filters and the search go to the server and to the address', async () => {
        api.communityChallenges.mockResolvedValue({ items: [], total: 0, page: 0, pageSize: 12 })
        renderAt('/comunidad?difficulty=advanced&sort=rating', <CommunityPage />, '/comunidad')

        await waitFor(() => expect(api.communityChallenges).toHaveBeenLastCalledWith(expect.objectContaining({ difficulty: 'advanced', sort: 'rating' })))
        expect(await screen.findByText('No hay desafíos que coincidan con la búsqueda.')).toBeInTheDocument()

        fireEvent.change(await screen.findByTestId('community-search'), { target: { value: 'tomate' } })
        await waitFor(() => expect(api.communityChallenges).toHaveBeenLastCalledWith(expect.objectContaining({ q: 'tomate', difficulty: 'advanced' })), { timeout: 2000 })
        expect(screen.getByTestId('location').textContent).toContain('q=tomate')
    })

    test('an empty community invites to publish, and a failure can be retried', async () => {
        api.communityChallenges.mockRejectedValueOnce(new Error('offline')).mockResolvedValue({ items: [], total: 0, page: 0, pageSize: 12 })
        renderAt('/comunidad', <CommunityPage />, '/comunidad')

        fireEvent.click(await screen.findByText('Reintentar'))
        expect(await screen.findByText('Todavía nadie publicó desafíos. Creá uno y estrená la comunidad.')).toBeInTheDocument()
    })

    test('"My challenges" asks to log in, and then shows published and unpublished ones', async () => {
        api.myCommunityChallenges.mockResolvedValue({ items: [summary(), summary({ sharedId: '7', title: 'Borrador', published: false, categories: [], difficulty: null })] })
        renderAt('/comunidad?tab=mine', <CommunityPage />, '/comunidad')
        expect(await screen.findByText('Iniciá sesión para ver los desafíos que compartiste.')).toBeInTheDocument()

        LocalStorage.saveUser(user)
        renderAt('/comunidad?tab=mine', <CommunityPage />, '/comunidad')
        const cards = await screen.findAllByTestId('community-card')
        expect(cards).toHaveLength(2)
        expect(within(cards[0]).getByText('Publicado')).toBeInTheDocument()
        expect(within(cards[1]).getByText('Sin publicar')).toBeInTheDocument()
        expect(within(cards[1]).getByTestId('mine-publish')).toHaveTextContent('Publicar en la comunidad')
    })
})

describe('Challenge detail', () => {
    test('shows the challenge and its comments; playing counts and opens the shared challenge', async () => {
        api.communityChallenge.mockResolvedValue(detail())
        api.challengeComments.mockResolvedValue([{ id: 'c1', text: 'Muy bueno', createdAt: '2026-11-30T12:00:00.000Z', author: { nickName: 'Profe Juan', avatarURL: null }, canDelete: false }])
        renderAt('/comunidad/42', <CommunityChallengePage />, '/comunidad/:id')

        expect(await screen.findByRole('heading', { name: 'Ensalada de tomates' })).toBeInTheDocument()
        expect(screen.getByText('Ayudá a **Lita**')).toBeInTheDocument() // react-markdown is mocked in tests
        expect(await screen.findByText('Muy bueno')).toBeInTheDocument()
        expect(screen.getByText('Iniciá sesión para calificar y comentar.')).toBeInTheDocument()
        expect(screen.queryByTestId('comment-input')).not.toBeInTheDocument()

        fireEvent.click(screen.getByTestId('community-play'))
        expect(api.countChallengeUse).toHaveBeenCalledWith('42', 'plays')
        expect(screen.getByTestId('location')).toHaveTextContent('/desafio/guardado/42')
    })

    test('a logged in teacher rates and comments', async () => {
        LocalStorage.saveUser(user)
        api.communityChallenge.mockResolvedValue(detail())
        api.rateChallenge.mockResolvedValue({ ratingAvg: 4.67, ratingCount: 3, myRating: 5 })
        api.commentChallenge.mockResolvedValue({ id: 'c2', text: 'Lo usé en clase', createdAt: '2026-12-01T12:00:00.000Z', author: { nickName: 'Docente', avatarURL: null }, canDelete: true })
        renderAt('/comunidad/42', <CommunityChallengePage />, '/comunidad/:id')

        const rating = await screen.findByTestId('community-rate')
        fireEvent.click(within(rating).getByLabelText('5 Stars'))
        await waitFor(() => expect(api.rateChallenge).toHaveBeenCalledWith('42', 5))
        expect(await screen.findByText('4.7 de 5 (3)')).toBeInTheDocument()

        fireEvent.change(screen.getByTestId('comment-input'), { target: { value: 'Lo usé en clase' } })
        fireEvent.click(screen.getByTestId('comment-send'))
        // (The text box keeps a hidden copy of its value, so look for the published comment itself.)
        const comment = await screen.findByTestId('comment')
        expect(within(comment).getByText('Lo usé en clase')).toBeInTheDocument()
        expect(api.commentChallenge).toHaveBeenCalledWith('42', 'Lo usé en clase')
        expect(within(comment).getByRole('button', { name: 'Borrar comentario' })).toBeInTheDocument()
    })

    test('the author cannot rate, but can manage the publication', async () => {
        LocalStorage.saveUser(user)
        api.communityChallenge.mockResolvedValue(detail({ isOwner: true }))
        renderAt('/comunidad/42', <CommunityChallengePage />, '/comunidad/:id')
        expect(await screen.findByText('Es tu desafío: lo califican otros docentes.')).toBeInTheDocument()
        expect(screen.queryByTestId('community-rate')).not.toBeInTheDocument()
        expect(screen.getByTestId('community-manage')).toBeInTheDocument()
    })

    test('opening a copy in the creator drops the link and asks before replacing a draft', async () => {
        api.communityChallenge.mockResolvedValue(detail())
        LocalStorage.saveCreatorChallenge({ ...challenge, title: 'Mi borrador', sharedId: undefined })
        renderAt('/comunidad/42', <CommunityChallengePage />, '/comunidad/:id')

        fireEvent.click(await screen.findByTestId('community-remix'))
        expect(LocalStorage.getCreatorChallenge()!.title).toBe('Mi borrador')
        fireEvent.click(await screen.findByTestId('community-remix-confirm'))
        expect(LocalStorage.getCreatorChallenge()).toMatchObject({ title: 'Ensalada de tomates' })
        expect(LocalStorage.getCreatorChallenge()).not.toHaveProperty('sharedId')
        expect(screen.getByTestId('location')).toHaveTextContent('/creador/editar')
    })

    test('says so when the challenge is not published', async () => {
        api.communityChallenge.mockRejectedValue(new ApiError(404, 'not found'))
        renderAt('/comunidad/99', <CommunityChallengePage />, '/comunidad/:id')
        expect(await screen.findByText('Este desafío no existe o ya no está publicado.')).toBeInTheDocument()
    })
})

describe('Publishing', () => {
    test('starts with the suggested categories, saves first and publishes', async () => {
        const order: string[] = []
        const beforePublish = jest.fn(async () => { order.push('save') })
        api.publishChallenge.mockImplementation(async (_id, publication) => { order.push('publish'); return { ...publication, publishedAt: 'now' } })
        const onChange = jest.fn()
        renderAt('/', <PublishDialog open onClose={() => { }} sharedId="42" current={null} suggested={['repetitions']} beforePublish={beforePublish} onChange={onChange} />, '/')

        expect(await screen.findByTestId('publish-category-repetitions')).toBeChecked()
        fireEvent.click(screen.getByTestId('publish-category-sensors'))
        fireEvent.click(screen.getByTestId('publish-difficulty-advanced'))
        fireEvent.click(screen.getByTestId('publish-confirm'))

        await waitFor(() => expect(onChange).toHaveBeenCalledWith({ categories: ['repetitions', 'sensors'], difficulty: 'advanced' }))
        expect(api.publishChallenge).toHaveBeenCalledWith('42', { categories: ['repetitions', 'sensors'], difficulty: 'advanced' })
        expect(order).toEqual(['save', 'publish'])
    })

    test('needs at least one category; a published challenge can be unpublished', async () => {
        api.unpublishChallenge.mockResolvedValue(undefined)
        const onChange = jest.fn()
        renderAt('/', <PublishDialog open onClose={() => { }} sharedId="42" current={{ categories: ['values'], difficulty: 'intermediate' }} onChange={onChange} />, '/')

        fireEvent.click(await screen.findByTestId('publish-category-values'))
        expect(screen.getByTestId('publish-confirm')).toBeDisabled()
        fireEvent.click(screen.getByTestId('unpublish-button'))
        await waitFor(() => expect(onChange).toHaveBeenCalledWith(null))
    })

    test('shows the error and keeps the dialog when publishing fails', async () => {
        api.publishChallenge.mockRejectedValue(new Error('offline'))
        const onClose = jest.fn()
        renderAt('/', <PublishDialog open onClose={onClose} sharedId="42" current={null} suggested={['values']} onChange={() => { }} />, '/')
        fireEvent.click(await screen.findByTestId('publish-confirm'))
        expect(await screen.findByText('No se pudo publicar. Probá de nuevo.')).toBeInTheDocument()
        expect(onClose).not.toHaveBeenCalled()
    })

    test('the share dialog section shows the state of the publication', async () => {
        await act(async () => { renderAt('/', <CommunityPublishSection sharedId="42" />, '/') })
        expect(screen.getByTestId('community-publish-hint')).toBeInTheDocument()

        LocalStorage.saveUser(user)
        api.myCommunityChallenges.mockResolvedValue({ items: [summary()] })
        renderAt('/', <CommunityPublishSection sharedId="42" />, '/')
        expect(await screen.findByText('Publicado en la comunidad')).toBeInTheDocument()
        expect(screen.getByTestId('community-publish-open')).toHaveTextContent('Publicación')
    })
})
