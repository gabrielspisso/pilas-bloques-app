import { Box } from "@mui/material"
import { useEffect, useState } from "react"
import { useTranslation } from "react-i18next"
import { DumpMeta, isStaticDump, loadDumpMeta } from "./staticDump"

/** A thin strip that tells this is a read-only copy, and from when. It never blocks a click. */
export const StaticDumpBanner = () => {
    const { t, i18n } = useTranslation('home')
    const [meta, setMeta] = useState<DumpMeta | null>(null)

    useEffect(() => {
        if (isStaticDump()) loadDumpMeta().then(setMeta)
    }, [])

    if (!isStaticDump()) return null

    const date = meta ? new Intl.DateTimeFormat(i18n.language, { dateStyle: 'long' }).format(new Date(meta.generatedAt)) : '…'
    const commit = process.env.VITE_GIT_SHORT_COMMIT_HASH || meta?.appCommit || ''

    return <Box role="status" data-testid="static-dump-banner"
        sx={{ position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 1500, py: 0.25, px: 1, textAlign: 'center', fontSize: 12,
            color: 'white', backgroundColor: 'rgba(0, 0, 0, 0.75)', pointerEvents: 'none' }}>
        {t('staticDump.banner', { date, commit })}
    </Box>
}
