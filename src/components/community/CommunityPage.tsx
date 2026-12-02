import { Alert, Box, Button, CardActions, Chip, CircularProgress, Container, FormControl, InputAdornment, InputLabel, MenuItem, Pagination, Select, Stack, Tab, Tabs, TextField, Typography } from "@mui/material"
import { Search } from "@mui/icons-material"
import { useCallback, useEffect, useState } from "react"
import { useTranslation } from "react-i18next"
import { Link, useSearchParams } from "react-router-dom"
import { CommunityCategory, CommunityChallengeSummary, CommunityDifficulty, CommunityPage as Page, CommunityPeriod, CommunitySort, PilasBloquesApi } from "../../pbApi"
import { Header, HeaderText } from "../header/Header"
import { LoginModal } from "../users/login/LoginModal"
import { ChallengeCard } from "./ChallengeCard"
import { isStaticDump } from "../../staticDump/staticDump"
import { CATEGORIES, DEFAULT_PERIOD, DEFAULT_SORT, DIFFICULTIES, PERIODS, SCENES, SORTS, communityChallengePath, isLoggedIn, sharedChallengePath, suggestedCategories } from "./community"
import { useEditOwnChallenge } from "./EditOwnChallenge"
import { CurrentPublication, PublishDialog } from "./PublishDialog"

export const PAGE_SIZE = 12
const SEARCH_DELAY_MS = 350

const ChallengeGrid = ({ children }: { children: React.ReactNode }) =>
    <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 260px), 1fr))' }}>{children}</Box>

/**
 * Marks or unmarks a challenge as favorite. Without a session it asks to log in instead.
 * `update` receives the new state so each list can show it (or drop the card).
 */
const useFavoriteToggle = (onLogin: () => void, update: (sharedId: string, isFavorite: boolean, favoriteCount: number) => void) => {
    const [failed, setFailed] = useState(false)
    const toggle = async (challenge: CommunityChallengeSummary) => {
        if (!isLoggedIn()) return onLogin()
        setFailed(false)
        try {
            const result = challenge.isFavorite
                ? await PilasBloquesApi.unfavoriteChallenge(challenge.sharedId)
                : await PilasBloquesApi.favoriteChallenge(challenge.sharedId)
            update(challenge.sharedId, result.isFavorite, result.favoriteCount)
        } catch {
            setFailed(true)
        }
    }
    return { toggle, failed }
}

const withFavorite = (page: Page, sharedId: string, isFavorite: boolean, favoriteCount: number): Page => ({
    ...page,
    items: page.items.map(item => item.sharedId !== sharedId ? item : { ...item, isFavorite, stats: { ...item.stats, favoriteCount } })
})

const Loading = () => <Stack alignItems="center" sx={{ py: 6 }}><CircularProgress aria-label="…" /></Stack>

const Explore = ({ onLogin, session }: { onLogin: () => void, session: number }) => {
    const { t } = useTranslation('community')
    const [params, setParams] = useSearchParams()
    const q = params.get('q') ?? ''
    const category = (params.get('category') ?? '') as CommunityCategory | ''
    const difficulty = (params.get('difficulty') ?? '') as CommunityDifficulty | ''
    const scene = params.get('scene') ?? ''
    const sort = (SORTS.includes(params.get('sort') as CommunitySort) ? params.get('sort') : DEFAULT_SORT) as CommunitySort
    const period = (PERIODS.includes(params.get('period') as CommunityPeriod) ? params.get('period') : DEFAULT_PERIOD) as CommunityPeriod
    const page = Math.max(0, parseInt(params.get('page') ?? '0', 10) || 0)

    const [text, setText] = useState(q)
    const [result, setResult] = useState<Page | null>(null)
    const [failed, setFailed] = useState(false)
    const [attempt, setAttempt] = useState(0)

    const setParam = useCallback((key: string, value: string) => setParams(current => {
        const next = new URLSearchParams(current)
        if (value) next.set(key, value); else next.delete(key)
        if (key !== 'page') next.delete('page')
        return next
    }, { replace: key === 'q' }), [setParams])

    useEffect(() => {
        if (text === q) return
        const timer = setTimeout(() => setParam('q', text.trim()), SEARCH_DELAY_MS)
        return () => clearTimeout(timer)
    }, [text, q, setParam])

    useEffect(() => {
        let current = true
        setFailed(false)
        setResult(null)
        PilasBloquesApi.communityChallenges({ q, category, difficulty, scene, sort, period, page, limit: PAGE_SIZE })
            .then(page => { if (current) setResult(page) })
            .catch(() => { if (current) setFailed(true) })
        return () => { current = false }
    }, [q, category, difficulty, scene, sort, period, page, attempt, session])

    const { toggle, failed: favoriteFailed } = useFavoriteToggle(onLogin,
        (sharedId, isFavorite, favoriteCount) => setResult(current => current && withFavorite(current, sharedId, isFavorite, favoriteCount)))

    const { edit, dialog: editDialog, failed: editFailed } = useEditOwnChallenge()

    const filtering = !!(q || category || difficulty || scene)
    const select = (key: string, label: string, value: string, options: string[], optionLabel: (option: string) => string, allLabel?: string) =>
        <FormControl size="small" sx={{ minWidth: 160, flex: { xs: '1 1 100%', sm: '0 0 auto' } }}>
            <InputLabel id={`community-${key}`}>{label}</InputLabel>
            <Select labelId={`community-${key}`} label={label} value={value} onChange={event => setParam(key, String(event.target.value))}
                inputProps={{ 'data-testid': `community-filter-${key}` }}>
                {allLabel && <MenuItem value="">{allLabel}</MenuItem>}
                {options.map(option => <MenuItem key={option} value={option}>{optionLabel(option)}</MenuItem>)}
            </Select>
        </FormControl>

    return <Stack gap={2}>
        <Tabs value={period} variant="scrollable" scrollButtons="auto" aria-label={t('periods.label')!}
            onChange={(_, value: CommunityPeriod) => setParam('period', value === DEFAULT_PERIOD ? '' : value)}>
            {PERIODS.map(option => <Tab key={option} value={option} sx={{ color: 'text.primary' }} label={t(`periods.${option}`)} data-testid={`community-period-${option}`} />)}
        </Tabs>
        <Stack direction="row" flexWrap="wrap" gap={1.5} alignItems="center">
            <TextField size="small" value={text} onChange={event => setText(event.target.value)} label={t('filters.search')}
                sx={{ flex: '1 1 260px' }} inputProps={{ 'data-testid': 'community-search', maxLength: 80 }}
                InputProps={{ startAdornment: <InputAdornment position="start"><Search fontSize="small" /></InputAdornment> }} />
            {select('category', t('filters.category'), category, CATEGORIES, option => t(`categories.${option}`), t('filters.all')!)}
            {select('difficulty', t('filters.difficulty'), difficulty, DIFFICULTIES, option => t(`difficulties.${option}`), t('filters.all')!)}
            {select('scene', t('filters.scene'), scene, SCENES, option => option, t('filters.allScenes')!)}
            {select('sort', t('filters.sort'), sort, SORTS, option => t(`sorts.${option}`))}
            {filtering && <Button onClick={() => { setText(''); setParams(new URLSearchParams({ sort, ...(period !== DEFAULT_PERIOD && { period }) })) }}>{t('filters.clear')}</Button>}
        </Stack>

        {favoriteFailed && <Alert severity="error">{t('favorites.error')}</Alert>}
        {editFailed && <Alert severity="error">{t('edit.error')}</Alert>}
        {failed && <Alert severity="error" action={<Button color="inherit" onClick={() => setAttempt(n => n + 1)}>{t('retry')}</Button>}>{t('loadError')}</Alert>}
        {!failed && !result && <Loading />}
        {result && <>
            <Typography variant="body2" sx={{ opacity: 0.75 }} role="status">{t('results', { count: result.total })}</Typography>
            {result.items.length === 0
                ? period !== DEFAULT_PERIOD && !filtering
                    ? <Alert severity="info" action={<Button color="inherit" onClick={() => setParam('period', '')} data-testid="community-period-empty-action">{t('periodEmptyAction')}</Button>}>{t('periodEmpty')}</Alert>
                    : <Alert severity="info">{t(filtering ? 'empty' : 'emptyCommunity')}</Alert>
                : <ChallengeGrid>{result.items.map(challenge => <ChallengeCard key={challenge.sharedId} challenge={challenge} to={communityChallengePath(challenge.sharedId)}
                    onToggleFavorite={() => toggle(challenge)} onEdit={() => edit(challenge.sharedId)} />)}</ChallengeGrid>}
            {result.total > PAGE_SIZE &&
                <Pagination sx={{ alignSelf: 'center' }} page={page + 1} count={Math.ceil(result.total / PAGE_SIZE)}
                    onChange={(_, value) => setParam('page', value > 1 ? String(value - 1) : '')} />}
        </>}
        {editDialog}
    </Stack>
}

const Favorites = ({ onLogin, session }: { onLogin: () => void, session: number }) => {
    const { t } = useTranslation('community')
    const [params, setParams] = useSearchParams()
    const page = Math.max(0, parseInt(params.get('page') ?? '0', 10) || 0)
    const [result, setResult] = useState<Page | null>(null)
    const [failed, setFailed] = useState(false)
    const logged = isLoggedIn()

    useEffect(() => {
        if (!logged) return
        let current = true
        setFailed(false)
        PilasBloquesApi.favoriteChallenges(page, PAGE_SIZE)
            .then(next => { if (current) setResult(next) })
            .catch(() => { if (current) setFailed(true) })
        return () => { current = false }
    }, [logged, page, session])

    // Unmarking one takes it off the list; marking is not possible here, everything shown is already a favorite.
    const { toggle, failed: favoriteFailed } = useFavoriteToggle(onLogin, sharedId =>
        setResult(current => current && { ...current, items: current.items.filter(item => item.sharedId !== sharedId), total: Math.max(0, current.total - 1) }))

    const { edit, dialog: editDialog, failed: editFailed } = useEditOwnChallenge()

    if (!logged) return <Stack alignItems="flex-start" gap={1}>
        <Typography>{t('favorites.loginTitle')}</Typography>
        <Button variant="contained" onClick={onLogin}>{t('detail.login')}</Button>
    </Stack>
    if (failed) return <Alert severity="error">{t('loadError')}</Alert>
    if (!result) return <Loading />

    return <Stack gap={2}>
        {favoriteFailed && <Alert severity="error">{t('favorites.error')}</Alert>}
        {editFailed && <Alert severity="error">{t('edit.error')}</Alert>}
        {result.items.length === 0
            ? <Alert severity="info">{t('favorites.empty')}</Alert>
            : <>
                <Typography variant="body2" sx={{ opacity: 0.75 }} role="status">{t('results', { count: result.total })}</Typography>
                <ChallengeGrid>{result.items.map(challenge => <ChallengeCard key={challenge.sharedId} challenge={challenge} to={communityChallengePath(challenge.sharedId)}
                    onToggleFavorite={() => toggle(challenge)} onEdit={() => edit(challenge.sharedId)} />)}</ChallengeGrid>
            </>}
        {editDialog}
        {result.total > PAGE_SIZE &&
            <Pagination sx={{ alignSelf: 'center' }} page={page + 1} count={Math.ceil(result.total / PAGE_SIZE)}
                onChange={(_, value) => setParams(value > 1 ? { tab: 'favorites', page: String(value - 1) } : { tab: 'favorites' })} />}
    </Stack>
}

const Mine = ({ onLogin }: { onLogin: () => void }) => {
    const { t } = useTranslation('community')
    const [items, setItems] = useState<CommunityChallengeSummary[] | null>(null)
    const [failed, setFailed] = useState(false)
    const [editing, setEditing] = useState<{ challenge: CommunityChallengeSummary, suggested: CommunityCategory[] } | null>(null)
    const logged = isLoggedIn()
    const { edit, dialog: editDialog, failed: editFailed } = useEditOwnChallenge()

    useEffect(() => {
        if (!logged) return
        PilasBloquesApi.myCommunityChallenges().then(result => setItems(result.items)).catch(() => setFailed(true))
    }, [logged])

    if (!logged) return <Stack alignItems="flex-start" gap={1}>
        <Typography>{t('mine.loginTitle')}</Typography>
        <Button variant="contained" onClick={onLogin}>{t('detail.login')}</Button>
    </Stack>
    if (failed) return <Alert severity="error">{t('loadError')}</Alert>
    if (!items) return <Loading />
    if (!items.length) return <Stack alignItems="flex-start" gap={1}>
        <Typography>{t('mine.empty')}</Typography>
        <Button variant="contained" component={Link} to="/creador/seleccionar">{t('mine.create')}</Button>
    </Stack>

    const openPublish = async (challenge: CommunityChallengeSummary) => {
        // The summary has no toolbox; the shared challenge has it, to suggest categories.
        const full = await PilasBloquesApi.getSharedChallenge(challenge.sharedId).catch(() => null)
        setEditing({ challenge, suggested: suggestedCategories(full) })
    }
    const updated = (sharedId: string, publication: CurrentPublication) =>
        setItems(current => current!.map(item => item.sharedId !== sharedId ? item : {
            ...item, published: !!publication, categories: publication?.categories ?? [], difficulty: publication?.difficulty ?? null
        }))

    return <>
        {editFailed && <Alert severity="error" sx={{ mb: 2 }}>{t('edit.error')}</Alert>}
        <ChallengeGrid>
            {items.map(challenge => <ChallengeCard key={challenge.sharedId} challenge={challenge} onEdit={() => edit(challenge.sharedId)}
                to={challenge.published ? communityChallengePath(challenge.sharedId) : undefined}
                footer={<CardActions sx={{ flexWrap: 'wrap', gap: 1 }}>
                    <Chip size="small" color={challenge.published ? 'success' : 'default'} label={t(challenge.published ? 'mine.published' : 'mine.notPublished')} />
                    <Button size="small" component={Link} to={sharedChallengePath(challenge.sharedId)}>{t('mine.openLink')}</Button>
                    <Button size="small" variant="outlined" onClick={() => openPublish(challenge)} data-testid="mine-publish">
                        {t(challenge.published ? 'publish.manage' : 'publish.button')}
                    </Button>
                </CardActions>} />)}
        </ChallengeGrid>
        {editDialog}
        {editing && <PublishDialog open onClose={() => setEditing(null)} sharedId={editing.challenge.sharedId}
            current={editing.challenge.published && editing.challenge.difficulty ? { categories: editing.challenge.categories, difficulty: editing.challenge.difficulty } : null}
            suggested={editing.suggested} onChange={publication => updated(editing.challenge.sharedId, publication)} />}
    </>
}

export const CommunityPage = () => {
    const { t } = useTranslation('community')
    const [params, setParams] = useSearchParams()
    const [loginOpen, setLoginOpen] = useState(false)
    // Re-render after logging in from this page (the session lives in LocalStorage).
    const [session, setSession] = useState(0)
    // The read-only copy has no accounts: no "my challenges" and no favorites, only exploring.
    const requestedTab = params.get('tab')
    const tab = isStaticDump() ? 'explore' : requestedTab === 'mine' ? 'mine' : requestedTab === 'favorites' ? 'favorites' : 'explore'

    return <>
        <Header CenterComponent={<HeaderText text={t('title')} />} />
        <Container maxWidth="lg" sx={{ py: 3 }}>
            <Stack gap={2}>
                <div>
                    <Typography variant="h4" component="h1" sx={{ fontSize: { xs: '1.75rem', sm: '2.125rem' } }}>{t('title')}</Typography>
                    <Typography sx={{ opacity: 0.75 }}>{t('subtitle')}</Typography>
                </div>
                {!isStaticDump() && <Tabs value={tab} aria-label={t('tabs.label')!} onChange={(_, value) => setParams(value === 'explore' ? {} : { tab: value })}>
                    <Tab value="explore" sx={{ color: 'text.primary' }} label={t('tabs.explore')} data-testid="community-tab-explore" />
                    <Tab value="favorites" sx={{ color: 'text.primary' }} label={t('tabs.favorites')} data-testid="community-tab-favorites" />
                    <Tab value="mine" sx={{ color: 'text.primary' }} label={t('tabs.mine')} data-testid="community-tab-mine" />
                </Tabs>}
                {tab === 'explore' ? <Explore onLogin={() => setLoginOpen(true)} session={session} />
                    : tab === 'favorites' ? <Favorites onLogin={() => setLoginOpen(true)} session={session} />
                        : <Mine onLogin={() => setLoginOpen(true)} />}
            </Stack>
        </Container>
        <LoginModal open={loginOpen} onClose={() => { setLoginOpen(false); setSession(n => n + 1) }} />
    </>
}
