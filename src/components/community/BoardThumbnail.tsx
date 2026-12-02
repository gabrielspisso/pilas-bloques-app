import { Box } from "@mui/material"
import { cellBackgroundPath, piecePath } from "../creator/boardImage"
import { objectsInCell } from "../creator/Editor/SceneEdition/mapUtils"
import { SceneType } from "../serializedChallenge"

type BoardThumbnailProps = {
    sceneType: string
    map: string[][]
    /** Width of the whole board in px; cells are square. */
    maxWidth?: number
    label?: string
}

/** A small, static picture of a board, made with the creator's own cell and piece images. */
export const BoardThumbnail = ({ sceneType, map, maxWidth = 240, label }: BoardThumbnailProps) => {
    const rows = map.length
    const columns = Math.max(1, ...map.map(row => row.length))
    const type = sceneType as SceneType
    const cellSize = Math.floor(maxWidth / Math.max(columns, rows))

    return <Box role="img" aria-label={label} data-testid="board-thumbnail"
        sx={{
            display: 'grid',
            // Never wider than its container (phones), never larger than maxWidth; cells stay square.
            gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
            gap: '1px',
            width: `min(${cellSize * columns + 8}px, 100%)`,
            boxSizing: 'border-box',
            margin: '0 auto',
            padding: '4px',
            borderRadius: 1,
            backgroundColor: 'rgba(0,0,0,0.25)'
        }}>
        {map.flatMap((row, r) => Array.from({ length: columns }, (_, c) => {
            const pieces = objectsInCell(row[c] ?? '-')
            return <Box key={`${r}-${c}`} aria-hidden sx={{
                position: 'relative',
                aspectRatio: '1',
                backgroundImage: `url(${cellBackgroundPath(type)})`,
                backgroundSize: 'cover'
            }}>
                {pieces.map((piece, index) =>
                    <Box component="img" key={piece + index} src={piecePath(type, piece)} alt="" loading="lazy"
                        sx={{
                            position: 'absolute',
                            // Several objects in one cell share it, like on the creator board.
                            width: pieces.length > 1 ? '60%' : '90%',
                            height: pieces.length > 1 ? '60%' : '90%',
                            left: pieces.length > 1 ? `${index * 40 / (pieces.length - 1)}%` : '5%',
                            top: pieces.length > 1 ? `${index * 40 / (pieces.length - 1)}%` : '5%',
                            objectFit: 'contain'
                        }} />)}
            </Box>
        }))}
    </Box>
}
