import { Stack, Typography } from "@mui/material"
import { Link } from "react-router-dom";
import { CreatorCard } from "./CreateChallengeCard"
import { ImportChallengeCard } from "./ImportChallengeCard"
import styles from "./home.module.css"
import { useTranslation } from "react-i18next"
import PaintbrushIcon from "./PaintBrushIcon";
import { Groups } from "@mui/icons-material";

const CreateChallengeCard = () => {
    const {t} = useTranslation("home")

	return (
		<Link to="creador/seleccionar">
        	<CreatorCard visibleBadge={true} text={t("cards.creator")} color="#ffffff" icon={PaintbrushIcon} />
    	</Link>
	)
}

const CommunityCard = () => {
    const {t} = useTranslation("home")

	return (
		<Link to="comunidad" data-testid="home-community-card">
        	<CreatorCard text={t("cards.community")} color="#ffffff" icon={Groups} />
    	</Link>
	)
}

export const CreatorCards = () => {
	const {t} = useTranslation("home")
	
	return <>
			<Typography className={styles.title} variant="h5">{t("creatorTitle")}</Typography>
			<Stack direction="row" className={styles["home-container"]}>
				<CreateChallengeCard />
				<ImportChallengeCard />
				<CommunityCard />
			</Stack>
		</>
}


