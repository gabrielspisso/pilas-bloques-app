import { Alert, Box, Button, CardActions, Chip, CircularProgress, Container, FormControl, InputAdornment, InputLabel, MenuItem, Pagination, Select, Stack, Tab, Tabs, TextField, Typography } from "@mui/material"
import { Search } from "@mui/icons-material"
import { useCallback, useEffect, useState } from "react"
import { useTranslation } from "react-i18next"
import { Link, useSearchParams } from "react-router-dom"
import { CommunityCategory, CommunityChallengeSummary, CommunityDifficulty, CommunityPage as Page, CommunitySort, PilasBloquesApi } from "../../pbApi"
import { Header, HeaderText } from "../header/Header"
import { LoginModal } from "../users/login/LoginModal"
import { ChallengeCard } from "./ChallengeCard"
import { isStaticDump } from "../../staticDump/staticDump"
import { CATEGORIES, DIFFICULTIES, SCENES, SORTS, communityChallengePath, isLoggedIn, sharedChallengePath, suggestedCategories } from "./community"
import { CurrentPublication, PublishDialog } from "./PublishDialog"

export const PAGE_SIZE = 12
const SEARCH_DELAY_MS = 350

const ChallengeGrid = ({ children }: { children: React.ReactNode }) =>
    <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 260px), 1fr))' }}>{children}</Box>

const Loading = () => <Stack alignItems="center" sx={{ py: 6 }}><CircularProgress aria-label="…" /></Stack>

const Explore = () => {
    const { t } = useTranslation('community')
    const [params, setParams] = useSearchParams()
    const q = params.get('q') ?? ''
    const category = (params.get('category') ?? '') as CommunityCategory | ''
    const difficulty = (params.get('difficulty') ?? '') as CommunityDifficulty | ''
    const scene = params.get('scene') ?? ''
    const sort = (SORTS.includes(params.get('sort') as CommunitySort) ? params.get('sort') : 'recent') as CommunitySort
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
        PilasBloquesApi.communityChallenges({ q, category, difficulty, scene, sort, page, limit: PAGE_SIZE })
            .then(page => { if (current) setResult(page) })
            .catch(() => { if (current) setFailed(true) })
        return () => { current = false }
    }, [q, category, difficulty, scene, sort, page, attempt])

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
        <Stack direction="row" flexWrap="wrap" gap={1.5} alignItems="center">
            <TextField size="small" value={text} onChange={event => setText(event.target.value)} label={t('filters.search')}
                sx={{ flex: '1 1 260px' }} inputProps={{ 'data-testid': 'community-search', maxLength: 80 }}
                InputProps={{ startAdornment: <InputAdornment position="start"><Search fontSize="small" /></InputAdornment> }} />
            {select('category', t('filters.category'), category, CATEGORIES, option => t(`categories.${option}`), t('filters.all')!)}
            {select('difficulty', t('filters.difficulty'), difficulty, DIFFICULTIES, option => t(`difficulties.${option}`), t('filters.all')!)}
            {select('scene', t('filters.scene'), scene, SCENES, option => option, t('filters.allScenes')!)}
            {select('sort', t('filters.sort'), sort, SORTS, option => t(`sorts.${option}`))}
            {filtering && <Button onClick={() => { setText(''); setParams(new URLSearchParams({ sort })) }}>{t('filters.clear')}</Button>}
        </Stack>

        {failed && <Alert severity="error" action={<Button color="inherit" onClick={() => setAttempt(n => n + 1)}>{t('retry')}</Button>}>{t('loadError')}</Alert>}
        {!failed && !result && <Loading />}
        {result && <>
            <Typography variant="body2" sx={{ opacity: 0.75 }} role="status">{t('results', { count: result.total })}</Typography>
            {result.items.length === 0
                ? <Alert severity="info">{t(filtering ? 'empty' : 'emptyCommunity')}</Alert>
                : <ChallengeGrid>{result.items.map(challenge => <ChallengeCard key={challenge.sharedId} challenge={challenge} to={communityChallengePath(challenge.sharedId)} />)}</ChallengeGrid>}
            {result.total > PAGE_SIZE &&
                <Pagination sx={{ alignSelf: 'center' }} page={page + 1} count={Math.ceil(result.total / PAGE_SIZE)}
                    onChange={(_, value) => setParam('page', value > 1 ? String(value - 1) : '')} />}
        </>}
    </Stack>
}

const Mine = ({ onLogin }: { onLogin: () => void }) => {
    const { t } = useTranslation('community')
    const [items, setItems] = useState<CommunityChallengeSummary[] | null>(null)
    const [failed, setFailed] = useState(false)
    const [editing, setEditing] = useState<{ challenge: CommunityChallengeSummary, suggested: CommunityCategory[] } | null>(null)
    const logged = isLoggedIn()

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
        <ChallengeGrid>
            {items.map(challenge => <ChallengeCard key={challenge.sharedId} challenge={challenge}
                to={challenge.published ? communityChallengePath(challenge.sharedId) : undefined}
                footer={<CardActions sx={{ flexWrap: 'wrap', gap: 1 }}>
                    <Chip size="small" color={challenge.published ? 'success' : 'default'} label={t(challenge.published ? 'mine.published' : 'mine.notPublished')} />
                    <Button size="small" component={Link} to={sharedChallengePath(challenge.sharedId)}>{t('mine.openLink')}</Button>
                    <Button size="small" variant="outlined" onClick={() => openPublish(challenge)} data-testid="mine-publish">
                        {t(challenge.published ? 'publish.manage' : 'publish.button')}
                    </Button>
                </CardActions>} />)}
        </ChallengeGrid>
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
    const [, setSession] = useState(0)
    const tab = params.get('tab') === 'mine' && !isStaticDump() ? 'mine' : 'explore'

    return <>
        <Header CenterComponent={<HeaderText text={t('title')} />} />
        <Container maxWidth="lg" sx={{ py: 3 }}>
            <Stack gap={2}>
                <div>
                    <Typography variant="h4" component="h1" sx={{ fontSize: { xs: '1.75rem', sm: '2.125rem' } }}>{t('title')}</Typography>
                    <Typography sx={{ opacity: 0.75 }}>{t('subtitle')}</Typography>
                </div>
                {!isStaticDump() && <Tabs value={tab} onChange={(_, value) => setParams(value === 'mine' ? { tab: 'mine' } : {})}>
                        <Tab value="explore" sx={{ color: 'text.primary' }} label={t('tabs.explore')} data-testid="community-tab-explore" />
                        <Tab value="mine" sx={{ color: 'text.primary' }} label={t('tabs.mine')} data-testid="community-tab-mine" />
                    </Tabs>}
                {tab === 'explore' ? <Explore /> : <Mine onLogin={() => setLoginOpen(true)} />}
            </Stack>
        </Container>
        <LoginModal open={loginOpen} onClose={() => { setLoginOpen(false); setSession(n => n + 1) }} />
    </>
}
