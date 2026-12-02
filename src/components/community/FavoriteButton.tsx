import { Favorite, FavoriteBorder } from "@mui/icons-material"
import { IconButton, Tooltip } from "@mui/material"
import { useTranslation } from "react-i18next"

type FavoriteButtonProps = {
    isFavorite: boolean
    onToggle: () => void
    size?: 'small' | 'medium'
}

/** The heart that saves a challenge. It never follows the link of the card it sits on. */
export const FavoriteButton = ({ isFavorite, onToggle, size = 'medium' }: FavoriteButtonProps) => {
    const { t } = useTranslation('community')
    const label = t(isFavorite ? 'favorites.remove' : 'favorites.add')

    return <Tooltip title={label}>
        <IconButton size={size} color={isFavorite ? 'error' : 'default'} aria-label={label} aria-pressed={isFavorite}
            data-testid="favorite-button"
            onClick={event => { event.preventDefault(); event.stopPropagation(); onToggle() }}>
            {isFavorite ? <Favorite fontSize="inherit" /> : <FavoriteBorder fontSize="inherit" />}
        </IconButton>
    </Tooltip>
}
