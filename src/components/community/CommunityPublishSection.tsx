import { Alert, Button, Chip, Stack, Typography } from "@mui/material"
import { Groups } from "@mui/icons-material"
import { useEffect, useState } from "react"
import { useTranslation } from "react-i18next"
import { Link } from "react-router-dom"
import { LocalStorage } from "../../localStorage"
import { PilasBloquesApi } from "../../pbApi"
import { communityChallengePath, isLoggedIn, suggestedCategories } from "./community"
import { CurrentPublication, PublishDialog } from "./PublishDialog"

/** Inside "Share challenge": publish the shared challenge in the community, or manage its publication. */
export const CommunityPublishSection = ({ sharedId }: { sharedId?: string }) => {
    const { t } = useTranslation('community')
    const [current, setCurrent] = useState<CurrentPublication | undefined>(undefined)
    const [open, setOpen] = useState(false)
    const logged = isLoggedIn()

    useEffect(() => {
        if (!sharedId || !logged) return
        PilasBloquesApi.myCommunityChallenges()
            .then(({ items }) => {
                const mine = items.find(item => item.sharedId === sharedId)
                setCurrent(mine?.published && mine.difficulty ? { categories: mine.categories, difficulty: mine.difficulty } : null)
            })
            .catch(() => setCurrent(null))
    }, [sharedId, logged])

    if (!sharedId || !logged) return <Typography variant="caption" sx={{ mt: 2 }} data-testid="community-publish-hint">{t('publish.loginRequired')}</Typography>

    // Publishing shows what the server has, so the current version is saved first.
    const saveCurrentVersion = () => PilasBloquesApi.saveChallenge(LocalStorage.getCreatorChallenge()!)

    return <Stack gap={1} sx={{ mt: 2, pt: 2, borderTop: 1, borderColor: 'divider' }} data-testid="community-publish-section">
        <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap">
            <Groups aria-hidden />
            <Typography variant="subtitle1" component="h3">{t('publish.title')}</Typography>
            {current !== undefined && <Chip size="small" color={current ? 'success' : 'default'} label={t(current ? 'mine.published' : 'mine.notPublished')} />}
        </Stack>
        <Typography variant="body2">{current ? t('publish.published') : t('publish.intro')}</Typography>
        <Stack direction="row" gap={1} flexWrap="wrap">
            <Button variant="contained" disabled={current === undefined} onClick={() => setOpen(true)} data-testid="community-publish-open">
                {t(current ? 'publish.manage' : 'publish.button')}
            </Button>
            {current && <Button component={Link} to={communityChallengePath(sharedId)}>{t('publish.view')}</Button>}
        </Stack>
        {current === null && <Alert severity="info" variant="outlined">{t('publish.savesFirst')}</Alert>}
        <PublishDialog open={open} onClose={() => setOpen(false)} sharedId={sharedId} current={current ?? null}
            suggested={suggestedCategories(LocalStorage.getCreatorChallenge())} beforePublish={saveCurrentVersion} onChange={setCurrent} />
    </Stack>
}
