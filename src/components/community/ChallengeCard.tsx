import { Box, Card, CardActionArea, CardContent, Chip, IconButton, Rating, Stack, Tooltip, Typography } from "@mui/material"
import { ChatBubbleOutline, Edit, PlayArrow } from "@mui/icons-material"
import { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { Link } from "react-router-dom"
import { CommunityChallengeSummary } from "../../pbApi"
import { BoardThumbnail } from "./BoardThumbnail"
import { FavoriteButton } from "./FavoriteButton"

export const RatingSummary = ({ avg, count }: { avg: number, count: number }) => {
    const { t } = useTranslation('community')
    return <Stack direction="row" alignItems="center" gap={0.5}>
        <Rating value={avg} precision={0.5} readOnly size="small" aria-hidden />
        <Typography variant="caption">{count ? t('rating', { avg: avg.toFixed(1), count }) : t('noRatings')}</Typography>
    </Stack>
}

export const DifficultyChip = ({ difficulty }: { difficulty: string | null }) => {
    const { t } = useTranslation('community')
    if (!difficulty) return null
    const color = difficulty === 'advanced' ? 'error' : difficulty === 'intermediate' ? 'warning' : 'success'
    return <Chip size="small" color={color} label={t(`difficulties.${difficulty}`)} />
}

type ChallengeCardProps = {
    challenge: CommunityChallengeSummary
    to?: string
    /** Extra content under the card (for example, the actions of "My challenges"). */
    footer?: ReactNode
    /** Shows the heart in the corner. */
    onToggleFavorite?: () => void
    /** Shows the pencil on my own challenges. */
    onEdit?: () => void
}

export const ChallengeCard = ({ challenge, to, footer, onToggleFavorite, onEdit }: ChallengeCardProps) => {
    const { t } = useTranslation('community')
    const body = <>
        <Box sx={{ p: 1.5, backgroundColor: 'action.hover' }}>
            <BoardThumbnail sceneType={challenge.sceneType} map={challenge.map} maxWidth={200} label={t('boardOf', { title: challenge.title })!} />
        </Box>
        <CardContent sx={{ display: 'grid', gap: 1 }}>
            <Typography variant="h6" component="h3" sx={{ lineHeight: 1.2, overflowWrap: 'anywhere' }}>{challenge.title}</Typography>
            <Typography variant="body2" sx={{ opacity: 0.75 }}>
                {challenge.sceneType} · {t('by', { author: challenge.author.nickName })}
                {challenge.scenarios > 1 && ` · ${t('scenarios', { count: challenge.scenarios })}`}
            </Typography>
            {challenge.isMine && <Chip size="small" color="primary" icon={<Edit />} label={t('mine.yours')} sx={{ justifySelf: 'start' }} />}
            {challenge.published && <>
                <Stack direction="row" flexWrap="wrap" gap={0.5}>
                    <DifficultyChip difficulty={challenge.difficulty} />
                    {challenge.categories.map(category => <Chip key={category} size="small" variant="outlined" label={t(`categories.${category}`)} />)}
                </Stack>
                <RatingSummary avg={challenge.stats.ratingAvg} count={challenge.stats.ratingCount} />
                <Stack direction="row" flexWrap="wrap" gap={2} sx={{ opacity: 0.75 }}>
                    <Stack direction="row" alignItems="center" gap={0.5}><PlayArrow fontSize="small" aria-hidden /><Typography variant="caption">{t('plays', { count: challenge.stats.plays })}</Typography></Stack>
                    <Stack direction="row" alignItems="center" gap={0.5}><ChatBubbleOutline fontSize="small" aria-hidden /><Typography variant="caption">{t('comments', { count: challenge.stats.commentCount })}</Typography></Stack>
                    <Typography variant="caption">{t('favorites.count', { count: challenge.stats.favoriteCount })}</Typography>
                </Stack>
            </>}
        </CardContent>
    </>

    return <Card data-testid="community-card" sx={{ display: 'flex', flexDirection: 'column', height: '100%', position: 'relative' }}>
        {challenge.isMine && onEdit && <Box sx={{ position: 'absolute', top: 8, left: 8, zIndex: 1, borderRadius: '50%', backgroundColor: 'background.paper', boxShadow: 1 }}>
            <Tooltip title={t('edit.tooltip')}>
                <IconButton aria-label={t('edit.tooltip')!} data-testid="edit-own" onClick={event => { event.preventDefault(); event.stopPropagation(); onEdit() }}>
                    <Edit fontSize="inherit" />
                </IconButton>
            </Tooltip>
        </Box>}
        {onToggleFavorite && <Box sx={{ position: 'absolute', top: 8, right: 8, zIndex: 1, borderRadius: '50%', backgroundColor: 'background.paper', boxShadow: 1 }}>
            <FavoriteButton isFavorite={challenge.isFavorite} onToggle={onToggleFavorite} />
        </Box>}
        {to ? <CardActionArea component={Link} to={to} sx={{ flexGrow: 1, display: 'block' }}>{body}</CardActionArea> : <Box sx={{ flexGrow: 1 }}>{body}</Box>}
        {footer}
    </Card>
}
