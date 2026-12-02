/**
 * Pure helpers of the dump: which fields are kept, how authors are anonymized and the personal data scan.
 * Plain CommonJS, no dependencies, so that it runs with Node directly and from the tests.
 */

/** Fields of a challenge the app serializes (the same list the backend returns). Anything else is dropped. */
const CHALLENGE_FIELDS = ['fileVersion', 'title', 'statement', 'scene', 'toolbox', 'stepByStep', 'predefinedSolution', 'assesments', 'sharedId']
const STATS_FIELDS = ['ratingAvg', 'ratingCount', 'commentCount', 'favoriteCount', 'plays', 'downloads']

const pick = (source, fields) => {
    const result = {}
    for (const field of fields) if (source && source[field] !== undefined && source[field] !== null) result[field] = source[field]
    return result
}

const statementOf = challenge => ({
    description: challenge?.statement?.description || '',
    clue: challenge?.statement?.clue || ''
})

/** "Autor 1", "Autor 2"... in order of appearance; the same author always gets the same label. */
const authorLabeler = () => {
    const labels = new Map()
    return author => {
        const key = `${author?.nickName}|${author?.avatarURL}`
        if (!labels.has(key)) labels.set(key, `Autor ${labels.size + 1}`)
        return labels.get(key)
    }
}

/** The public fields shared by items and details. Nothing about the real author is copied. */
const summaryOf = (detail, authorLabel) => ({
    sharedId: detail.sharedId,
    title: detail.title,
    description: String(detail.description || '').slice(0, 200),
    sceneType: detail.sceneType,
    map: detail.map || [],
    scenarios: detail.scenarios || 0,
    categories: detail.categories || [],
    difficulty: detail.difficulty || null,
    publishedAt: detail.publishedAt || null,
    published: true,
    // The copy has no accounts: nobody is the author and nobody has favorites.
    isFavorite: false,
    isMine: false,
    author: { nickName: authorLabel, avatarURL: null },
    stats: Object.fromEntries(STATS_FIELDS.map(field => [field, detail.stats?.[field] || 0]))
})

/** An entry of community.json: the summary plus the text the "q" filter searches (never shown). */
const toDumpItem = (detail, authorLabel) => {
    const { description, clue } = statementOf(detail.challenge)
    return {
        ...summaryOf(detail, authorLabel),
        searchText: `${detail.title || ''} ${description} ${clue}`.toLowerCase()
    }
}

/** A file of challenges/<sharedId>.json: the summary plus the challenge to play or remix. */
const toDumpDetail = (detail, authorLabel) => ({
    ...summaryOf(detail, authorLabel),
    challenge: pick(detail.challenge, CHALLENGE_FIELDS)
})

const EMAIL = /[^\s@]+@[^\s@]+\.[^\s@]+/
/** Seven or more digits in a row, even with spaces or dashes in between (phones, ID numbers). */
const LONG_NUMBER = /\d(?:[\s-]?\d){6,}/

/** Kinds of personal data found in a text ("email", "longNumber"), never the data itself. */
const findPersonalData = text => {
    const found = []
    if (EMAIL.test(text || '')) found.push('email')
    if (LONG_NUMBER.test(text || '')) found.push('longNumber')
    return found
}

/** The free text fields of a challenge that are published. */
const textFieldsOf = detail => [
    ['title', detail.challenge?.title ?? detail.title],
    ['statement.description', detail.challenge?.statement?.description],
    ['statement.clue', detail.challenge?.statement?.clue]
]

/** Findings over every published challenge: which challenge, which field and what kind. */
const scanDump = details => details.flatMap(detail =>
    textFieldsOf(detail).flatMap(([field, text]) =>
        findPersonalData(text).map(finding => ({ sharedId: detail.sharedId, field, finding }))))

module.exports = { CHALLENGE_FIELDS, STATS_FIELDS, authorLabeler, toDumpItem, toDumpDetail, findPersonalData, scanDump }
