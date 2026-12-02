import { render, screen } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import { RouterProvider, createMemoryRouter } from 'react-router-dom'
import i18n from '../../../../i18n'
import { ImportedChallengeView } from '../../../../components/ImportedChallengeView'
import { SharedChallengeView } from '../../../../components/creator/SharedChallengeView'
import { defaultChallenge } from '../../../../components/serializedChallenge'

// The real ChallengeView needs Blockly and the pilasweb iframe, which don't run in jsdom.
jest.mock('../../../../components/challengeView/ChallengeView', () => ({
    ChallengeView: ({ fill }: { fill?: boolean }) => <div data-testid="challenge-view" data-fill={String(!!fill)} />
}))
jest.mock('../../../../components/header/Header', () => ({ Header: () => <header data-testid="header" /> }))

const challenge = defaultChallenge('Lita', 'enunciado', 'Un título')

// Header and challenge share one window: if the challenge took a whole window by itself, the page would
// be a header taller than the window and show a scrollbar.
const expectOneWindowHigh = () => {
    const header = screen.getByTestId('header')
    const view = screen.getByTestId('challenge-view')
    expect(view.parentElement).toBe(header.parentElement)
    expect(header.parentElement).toHaveStyle({ height: '100%' })
    expect(view).toHaveAttribute('data-fill', 'true')
}

describe('Pages with a header above a challenge', () => {
    beforeAll(() => i18n.loadNamespaces(['creator']))

    test('a shared challenge and its header are one window high', async () => {
        const router = createMemoryRouter([{ path: '/desafio/guardado/:id', element: <SharedChallengeView />, loader: () => challenge }], { initialEntries: ['/desafio/guardado/1'] })
        render(<I18nextProvider i18n={i18n}><RouterProvider router={router} /></I18nextProvider>)

        await screen.findByTestId('challenge-view')
        expectOneWindowHigh()
    })

    test('an imported challenge and its header are one window high', async () => {
        const router = createMemoryRouter([{ path: '/desafioImportado', element: <ImportedChallengeView /> }], { initialEntries: [{ pathname: '/desafioImportado', state: challenge }] })
        render(<I18nextProvider i18n={i18n}><RouterProvider router={router} /></I18nextProvider>)

        await screen.findByTestId('challenge-view')
        expectOneWindowHigh()
    })
})
