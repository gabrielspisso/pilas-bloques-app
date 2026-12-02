import { CommunityCategory, CommunityDifficulty, CommunityPeriod, CommunitySort, PilasBloquesApi } from "../../pbApi"
import { LocalStorage } from "../../localStorage"
import { getBlockFromId } from "../blockly/blocks"
import { SerializedChallenge } from "../serializedChallenge"

export const COMMUNITY_PATH = '/comunidad'
export const communityChallengePath = (sharedId: string) => `${COMMUNITY_PATH}/${sharedId}`
export const sharedChallengePath = (sharedId: string) => `/desafio/guardado/${sharedId}`

/** Same six concepts and three difficulties as the 2019 community. Translated under "categories.*" and "difficulties.*". */
export const CATEGORIES: CommunityCategory[] = ['basicMoves', 'procedures', 'repetitions', 'alternatives', 'sensors', 'values']
export const DIFFICULTIES: CommunityDifficulty[] = ['introductory', 'intermediate', 'advanced']
/** Orders offered to the user. The first is the default. The server also understands 'popular'. */
export const SORTS: CommunitySort[] = ['relevance', 'recent', 'oldest', 'rating']
export const DEFAULT_SORT: CommunitySort = 'relevance'
/** In the order of the tabs. */
export const PERIODS: CommunityPeriod[] = ['year', 'month', 'all']
export const DEFAULT_PERIOD: CommunityPeriod = 'all'
/** Characters the creator offers. */
export const SCENES = ['Lita', 'Duba', 'Chuy', 'Manic', 'Capy', 'Yvoty']

const CATEGORY_BY_BLOCK_CATEGORY: Record<string, CommunityCategory> = {
    primitives: 'basicMoves',
    myprocedures: 'procedures',
    repetitions: 'repetitions',
    alternatives: 'alternatives',
    sensors: 'sensors',
    values: 'values',
    operators: 'values'
}

/** Categories suggested from the blocks the student gets, so publishing starts pre-filled. */
export const suggestedCategories = (challenge: Pick<SerializedChallenge, 'toolbox'> | null | undefined): CommunityCategory[] => {
    const found = new Set<CommunityCategory>()
    challenge?.toolbox?.blocks?.forEach(id => {
        const category = getBlockFromId(id)?.categoryId?.toLowerCase()
        if (category && CATEGORY_BY_BLOCK_CATEGORY[category]) found.add(CATEGORY_BY_BLOCK_CATEGORY[category])
    })
    return CATEGORIES.filter(category => found.has(category))
}

export const isLoggedIn = () => !!LocalStorage.getUser()

/** Downloads the challenge as a .dpbq file, like the creator does, and counts the download. */
export const downloadCommunityChallenge = (challenge: SerializedChallenge) => {
    const { sharedId, ...file } = challenge
    const blob = new Blob([JSON.stringify(file)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `${challenge.title || 'pilas-bloques'}.dpbq`
    anchor.click()
    URL.revokeObjectURL(url)
    if (sharedId) PilasBloquesApi.countChallengeUse(sharedId, 'downloads')
}

/** Only the fields of the challenge file: the server also stores who owns it and how the community counts it. */
export const creatorFileOf = (stored: SerializedChallenge): SerializedChallenge => {
    const { fileVersion, title, statement, scene, toolbox, stepByStep, predefinedSolution, assesments, sharedId } = stored
    const file: SerializedChallenge = { fileVersion, title, statement, scene, toolbox, sharedId }
    if (stepByStep !== undefined) file.stepByStep = stepByStep
    if (predefinedSolution !== undefined) file.predefinedSolution = predefinedSolution
    if (assesments !== undefined) file.assesments = assesments
    return file
}

/**
 * The copy that opens in the creator: without the link of the original (sharing it creates a new one
 * owned by whoever remixes it).
 */
export const remixOf = (challenge: SerializedChallenge): SerializedChallenge => {
    const { sharedId, ...copy } = challenge
    return copy
}
