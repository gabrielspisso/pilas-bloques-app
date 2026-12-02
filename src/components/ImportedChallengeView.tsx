import { ChallengeTitleText } from "./creator/ChallengeTitleText";
import { Link, useLocation } from "react-router-dom";
import { ChallengeView } from "./challengeView/ChallengeView";
import { Header } from "./header/Header";
import { SerializedChallenge } from "./serializedChallenge";
import { Stack, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import { PBreadcrumbs } from "./PBreadcrumbs";

export const EMBER_IMPORTED_CHALLENGE_PATH = "desafio/react-imported-challenge"


export const ImportedChallengeView = () => {
    const location = useLocation();
    const importedChallenge: SerializedChallenge | undefined = location.state;

    // The header sits above the challenge: together they are one window high, not a window plus a header.
    return <Stack height="100%">
        <Header CenterComponent={<ImportedChallengeViewBreadcrumb importedChallenge={importedChallenge} />} />
        <ChallengeView fill path={EMBER_IMPORTED_CHALLENGE_PATH} serializedChallenge={importedChallenge} />
    </Stack>
}

const ImportedChallengeViewBreadcrumb = ({ importedChallenge }: { importedChallenge: SerializedChallenge | undefined }) => {

    const { t } = useTranslation("creator")

    if (!importedChallenge) throw new Error("No hay desafio importado :(")

    return <PBreadcrumbs>
        <Link to="/" style={{ textDecoration: 'none' }}>
            <Typography>{t("importedChallengedHeader")}</Typography>
        </Link>

        <ChallengeTitleText title={importedChallenge.title} />

    </PBreadcrumbs>
}