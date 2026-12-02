import { log } from "console";
import { SerializedChallenge } from "./components/serializedChallenge";
import { LocalStorage } from "./localStorage"
import { PBSession } from "./pbSession";
import { Challenge } from "./staticData/challenges";
import { ApiError as BaseApiError } from "./apiError";
import { isStaticDump } from "./staticDump/staticDump";
import { staticSend } from "./staticDump/staticSend";
export interface User{
    id: string,
    token: string,
    nickName: string,
    avatarURL: string,
    answeredQuestionIds: number[]
}

export interface RegisterUser{
  username: string,
  password: string,
  avatarURL: string,
  email: string,
  parentName: string,
  parentDNI: string
}

export interface Credentials{
  username: string | null,
  password: string | null
}

export type CommunityCategory = 'basicMoves' | 'procedures' | 'repetitions' | 'alternatives' | 'sensors' | 'values'
export type CommunityDifficulty = 'introductory' | 'intermediate' | 'advanced'
export type CommunitySort = 'relevance' | 'recent' | 'oldest' | 'rating' | 'popular'
/** Tabs of the explore page: published in the last year, in the last month, or ever. */
export type CommunityPeriod = 'year' | 'month' | 'all'
export type CommunityPublication = { categories: CommunityCategory[], difficulty: CommunityDifficulty }
export type CommunityAuthor = { nickName: string, avatarURL: string | null }
export type CommunityStats = { ratingAvg: number, ratingCount: number, commentCount: number, favoriteCount: number, plays: number, downloads: number }

export type CommunityChallengeSummary = {
  sharedId: string
  title: string
  description: string
  sceneType: string
  map: string[][]
  scenarios: number
  categories: CommunityCategory[]
  difficulty: CommunityDifficulty | null
  publishedAt: string | null
  published: boolean
  isFavorite: boolean
  /** The viewer is the author. */
  isMine: boolean
  author: CommunityAuthor
  stats: CommunityStats
}

export type CommunityChallengeDetail = CommunityChallengeSummary & {
  challenge: SerializedChallenge
  isOwner: boolean
  myRating: number | null
}

export type CommunityQuery = {
  q?: string
  category?: CommunityCategory | ''
  difficulty?: CommunityDifficulty | ''
  scene?: string
  sort?: CommunitySort
  period?: CommunityPeriod
  page?: number
  limit?: number
}

export type CommunityPage = { items: CommunityChallengeSummary[], total: number, page: number, pageSize: number }

export type CommunityComment = { id: string, text: string, createdAt: string, author: CommunityAuthor, canDelete: boolean }

// Defined in its own module (the read-only copy of the site throws it too) and exported from here as always.
// A plain assignment, not a re-export, because tests spread this module while it is still loading.
export const ApiError = BaseApiError
export type ApiError = BaseApiError

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE';

declare global { // see public/index.html
  interface Window {
    PBRuntime: {apiURL: string}
  }
}

export namespace PilasBloquesApi{

    const isCreatorURL = () => {
      const currentURL = window.location.href
      const creatorRoutes = ['/creador', '/desafioImportado', 'react-imported-challenge']
      return creatorRoutes.some(route => currentURL.includes(route))
    }

    const logger = (context: string) => (error: any) => {
    console.error(`Error en [${context}]:`, error);
    };

    export const login = async (credentials: Credentials) => {
      await _send<Credentials>('POST', 'login', credentials)
      .then(user => LocalStorage.saveUser(user))
    }

    export const register = async (data: RegisterUser) => {
      const { username, avatarURL } = data
      const profile = {
        nickName: username,
        avatarURL
      }
      await _send('POST', 'register', { ...data, profile })
        .then(user => LocalStorage.saveUser(user))
    }

    export const userExists = async(username:string) => {
      return await _send('GET', `users/exists?username=${username}`)
    }
  
    export const shareChallenge = async (challenge: SerializedChallenge) => {
      return await _send<SerializedChallenge>('POST', 'userChallenge', challenge)
    }

    export const getSharedChallenge = async (id: string) => {
      return await _send('GET', `userChallenge/${id}`)
    }

    export const saveChallenge = async (challenge: SerializedChallenge) => {
      return await _send<SerializedChallenge>('PUT', `userChallenge/${challenge.sharedId}`, challenge)
    }

    // ---------- Community of challenges ----------

    export const communityChallenges = async (query: CommunityQuery): Promise<CommunityPage> => {
      const params = new URLSearchParams()
      Object.entries(query).forEach(([key, value]) => { if (value !== undefined && value !== '') params.append(key, String(value)) })
      return await _send('GET', `community/challenges?${params.toString()}`)
    }

    export const communityChallenge = async (sharedId: string): Promise<CommunityChallengeDetail> =>
      await _send('GET', `community/challenges/${encodeURIComponent(sharedId)}`)

    export const favoriteChallenges = async (page = 0, limit = 12): Promise<CommunityPage> =>
      await _send('GET', `community/favorites?page=${page}&limit=${limit}`)

    export const favoriteChallenge = async (sharedId: string): Promise<{ isFavorite: boolean, favoriteCount: number }> =>
      await _send('PUT', `community/challenges/${encodeURIComponent(sharedId)}/favorite`)

    export const unfavoriteChallenge = async (sharedId: string): Promise<{ isFavorite: boolean, favoriteCount: number }> =>
      await _send('DELETE', `community/challenges/${encodeURIComponent(sharedId)}/favorite`)

    export const myCommunityChallenges = async (): Promise<{ items: CommunityChallengeSummary[] }> =>
      await _send('GET', 'community/mine')

    export const publishChallenge = async (sharedId: string, publication: CommunityPublication): Promise<CommunityPublication & { publishedAt: string }> =>
      await _send('PUT', `community/challenges/${encodeURIComponent(sharedId)}/publication`, publication)

    export const unpublishChallenge = async (sharedId: string) =>
      await _send('DELETE', `community/challenges/${encodeURIComponent(sharedId)}/publication`)

    export const rateChallenge = async (sharedId: string, stars: number): Promise<{ ratingAvg: number, ratingCount: number, myRating: number }> =>
      await _send('PUT', `community/challenges/${encodeURIComponent(sharedId)}/rating`, { stars })

    export const challengeComments = async (sharedId: string): Promise<CommunityComment[]> =>
      await _send('GET', `community/challenges/${encodeURIComponent(sharedId)}/comments`)

    export const commentChallenge = async (sharedId: string, text: string): Promise<CommunityComment> =>
      await _send('POST', `community/challenges/${encodeURIComponent(sharedId)}/comments`, { text })

    export const deleteComment = async (sharedId: string, commentId: string) =>
      await _send('DELETE', `community/challenges/${encodeURIComponent(sharedId)}/comments/${encodeURIComponent(commentId)}`)

    /** Counters are best effort: a failure must never stop the teacher from playing or downloading. */
    export const countChallengeUse = async (sharedId: string, use: 'plays' | 'downloads') =>
      await _send('POST', `community/challenges/${encodeURIComponent(sharedId)}/${use}`, undefined, false).catch(() => undefined)

    export const getUserIp = async () => {
      return await _send('GET', `user-ip`)
    }

    export const runProgramEvent = async (challengeId: string, metadata: any) => {
      // TODO: En Ember este método se construye con program, ast, turboModeOn y staticAnalysis.
      return await runProgram(challengeId, metadata)
    }

    export const lastSolution = async (challengeId: string) => {
      const user = LocalStorage.getUser()
      if (!user) return null
      return await _send('GET', `challenges/${challengeId}/solution`, undefined, false).catch(() => null)
    }

    export const runProgram = async (challengeId: string, metadata: any) => {
      const solutionId = crypto.randomUUID()
      const data = {
        challengeId,
        solutionId,
        ...metadata
      }
      await _send('POST', 'solutions', data, false).catch(logger('runProgram'))
      return solutionId
    }

    export const executionFinished = async (solutionId: string, staticAnalysis: any, executionResult: any) => {
      await _send('PUT', `solutions/${solutionId}`, { staticAnalysis, executionResult }, false).catch(logger('executionFinished'))
    }

    export const executionFinishedEvent = async (solutionId: string, staticAnalysis: any, isTheProblemSolved: boolean, executionResult: any = {}) => {
      await executionFinished(solutionId, staticAnalysis, {
        isTheProblemSolved,
        ...executionResult
      })
    }

    export const passwordRecovery = async (userIdentifier: string) => {
      return await _send('POST', `password-recovery?userIdentifier=${userIdentifier}`)
    }

    export const changePassword = async (password: string, token: string) => {
      return await _send('PUT', 'credentials', {password, token})
        .then(user => LocalStorage.saveUser(user))
    }

    export const isValidToken = async (token: string) => {
      let isValid
      try {
        isValid = await _send('POST', `valid-token?token=${token}`)
      }catch(error: any){
        isValid = false //UNAUTHORIZED 
      }
      return isValid
    }

    export const baseURL = window.PBRuntime?.apiURL || process.env.VITE_API_URL

    async function bodyWithContext<T>(body?: T) {
      return body ? {
        ...body,
        timestamp: new Date(),
        context: await PBSession.context()
      } : undefined
    }

    async function _send<T>(method: HttpMethod, resource: string, body?: T, critical: boolean = true) {
      // The read-only copy of the site answers from the dump files and never talks to a server.
      if (isStaticDump()) return staticSend(method, resource, body)

      
        if (resource.includes('solution') && isCreatorURL()) return Promise.resolve()
        
        const user = LocalStorage.getUser()
        const url = `${baseURL}/${resource}`

        const headers = new Headers()
        headers.append('Content-Type', 'application/json');
        if(user) headers.append('Authorization', `Bearer ${user.token}`)

        return _doFetch(url, {
          method,
          body: JSON.stringify(await bodyWithContext<T>(body)),
          headers
        })  
          .catch(connectionErr => {
            if (critical) throw connectionErr
            // For non-critical, don't throw connection errors
            return Promise.reject(connectionErr)
          })
          .then(res => {
            if (res.status >= 400) { return res.text().then(message => { throw new ApiError(res.status, message) }) }
            else { return res.json().catch(() => { /** if not body present */ }) }
          })    
      }
    
      function _doFetch(url: RequestInfo | URL, options: RequestInit) {
        try {
          return fetch(url, options)
        } catch (err) {
          return Promise.reject(err)
        }
      }
}