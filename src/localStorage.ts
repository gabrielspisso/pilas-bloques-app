import { EmberExecutableChallenge } from "./emberCommunication"
import { User } from "./pbApi"
import { LanguageCode } from "./language"
import { SerializedChallenge } from "./components/serializedChallenge"

/** A snapshot of the creator draft, kept so the teacher can go back to it. */
export type CreatorVersion = { savedAt: number, challenge: SerializedChallenge }

export namespace LocalStorage {

    const PB_SELECTED_LOCALE = 'PB_SELECTED_LOCALE'
    const PB_IMPORTED_CHALLENGE = 'PB_IMPORTED_CHALLENGE'
    const PB_USER = 'PB_USER'
    const PB_CREATOR_CHALLENGE = 'PB_CREATOR_CHALLENGE'
    const PB_USE_NIGHT_THEME = 'PB_USE_NIGHT_THEME'
    const PB_USE_SIMPLE_READ = 'PB_USE_SIMPLE_READ'
    const PB_USER_IP = 'PB_USER_IP'
    const PB_MULANG_SUGGESTIONS_ENABLED = 'PB_MULANG_SUGGESTIONS_ENABLED'
    const PB_CREATOR_MODE = 'PB_CREATOR_MODE'
    const PB_CREATOR_VERSIONS = 'PB_CREATOR_VERSIONS'
    const PB_AI_MCP_FOLDER = 'PB_AI_MCP_FOLDER'
    const PB_CREATOR_SYNCED = 'PB_CREATOR_SYNCED'
    const PB_CREATOR_TUTORIAL_DONE = 'PB_CREATOR_TUTORIAL_DONE'

    const remove = (key: string) => { localStorage.removeItem(key) }

    export const getSelectedLocale = (): LanguageCode => _get(PB_SELECTED_LOCALE)
    export const getImportedChallenge = (): EmberExecutableChallenge => _get(PB_IMPORTED_CHALLENGE)
    export const getUser = (): User | null => _get(PB_USER)
    export const getCreatorChallenge = (): SerializedChallenge | null => _get(PB_CREATOR_CHALLENGE)
    export const getIsDarkMode = (): boolean => _get(PB_USE_NIGHT_THEME) || false
    export const getIsSimpleReadMode = (): boolean => _get(PB_USE_SIMPLE_READ) || false
    export const getUserIp = (): string | null => _get(PB_USER_IP)
    export const getMulangSuggestionsEnabled = (): boolean => {
        const val = _get(PB_MULANG_SUGGESTIONS_ENABLED);
        return val === null ? true : val;
    }

    export const getCreatorMode = (): string | null => _get(PB_CREATOR_MODE)
    export const saveCreatorMode = (mode: string) => _save(PB_CREATOR_MODE, mode)
    export const getCreatorVersions = (): CreatorVersion[] => {
        const versions = _get(PB_CREATOR_VERSIONS)
        return Array.isArray(versions) ? versions : []
    }
    export const saveCreatorVersions = (versions: CreatorVersion[]) => _save(PB_CREATOR_VERSIONS, versions)
    /** The sharedId whose draft is known to match the saved challenge; any edit forgets it. */
    export const getCreatorSynced = (): string | null => _get(PB_CREATOR_SYNCED)
    export const saveCreatorSynced = (sharedId: string | null) => _save(PB_CREATOR_SYNCED, sharedId)
    export const getAiMcpFolder = (): string | null => _get(PB_AI_MCP_FOLDER)
    export const saveAiMcpFolder = (folder: string) => _save(PB_AI_MCP_FOLDER, folder)
    export const getCreatorTutorialDone = (): boolean => _get(PB_CREATOR_TUTORIAL_DONE) === true
    export const saveCreatorTutorialDone = () => _save(PB_CREATOR_TUTORIAL_DONE, true)

    export const saveSelectedLocale = (selectedLocale: LanguageCode) => _save(PB_SELECTED_LOCALE, selectedLocale)
    export const saveImportedChallenge = (importedChallenge: EmberExecutableChallenge) => _save(PB_IMPORTED_CHALLENGE, importedChallenge)
    export const saveUser = (user: User | null) => _save(PB_USER, user)
    export const saveCreatorChallenge = (challenge: SerializedChallenge | null) => _save(PB_CREATOR_CHALLENGE, challenge)
    export const saveDarkMode = (darkMode: boolean) => _save(PB_USE_NIGHT_THEME, darkMode)
    export const saveSimpleReadMode = (simpleReadMode: boolean) => _save(PB_USE_SIMPLE_READ, simpleReadMode)
    export const saveUserIp = (userIp: string) => _save(PB_USER_IP, userIp)
    export const saveMulangSuggestionsEnabled = (enabled: boolean) => _save(PB_MULANG_SUGGESTIONS_ENABLED, enabled)

    const _get = (key: string) => _doSafe(key, (storage: Storage) => {
        const value = storage.getItem(key)
        return value && JSON.parse(value)
    })

    const _save = (key: string, data: any = null) => { _doSafe(key, (storage: Storage) => storage.setItem(key, JSON.stringify(data))) }

    const _doSafe = <T>(key: string, fn: (storage: Storage) => T) => {
        try {
            return fn(localStorage)
        } catch (e) {
            console.error("ERROR", e)
            remove(key)
        }
    }
}