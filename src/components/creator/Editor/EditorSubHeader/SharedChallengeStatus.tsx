import { CloudDone, CloudUpload, Edit } from "@mui/icons-material"
import { Button, Chip, Snackbar, Stack, Tooltip, Typography } from "@mui/material"
import { useContext, useState } from "react"
import { useTranslation } from "react-i18next"
import { LocalStorage } from "../../../../localStorage"
import { PilasBloquesApi } from "../../../../pbApi"
import { isStaticDump } from "../../../../staticDump/staticDump"
import { useThemeContext } from "../../../../theme/ThemeContext"
import { usePublishChecklist } from "../ActionButtons/ShareChallenge/PublishChecklist"
import { CreatorContext } from "../CreatorContext"

/**
 * For a challenge that was already shared: says that the real challenge is being edited, whether its changes
 * reached it, and saves them. The autosave next to it only keeps a copy in this browser.
 */
export const SharedChallengeStatus = () => {
    const { t } = useTranslation('creator')
    const { isSmallScreen } = useThemeContext()
    const { sharedId, setSharedId, lastSavedAt } = useContext(CreatorContext)
    const { disabledReason } = usePublishChecklist()
    // Known to match the server when opened from the community or right after saving; unknown otherwise.
    const [matchedServer, setMatchedServer] = useState(() => !!sharedId && LocalStorage.getCreatorSynced() === sharedId)
    const [savedAt, setSavedAt] = useState<number | null>(null)
    const [saving, setSaving] = useState(false)
    const [failed, setFailed] = useState(false)
    const [justSaved, setJustSaved] = useState(false)
    const loggedIn = !!LocalStorage.getUser()

    // Saving changes to a shared challenge needs a server: not in the read-only copy.
    if (!sharedId || isStaticDump()) return null

    const editedSinceSaving = lastSavedAt !== null && (savedAt === null || savedAt < lastSavedAt)
    const saved = matchedServer && !editedSinceSaving

    const save = async () => {
        setSaving(true)
        setFailed(false)
        try {
            const result = await PilasBloquesApi.saveChallenge(LocalStorage.getCreatorChallenge()!)
            setSharedId(result.sharedId!)
            LocalStorage.saveCreatorSynced(result.sharedId!)
            setMatchedServer(true)
            setSavedAt(Date.now())
            setJustSaved(true)
        } catch {
            setFailed(true)
        } finally {
            setSaving(false)
        }
    }

    const blocked = !loggedIn ? t('editor.shared.loginNeeded') : disabledReason

    return <Stack direction="row" alignItems="center" gap={1} data-testid="shared-status" aria-label={t('editor.shared.editing')!}>
        <Tooltip title={t('editor.shared.tooltip')}>
            <Chip size="small" color="primary" variant="outlined" icon={<Edit />} label={isSmallScreen ? undefined : t('editor.shared.editing')}
                sx={isSmallScreen ? { '& .MuiChip-label': { display: 'none' }, '& .MuiChip-icon': { marginRight: '-6px' } } : undefined} />
        </Tooltip>
        <Typography component="span" variant="body2" role="status" aria-live="polite" data-testid="shared-state"
            sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, whiteSpace: 'nowrap', ...(isSmallScreen && { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }) }}>
            {saved ? <CloudDone fontSize="small" aria-hidden /> : <CloudUpload fontSize="small" aria-hidden />}
            {t(saved ? 'editor.shared.clean' : 'editor.shared.dirty')}
        </Typography>
        {blocked && <Typography variant="caption" sx={{ display: isSmallScreen ? 'none' : 'inline' }}>{blocked}</Typography>}
        <Tooltip title={blocked}>
            <span>
                <Button variant="contained" size="small" onClick={save} disabled={saving || saved || !!blocked} data-testid="shared-save"
                    sx={{ whiteSpace: 'nowrap', textTransform: 'none' }}>
                    {t('editor.shared.save')}
                </Button>
            </span>
        </Tooltip>
        {failed && <Typography variant="caption" color="error" role="alert">{t('editor.shared.error')}</Typography>}
        <Snackbar open={justSaved} autoHideDuration={2500} onClose={() => setJustSaved(false)} message={t('editor.shared.saved')} />
    </Stack>
}
