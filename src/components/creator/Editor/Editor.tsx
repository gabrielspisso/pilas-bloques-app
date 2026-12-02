import { Box, Stack, Tab, Tabs, useMediaQuery } from "@mui/material";
import { ChallengeHeaderEdition } from "./ChallengeDetailsEdition/ChallengeHeaderEdition";
import { Header, HeaderText } from "../../header/Header";
import { SceneEdition } from "./SceneEdition/SceneEdition";
import { CreatorContext, CreatorContextProvider } from "./CreatorContext";
import { CreatorSubHeader } from "./EditorSubHeader/CreatorSubHeader";
import { useTranslation } from "react-i18next";
import { DiscardChallengeButton } from "./ActionButtons/DiscardChallengeButton";
import { EmberPreviewButton } from "./ActionButtons/EmberPreviewButton";
import { currentEmberSignals, shouldShowEmberPreview } from "./ActionButtons/emberPreview";
import { PreviewButton } from "./ActionButtons/PreviewButton";
import { BetaBadge } from "../BetaBadge";
import { useThemeContext } from "../../../theme/ThemeContext";
import { useNavigate } from "react-router-dom";
import { LocalStorage } from "../../../localStorage";
import { useContext, useEffect, useState } from "react";
import { ShareButton } from "./ActionButtons/ShareChallenge/ShareButton";
import { UndoRedoButtons } from "./EditorSubHeader/UndoRedoButtons";
import { AutosaveStatus } from "./EditorSubHeader/AutosaveStatus";
import { SharedChallengeStatus } from "./EditorSubHeader/SharedChallengeStatus";
import { CreatorThemeProvider, creatorPageBackground } from "../../../theme/creatorTheme";
import { CreatorMode, CreatorModeSwitch, SIDE_BY_SIDE_MIN_WIDTH, useCreatorMode } from "./CreatorMode";
import { CreatorLivePreview } from "./CreatorLivePreview";
import { CreatorTutorial } from "./CreatorTutorial";
import { AiSessionProvider } from "../ai/AiSessionProvider";
import { AiSharingIndicator } from "../ai/AiFunctions";
import { isStaticDump } from "../../../staticDump/staticDump";

export const CreatorEditor = () => {
  const { darkModeEnabled } = useThemeContext()

  const { t } = useTranslation('creator')

  const navigate = useNavigate()

  const challengeExists = LocalStorage.getCreatorChallenge()

  // Development only, and hidden unless asked for (?ember=1 or localStorage PB_SHOW_EMBER=1).
  const shouldShow = !isStaticDump() && shouldShowEmberPreview(currentEmberSignals())

  const [mode, setMode] = useCreatorMode()

  useEffect(() => {
    if (!challengeExists) navigate('/creador/seleccionar')
  }, [challengeExists, navigate])

  return (
    <>
      {challengeExists ?
        (<CreatorContextProvider>
          <CreatorThemeProvider>
          <AiSessionProvider>
          <Stack alignItems="center" height="inherit" sx={{ backgroundColor: creatorPageBackground(darkModeEnabled) }}>
            <Header CenterComponent={<HeaderText text={t("editor.editorHeader")} />}
              SubHeader={<EditorSubHeader viewButton={shouldShow ? <EmberPreviewButton /> : undefined} reactViewButton={<PreviewButton />} showHistory
                modeSwitch={<CreatorModeSwitch mode={mode} onChange={setMode} />} />} />
            <CreatorWorkspace mode={mode} onRequestTestMode={() => setMode('test')} />
            <CreatorTutorial />
          </Stack>
          </AiSessionProvider>
          </CreatorThemeProvider>
        </CreatorContextProvider>
        ) : <></>}
    </>

  )
}

const EditionPanel = () =>
  <Stack width="100%" data-testid="creator-edition-panel" sx={{ flex: 1, minHeight: 0, minWidth: 0, overflow: 'auto' }}>
    <ChallengeHeaderEdition />
    {/* The board area takes the rest of the height; the floor keeps it usable on very short windows
        (then the panel scrolls). The board computes its cells from this space (computeCellSize). */}
    <Box sx={{ flex: '1 1 0', minHeight: { xs: 420, sm: 300 }, minWidth: 0 }} data-testid="creator-board-area">
      <SceneEdition />
    </Box>
  </Stack>

/**
 * "editor": only the edition panel, the scene engine is not loaded.
 * "test": edition panel and live preview side by side from SIDE_BY_SIDE_MIN_WIDTH, two tabs below it.
 * Both modes read the same CreatorContext, so switching keeps the selected tool, scenario and texts.
 */
export const CreatorWorkspace = ({ mode, onRequestTestMode }: { mode: CreatorMode, onRequestTestMode?: () => void }) => {
  const { t } = useTranslation('creator')
  const sideBySide = useMediaQuery(`(min-width:${SIDE_BY_SIDE_MIN_WIDTH}px)`)
  const [tab, setTab] = useState<'edit' | 'try'>('edit')
  const { previewProgram } = useContext(CreatorContext)

  // A program sent to the preview shows it: test mode and, on narrow screens, the "try" tab.
  useEffect(() => {
    if (!previewProgram) return
    if (mode === 'editor') onRequestTestMode?.()
    setTab('try')
    // Only a new program moves the view: afterwards the user can switch modes and tabs freely.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewProgram])

  if (mode === 'editor') return <EditionPanel />

  if (sideBySide) return <Stack direction="row" width="100%" spacing={1} sx={{ flex: 1, minHeight: 0, padding: 1 }}>
    <EditionPanel />
    <Box sx={{ flex: 1, minWidth: 0, minHeight: 0 }}><CreatorLivePreview /></Box>
  </Stack>

  return <Stack width="100%" sx={{ flex: 1, minHeight: 0 }}>
    <Tabs value={tab} onChange={(_, value) => setTab(value)} variant="fullWidth" aria-label={t('editor.mode.tabsLabel')!}
      sx={{ backgroundColor: 'background.paper' }}>
      <Tab value="edit" label={t('editor.mode.editTab')} id="creator-tab-edit" aria-controls="creator-tabpanel" data-testid="creator-tab-edit" />
      <Tab value="try" label={t('editor.mode.tryTab')} id="creator-tab-try" aria-controls="creator-tabpanel" data-testid="creator-tab-try" />
    </Tabs>
    <Stack role="tabpanel" id="creator-tabpanel" aria-labelledby={`creator-tab-${tab}`} sx={{ flex: 1, minHeight: 0 }}>
      {tab === 'edit' ? <EditionPanel /> : <CreatorLivePreview />}
    </Stack>
  </Stack>
}

type EditorSubHeaderProps = {
  viewButton: React.ReactNode
  reactViewButton?: React.ReactNode
  showHistory?: boolean
  modeSwitch?: React.ReactNode
}

export const EditorSubHeader = (props: EditorSubHeaderProps) =>
  <CreatorSubHeader>
    <DiscardChallengeButton />
    {props.showHistory && <UndoRedoButtons />}
    {props.showHistory && <AutosaveStatus />}
    {props.showHistory && <SharedChallengeStatus />}
    {props.modeSwitch}
    {!isStaticDump() && <AiSharingIndicator />}
    {props.viewButton}
    {props.reactViewButton}
    <ShareButton />
  </CreatorSubHeader>
