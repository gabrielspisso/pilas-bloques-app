import { Favorite, FavoriteBorder } from "@mui/icons-material"
import { IconButton, Tooltip } from "@mui/material"
import { useTranslation } from "react-i18next"
import { isStaticDump } from "../../staticDump/staticDump"

type FavoriteButtonProps = {
    isFavorite: boolean
    onToggle: () => void
    size?: 'small' | 'medium'
}

/** The heart that saves a challenge. It never follows the link of the card it sits on. */
export const FavoriteButton = ({ isFavorite, onToggle, size = 'medium' }: FavoriteButtonProps) => {
    const { t } = useTranslation('community')
    const { t: tHome } = useTranslation('home')
    // The read-only copy has no accounts: the heart stays, disabled, and says why.
    const readOnly = isStaticDump()
    const label = readOnly ? tHome('staticDump.readOnly') : t(isFavorite ? 'favorites.remove' : 'favorites.add')

    return <Tooltip title={label}>
        <span><IconButton size={size} disabled={readOnly} color={isFavorite ? 'error' : 'default'} aria-label={label} aria-pressed={isFavorite}
            data-testid="favorite-button"
            onClick={event => { event.preventDefault(); event.stopPropagation(); onToggle() }}>
            {isFavorite ? <Favorite fontSize="inherit" /> : <FavoriteBorder fontSize="inherit" />}
        </IconButton></span>
    </Tooltip>
}
