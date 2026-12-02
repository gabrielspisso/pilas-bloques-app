import { Button, Container, Stack, Typography } from "@mui/material"
import { useTranslation } from "react-i18next"
import { Link } from "react-router-dom"
import { Header } from "../components/header/Header"

/** Shown instead of the screens that need a server (accounts, the old Ember views). */
export const ReadOnlyNotice = () => {
    const { t } = useTranslation('home')
    return <>
        <Header />
        <Container maxWidth="sm" data-testid="read-only-notice" sx={{ mt: 6 }}>
            <Stack gap={2} alignItems="flex-start">
                <Typography variant="h4" component="h1">{t('staticDump.noticeTitle')}</Typography>
                <Typography>{t('staticDump.noticeText')}</Typography>
                <Button variant="contained" component={Link} to="/">{t('staticDump.goHome')}</Button>
            </Stack>
        </Container>
    </>
}
