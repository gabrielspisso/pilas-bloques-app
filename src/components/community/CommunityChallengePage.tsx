import { Alert, Avatar, Box, Button, Chip, CircularProgress, Container, Dialog, DialogActions, DialogContent, Divider, IconButton, Paper, Rating, Stack, TextField, Tooltip, Typography } from "@mui/material"
import { ArrowBack, DeleteOutline, Download, Edit, PlayArrow } from "@mui/icons-material"
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"
import { useEffect, useState } from "react"
import { useTranslation } from "react-i18next"
import { Link, useNavigate, useParams } from "react-router-dom"
import { isStaticDump } from "../../staticDump/staticDump"
import { ApiError, CommunityChallengeDetail, CommunityComment, PilasBloquesApi } from "../../pbApi"
import { LocalStorage } from "../../localStorage"
import { Header, HeaderText } from "../header/Header"
import { LoginModal } from "../users/login/LoginModal"
import { BoardThumbnail } from "./BoardThumbnail"
import { DifficultyChip, RatingSummary } from "./ChallengeCard"
import { FavoriteButton } from "./FavoriteButton"
import { COMMUNITY_PATH, downloadCommunityChallenge, isLoggedIn, remixOf, sharedChallengePath, suggestedCategories } from "./community"
import { useEditOwnChallenge } from "./EditOwnChallenge"
import { PublishDialog } from "./PublishDialog"

const MAX_COMMENT_LENGTH = 500

const formatDate = (iso: string | null, language: string) =>
    iso ? new Date(iso).toLocaleDateString(language, { day: 'numeric', month: 'long', year: 'numeric' }) : ''

const Comments = ({ sharedId, canWrite, onCountChange }: { sharedId: string, canWrite: boolean, onCountChange: (count: number) => void }) => {
    const { t, i18n } = useTranslation('community')
    const { t: tHome } = useTranslation('home')
    const [comments, setComments] = useState<CommunityComment[] | null>(null)
    const [text, setText] = useState('')
    const [sending, setSending] = useState(false)
    const [error, setError] = useState<string | null>(null)

    useEffect(() => {
        PilasBloquesApi.challengeComments(sharedId).then(setComments).catch(() => setComments([]))
    }, [sharedId, canWrite])

    const update = (next: CommunityComment[]) => { setComments(next); onCountChange(next.length) }

    const send = async () => {
        setSending(true)
        setError(null)
        try {
            const comment = await PilasBloquesApi.commentChallenge(sharedId, text)
            update([comment, ...(comments ?? [])])
            setText('')
        } catch {
            setError(t('comments.error'))
        } finally {
            setSending(false)
        }
    }

    const remove = async (comment: CommunityComment) => {
        try {
            await PilasBloquesApi.deleteComment(sharedId, comment.id)
            update((comments ?? []).filter(c => c.id !== comment.id))
        } catch {
            setError(t('comments.deleteError'))
        }
    }

    if (isStaticDump()) return <Stack gap={2} component="section" aria-labelledby="comments-title">
        <Typography variant="h6" component="h2" id="comments-title">{t('comments.title')}</Typography>
        <Typography sx={{ opacity: 0.75 }}>{tHome('staticDump.commentsOmitted')}</Typography>
    </Stack>

    return <Stack gap={2} component="section" aria-labelledby="comments-title">
        <Typography variant="h6" component="h2" id="comments-title">{t('comments.title')}</Typography>
        {canWrite && <Stack gap={1}>
            <TextField multiline minRows={2} value={text} onChange={event => setText(event.target.value.slice(0, MAX_COMMENT_LENGTH))}
                label={t('comments.placeholder')} inputProps={{ 'data-testid': 'comment-input' }}
                helperText={`${text.length}/${MAX_COMMENT_LENGTH}`} />
            <Button variant="contained" sx={{ alignSelf: 'flex-end' }} disabled={sending || !text.trim()} onClick={send} data-testid="comment-send">{t('comments.send')}</Button>
        </Stack>}
        {error && <Alert severity="error">{error}</Alert>}
        {!comments ? <CircularProgress size={24} /> : !comments.length
            ? <Typography sx={{ opacity: 0.75 }}>{t('comments.empty')}</Typography>
            : <Stack gap={1.5} component="ul" sx={{ listStyle: 'none', p: 0, m: 0 }}>
                {comments.map(comment => <Paper component="li" key={comment.id} variant="outlined" sx={{ p: 1.5 }} data-testid="comment">
                    <Stack direction="row" alignItems="center" gap={1}>
                        <Avatar src={comment.author.avatarURL ?? undefined} alt="" sx={{ width: 28, height: 28 }} />
                        <Typography variant="subtitle2">{comment.author.nickName}</Typography>
                        <Typography variant="caption" sx={{ opacity: 0.75 }}>{formatDate(comment.createdAt, i18n.language)}</Typography>
                        {comment.canDelete && <Tooltip title={t('comments.delete')}>
                            <IconButton size="small" sx={{ ml: 'auto' }} aria-label={t('comments.delete')!} onClick={() => remove(comment)}><DeleteOutline fontSize="small" /></IconButton>
                        </Tooltip>}
                    </Stack>
                    <Typography sx={{ mt: 1, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{comment.text}</Typography>
                </Paper>)}
            </Stack>}
    </Stack>
}

export const CommunityChallengePage = () => {
    const { id = '' } = useParams()
    const { t, i18n } = useTranslation('community')
    const { t: tHome } = useTranslation('home')
    const navigate = useNavigate()
    const [detail, setDetail] = useState<CommunityChallengeDetail | null>(null)
    const [notFound, setNotFound] = useState(false)
    const [failed, setFailed] = useState(false)
    const [rateError, setRateError] = useState(false)
    const [favoriteError, setFavoriteError] = useState(false)
    const { edit, dialog: editDialog, failed: editFailed } = useEditOwnChallenge()
    const [loginOpen, setLoginOpen] = useState(false)
    const [confirmRemix, setConfirmRemix] = useState(false)
    const [publishOpen, setPublishOpen] = useState(false)
    const [session, setSession] = useState(0)
    const logged = isLoggedIn()

    useEffect(() => {
        setFailed(false)
        PilasBloquesApi.communityChallenge(id)
            .then(setDetail)
            .catch((error: unknown) => (error instanceof ApiError && error.status === 404) ? setNotFound(true) : setFailed(true))
    }, [id, session])

    const header = <Header CenterComponent={<HeaderText text={t('title')} />} />
    const back = <Button component={Link} to={COMMUNITY_PATH} startIcon={<ArrowBack />} sx={{ alignSelf: 'flex-start' }}>{t('detail.back')}</Button>

    if (notFound || failed || !detail) return <>
        {header}
        <Container maxWidth="md" sx={{ py: 3 }}>
            <Stack gap={2}>
                {back}
                {notFound ? <Alert severity="warning">{t('detail.notFound')}</Alert>
                    : failed ? <Alert severity="error">{t('loadError')}</Alert>
                        : <Stack alignItems="center"><CircularProgress /></Stack>}
            </Stack>
        </Container>
    </>

    const { challenge, stats } = detail

    const play = () => {
        PilasBloquesApi.countChallengeUse(detail.sharedId, 'plays')
        navigate(sharedChallengePath(detail.sharedId))
    }
    const openRemix = () => {
        LocalStorage.saveCreatorChallenge(remixOf(challenge))
        navigate('/creador/editar')
    }
    const remix = () => LocalStorage.getCreatorChallenge() ? setConfirmRemix(true) : openRemix()

    const toggleFavorite = async () => {
        if (!logged) return setLoginOpen(true)
        setFavoriteError(false)
        try {
            const result = detail.isFavorite
                ? await PilasBloquesApi.unfavoriteChallenge(detail.sharedId)
                : await PilasBloquesApi.favoriteChallenge(detail.sharedId)
            setDetail({ ...detail, isFavorite: result.isFavorite, stats: { ...stats, favoriteCount: result.favoriteCount } })
        } catch {
            setFavoriteError(true)
        }
    }

    const rate = async (stars: number | null) => {
        if (!stars) return
        setRateError(false)
        try {
            const result = await PilasBloquesApi.rateChallenge(detail.sharedId, stars)
            setDetail({ ...detail, myRating: result.myRating, stats: { ...stats, ratingAvg: result.ratingAvg, ratingCount: result.ratingCount } })
        } catch {
            setRateError(true)
        }
    }

    return <>
        {header}
        <Container maxWidth="lg" sx={{ py: 3 }}>
            <Stack gap={3}>
                {back}
                <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 5fr) minmax(0, 7fr)' }, alignItems: 'start' }}>
                    <Stack gap={2}>
                        {challenge.scene.maps.map((map, index) => <Stack key={index} gap={0.5} alignItems="center">
                            {challenge.scene.maps.length > 1 && <Typography variant="caption">{t('detail.scenario', { number: index + 1 })}</Typography>}
                            <BoardThumbnail sceneType={challenge.scene.type} map={map} maxWidth={index === 0 ? 380 : 240} label={t('boardOf', { title: challenge.title })!} />
                        </Stack>)}
                    </Stack>
                    <Stack gap={2}>
                        <div>
                            <Typography variant="h4" component="h1" sx={{ overflowWrap: 'anywhere' }}>{challenge.title}</Typography>
                            <Stack direction="row" alignItems="center" gap={1} sx={{ mt: 1 }}>
                                <Avatar src={detail.author.avatarURL ?? undefined} alt="" sx={{ width: 32, height: 32 }} />
                                <Typography>{t('by', { author: detail.author.nickName })} · {challenge.scene.type}</Typography>
                            </Stack>
                            <Typography variant="caption" sx={{ opacity: 0.75 }}>{t('detail.publishedOn', { date: formatDate(detail.publishedAt, i18n.language) })}</Typography>
                        </div>
                        <Stack direction="row" flexWrap="wrap" gap={0.5}>
                            <DifficultyChip difficulty={detail.difficulty} />
                            {detail.categories.map(category => <Chip key={category} size="small" variant="outlined" label={t(`categories.${category}`)} />)}
                        </Stack>
                        <Stack direction="row" flexWrap="wrap" gap={1}>
                            <Button variant="contained" color="success" startIcon={<PlayArrow />} onClick={play} data-testid="community-play">{t('detail.play')}</Button>
                            <Button variant="outlined" startIcon={<Download />} onClick={() => downloadCommunityChallenge(challenge)} data-testid="community-download">{t('detail.download')}</Button>
                            <Button variant="outlined" startIcon={<Edit />} onClick={remix} data-testid="community-remix">{t('detail.remix')}</Button>
                            <FavoriteButton isFavorite={detail.isFavorite} onToggle={toggleFavorite} />
                            {detail.isOwner && <Button variant="contained" startIcon={<Edit />} onClick={() => edit(detail.sharedId)} data-testid="community-edit">{t('edit.button')}</Button>}
                            {detail.isOwner && <Button onClick={() => setPublishOpen(true)} data-testid="community-manage">{t('publish.manage')}</Button>}
                        </Stack>
                        {favoriteError && <Alert severity="error">{t('favorites.error')}</Alert>}
                        {editFailed && <Alert severity="error">{t('edit.error')}</Alert>}
                        <Typography variant="body2" sx={{ opacity: 0.75 }}>
                            {[t('plays', { count: stats.plays }), t('downloads', { count: stats.downloads }), t('comments', { count: stats.commentCount }), t('favorites.count', { count: stats.favoriteCount })].join(' · ')}
                        </Typography>
                        <Paper variant="outlined" sx={{ p: 2 }}>
                            <Typography variant="subtitle2" component="h2">{t('detail.statement')}</Typography>
                            <Box sx={{ overflowWrap: 'anywhere', '& p': { my: 1 } }}><ReactMarkdown children={challenge.statement.description} remarkPlugins={[remarkGfm]} /></Box>
                            {challenge.statement.clue && <>
                                <Typography variant="subtitle2" component="h2" sx={{ mt: 1 }}>{t('detail.clue')}</Typography>
                                <Box sx={{ overflowWrap: 'anywhere', '& p': { my: 1 } }}><ReactMarkdown children={challenge.statement.clue} remarkPlugins={[remarkGfm]} /></Box>
                            </>}
                        </Paper>
                        <Paper variant="outlined" sx={{ p: 2 }} component="section" aria-labelledby="rating-title">
                            <Typography variant="subtitle2" component="h2" id="rating-title">{t('detail.rate')}</Typography>
                            <RatingSummary avg={stats.ratingAvg} count={stats.ratingCount} />
                            {isStaticDump() ? <Typography variant="body2" sx={{ mt: 1 }}>{tHome('staticDump.readOnly')}</Typography> : !logged ? <Stack direction="row" alignItems="center" gap={1} sx={{ mt: 1 }} flexWrap="wrap">
                                <Typography variant="body2">{t('detail.loginToParticipate')}</Typography>
                                <Button size="small" onClick={() => setLoginOpen(true)}>{t('detail.login')}</Button>
                            </Stack> : detail.isOwner ? <Typography variant="body2" sx={{ mt: 1 }}>{t('detail.ownChallenge')}</Typography>
                                : <Stack direction="row" alignItems="center" gap={1} sx={{ mt: 1 }}>
                                    <Typography variant="body2">{t('detail.yourRating')}</Typography>
                                    <Rating value={detail.myRating} onChange={(_, value) => rate(value)} data-testid="community-rate" />
                                </Stack>}
                            {rateError && <Alert severity="error" sx={{ mt: 1 }}>{t('detail.rateError')}</Alert>}
                        </Paper>
                    </Stack>
                </Box>
                <Divider />
                <Comments sharedId={detail.sharedId} canWrite={logged} onCountChange={count => setDetail(current => current && { ...current, stats: { ...current.stats, commentCount: count } })} />
            </Stack>
        </Container>
        <LoginModal open={loginOpen} onClose={() => { setLoginOpen(false); setSession(n => n + 1) }} />
        {editDialog}
        <Dialog open={confirmRemix} onClose={() => setConfirmRemix(false)}>
            <DialogContent>{t('detail.remixConfirm')}</DialogContent>
            <DialogActions>
                <Button onClick={() => setConfirmRemix(false)}>{t('detail.cancel')}</Button>
                <Button variant="contained" color="warning" onClick={openRemix} data-testid="community-remix-confirm">{t('detail.remixReplace')}</Button>
            </DialogActions>
        </Dialog>
        {detail.isOwner && <PublishDialog open={publishOpen} onClose={() => setPublishOpen(false)} sharedId={detail.sharedId}
            current={detail.difficulty ? { categories: detail.categories, difficulty: detail.difficulty } : null}
            suggested={suggestedCategories(challenge)}
            onChange={publication => publication
                ? setDetail({ ...detail, categories: publication.categories, difficulty: publication.difficulty })
                : navigate(`${COMMUNITY_PATH}?tab=mine`)} />}
    </>
}
