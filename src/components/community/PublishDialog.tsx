import { Alert, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControl, FormControlLabel, FormGroup, FormHelperText, FormLabel, Radio, RadioGroup, Typography } from "@mui/material"
import { useEffect, useState } from "react"
import { useTranslation } from "react-i18next"
import { CommunityCategory, CommunityDifficulty, CommunityPublication, PilasBloquesApi } from "../../pbApi"
import { CATEGORIES, DIFFICULTIES } from "./community"

export type CurrentPublication = CommunityPublication | null

type PublishDialogProps = {
    open: boolean
    onClose: () => void
    sharedId: string
    /** The publication as it is now, or null when the challenge is not published. */
    current: CurrentPublication
    /** Pre-selected categories for a first publication. */
    suggested?: CommunityCategory[]
    /** Runs before publishing (the creator saves the current version first). */
    beforePublish?: () => Promise<unknown>
    onChange: (publication: CurrentPublication) => void
}

/** Choose categories and difficulty, then publish, update or unpublish a shared challenge. */
export const PublishDialog = ({ open, onClose, sharedId, current, suggested = [], beforePublish, onChange }: PublishDialogProps) => {
    const { t } = useTranslation('community')
    const [categories, setCategories] = useState<CommunityCategory[]>([])
    const [difficulty, setDifficulty] = useState<CommunityDifficulty>('introductory')
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState(false)

    useEffect(() => {
        if (!open) return
        setCategories(current?.categories ?? suggested)
        setDifficulty(current?.difficulty ?? 'introductory')
        setError(false)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open])

    const toggle = (category: CommunityCategory) =>
        setCategories(selected => selected.includes(category) ? selected.filter(c => c !== category) : CATEGORIES.filter(c => c === category || selected.includes(c)))

    const run = async (action: () => Promise<CurrentPublication>) => {
        setBusy(true)
        setError(false)
        try {
            onChange(await action())
            onClose()
        } catch {
            setError(true)
        } finally {
            setBusy(false)
        }
    }

    const publish = () => run(async () => {
        if (beforePublish) await beforePublish()
        const saved = await PilasBloquesApi.publishChallenge(sharedId, { categories, difficulty })
        return { categories: saved.categories, difficulty: saved.difficulty }
    })

    const unpublish = () => run(async () => {
        await PilasBloquesApi.unpublishChallenge(sharedId)
        return null
    })

    return <Dialog open={open} onClose={busy ? undefined : onClose} aria-labelledby="publish-title" maxWidth="sm" fullWidth>
        <DialogTitle id="publish-title">{t('publish.title')}</DialogTitle>
        <DialogContent>
            <Typography variant="body2" sx={{ mb: 2 }}>{t('publish.intro')}</Typography>
            <FormControl component="fieldset" error={!categories.length} sx={{ mb: 2 }}>
                <FormLabel component="legend">{t('publish.categories')}</FormLabel>
                <FormGroup row>
                    {CATEGORIES.map(category =>
                        <FormControlLabel key={category} label={t(`categories.${category}`)}
                            control={<Checkbox checked={categories.includes(category)} onChange={() => toggle(category)} inputProps={{ 'data-testid': `publish-category-${category}` } as any} />} />)}
                </FormGroup>
                <FormHelperText>{t('publish.categoriesHint')}</FormHelperText>
            </FormControl>
            <FormControl component="fieldset">
                <FormLabel component="legend">{t('publish.difficulty')}</FormLabel>
                <RadioGroup row value={difficulty} onChange={(_, value) => setDifficulty(value as CommunityDifficulty)}>
                    {DIFFICULTIES.map(option =>
                        <FormControlLabel key={option} value={option} label={t(`difficulties.${option}`)} control={<Radio inputProps={{ 'data-testid': `publish-difficulty-${option}` } as any} />} />)}
                </RadioGroup>
            </FormControl>
            {beforePublish && <Typography variant="caption" component="p" sx={{ mt: 1 }}>{t('publish.savesFirst')}</Typography>}
            {error && <Alert severity="error" sx={{ mt: 2 }}>{t('publish.error')}</Alert>}
        </DialogContent>
        <DialogActions>
            {current && <Button color="error" onClick={unpublish} disabled={busy} data-testid="unpublish-button" sx={{ mr: 'auto' }}>{t('publish.unpublish')}</Button>}
            <Button onClick={onClose} disabled={busy}>{t('detail.cancel')}</Button>
            <Button variant="contained" onClick={publish} disabled={busy || !categories.length} data-testid="publish-confirm">
                {t(current ? 'publish.update' : 'publish.publish')}
            </Button>
        </DialogActions>
    </Dialog>
}
