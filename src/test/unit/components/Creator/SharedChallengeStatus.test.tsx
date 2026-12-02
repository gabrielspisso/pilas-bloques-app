import { act, fireEvent, screen, waitFor } from "@testing-library/react"
import { useContext } from "react"
import { renderComponent } from "../../../testUtils"
import i18n from "../../../../i18n"
import { LocalStorage } from "../../../../localStorage"
import { PilasBloquesApi, User } from "../../../../pbApi"
import { SerializedChallenge, defaultChallenge } from "../../../../components/serializedChallenge"
import { CreatorContext, CreatorContextProvider } from "../../../../components/creator/Editor/CreatorContext"
import { SharedChallengeStatus } from "../../../../components/creator/Editor/EditorSubHeader/SharedChallengeStatus"

jest.mock("../../../../pbApi", () => ({
    ...jest.requireActual("../../../../pbApi"),
    PilasBloquesApi: { saveChallenge: jest.fn() }
}))

const api = PilasBloquesApi as jest.Mocked<typeof PilasBloquesApi>
const user: User = { id: 'u1', token: 'token', nickName: 'Docente', avatarURL: 'a.png', answeredQuestionIds: [] }
const text = (key: string) => i18n.t(key, { ns: "creator" }) as string

/** A complete challenge, so that the publish requirements do not get in the way. */
const challenge = (extra: Partial<SerializedChallenge> = {}): SerializedChallenge => ({
    ...defaultChallenge("Lita", "Juntá la lechuga", "Mi ensalada"),
    scene: { type: "Lita", maps: [[["A", "L"]]] },
    toolbox: { blocks: ["MoverACasillaDerecha", "AgarrarLechuga"] },
    sharedId: "42",
    ...extra
})

const Edit = () => {
    const { setTitle } = useContext(CreatorContext)
    return <button data-testid="edit" onClick={() => setTitle("Mi ensalada mejorada")}>edit</button>
}

const renderBar = () => renderComponent(<CreatorContextProvider><SharedChallengeStatus /><Edit /></CreatorContextProvider>)
const saveButton = () => screen.getByTestId("shared-save")

describe("Editing a shared challenge", () => {
    beforeAll(() => i18n.loadNamespaces(["creator"]))
    beforeEach(() => {
        jest.clearAllMocks()
        localStorage.clear()
        LocalStorage.saveUser(user)
        LocalStorage.saveCreatorChallenge(challenge())
        api.saveChallenge.mockImplementation(async saved => saved)
    })
    afterEach(() => localStorage.clear())

    test("says nothing for a draft that was never shared", () => {
        LocalStorage.saveCreatorChallenge(challenge({ sharedId: undefined }))

        renderBar()

        expect(screen.queryByTestId("shared-status")).toBeNull()
    })

    test("says that the shared challenge is being edited, and that it is saved when opened from the community", () => {
        LocalStorage.saveCreatorSynced("42")

        renderBar()

        expect(screen.getByTestId("shared-status")).toHaveTextContent(text("editor.shared.editing"))
        expect(screen.getByTestId("shared-state")).toHaveTextContent(text("editor.shared.clean"))
        expect(saveButton()).toBeDisabled()
    })

    test("without knowing it was saved, it warns that there may be unsaved changes", () => {
        renderBar()

        expect(screen.getByTestId("shared-state")).toHaveTextContent(text("editor.shared.dirty"))
        expect(saveButton()).not.toBeDisabled()
    })

    test("an edit leaves unsaved changes, and forgets that it was saved", async () => {
        LocalStorage.saveCreatorSynced("42")
        renderBar()

        fireEvent.click(screen.getByTestId("edit"))

        expect(screen.getByTestId("shared-state")).toHaveTextContent(text("editor.shared.dirty"))
        expect(LocalStorage.getCreatorSynced()).toBeNull()
        expect(saveButton()).not.toBeDisabled()
    })

    test("saving updates the real challenge with the draft, and everything is saved again", async () => {
        LocalStorage.saveCreatorSynced("42")
        renderBar()
        fireEvent.click(screen.getByTestId("edit"))

        fireEvent.click(saveButton())

        await waitFor(() => expect(screen.getByTestId("shared-state")).toHaveTextContent(text("editor.shared.clean")))
        expect(api.saveChallenge).toHaveBeenCalledWith(expect.objectContaining({ sharedId: "42", title: "Mi ensalada mejorada" }))
        expect(LocalStorage.getCreatorSynced()).toBe("42")
        expect(screen.getByText(text("editor.shared.saved"))).toBeInTheDocument()
        expect(saveButton()).toBeDisabled()
    })

    test("a failure keeps the changes as unsaved and says so", async () => {
        api.saveChallenge.mockRejectedValue(new Error("down"))
        renderBar()

        fireEvent.click(saveButton())

        expect(await screen.findByText(text("editor.shared.error"))).toBeInTheDocument()
        expect(screen.getByTestId("shared-state")).toHaveTextContent(text("editor.shared.dirty"))
    })

    test("without a session it cannot save, and says to log in", () => {
        LocalStorage.saveUser(null as any)
        localStorage.removeItem("PB_USER")
        renderBar()

        expect(saveButton()).toBeDisabled()
        expect(screen.getByTestId("shared-status")).toHaveTextContent(text("editor.shared.loginNeeded"))
    })

    test("it does not save a challenge that cannot be published yet", () => {
        LocalStorage.saveCreatorChallenge(challenge({ title: "" }))
        renderBar()

        expect(saveButton()).toBeDisabled()
    })
})
