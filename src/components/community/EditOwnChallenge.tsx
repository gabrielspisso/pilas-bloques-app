import { Button, Dialog, DialogActions, DialogContent } from "@mui/material"
import { useState } from "react"
import { useTranslation } from "react-i18next"
import { useNavigate } from "react-router-dom"
import { LocalStorage } from "../../localStorage"
import { PilasBloquesApi } from "../../pbApi"
import { SerializedChallenge } from "../serializedChallenge"
import { creatorFileOf } from "./community"

/**
 * Opens one of my challenges in the creator to edit it. Saving there updates the same challenge
 * (and the community keeps its publication). If the creator holds a different draft it asks first.
 */
export const useEditOwnChallenge = () => {
    const { t } = useTranslation('community')
    const navigate = useNavigate()
    const [pending, setPending] = useState<SerializedChallenge | null>(null)
    const [failed, setFailed] = useState(false)

    const open = (challenge: SerializedChallenge) => {
        LocalStorage.saveCreatorChallenge(challenge)
        // What the creator opens is exactly what the server has, until the first edit.
        LocalStorage.saveCreatorSynced(challenge.sharedId ?? null)
        navigate('/creador/editar')
    }

    const edit = async (sharedId: string) => {
        setFailed(false)
        try {
            const challenge = creatorFileOf(await PilasBloquesApi.getSharedChallenge(sharedId))
            const draft = LocalStorage.getCreatorChallenge()
            if (draft && draft.sharedId !== sharedId) setPending(challenge)
            else open(challenge)
        } catch {
            setFailed(true)
        }
    }

    const dialog = <Dialog open={!!pending} onClose={() => setPending(null)}>
        <DialogContent>{t('edit.confirm')}</DialogContent>
        <DialogActions>
            <Button onClick={() => setPending(null)}>{t('edit.cancel')}</Button>
            <Button variant="contained" color="warning" data-testid="edit-replace" onClick={() => pending && open(pending)}>{t('edit.replace')}</Button>
        </DialogActions>
    </Dialog>

    return { edit, dialog, failed }
}
