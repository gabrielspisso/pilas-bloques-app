import { Stack } from "@mui/material"
import { useLoaderData } from "react-router-dom"
import { ChallengeView } from "../challengeView/ChallengeView"
import { Header } from "../header/Header"
import { EMBER_IMPORTED_CHALLENGE_PATH } from "../ImportedChallengeView"
import { SerializedChallenge } from "../serializedChallenge"
import { CreatorViewHeader } from "./Editor/CreatorViewMode"

export const SharedChallengeView = () => {
    const challenge = useLoaderData() as SerializedChallenge

    // The header sits above the challenge: together they are one window high, not a window plus a header.
    return <Stack height="100%">
        <Header CenterComponent={<CreatorViewHeader title={challenge?.title} />} />
        <ChallengeView fill path={EMBER_IMPORTED_CHALLENGE_PATH} serializedChallenge={challenge} />
    </Stack>
}

