import { CssBaseline, ThemeProvider } from '@mui/material';
import React, { useEffect } from 'react';
import './App.css';
import { createHashRouter, RouterProvider, Outlet } from "react-router-dom";
import { Home } from './components/home/Home';
import { PBError } from './components/pageNotFound/PBError';
import { ChallengeById, ChallengeByName } from './components/EmberChallengeView';
import { BookView } from './components/book/BookView';
import { ImportedChallengeView } from './components/ImportedChallengeView';
import { About } from './components/about/About';
import { PageNotFound } from './components/pageNotFound/PageNotFound';
import { ChangePasswordLoader, PasswordRecovery } from './components/users/passwordRecovery/PasswordRecovery';
import { Register } from './components/users/register/Register';
import { ActorSelection } from './components/creator/ActorSelection/ActorSelection';
import { CreatorEditor } from './components/creator/Editor/Editor';
import { useLocation } from 'react-router-dom';
import ReactGA from "react-ga4";
import { CreatorViewMode } from './components/creator/Editor/CreatorViewMode';
import { EmberCreatorViewMode } from './components/creator/Editor/EmberCreatorViewMode';
import { useThemeContext } from './theme/ThemeContext';
import { SharedChallengeView } from './components/creator/SharedChallengeView';
import { PilasBloquesApi } from './pbApi';
import { ChallengeView } from './components/challengeView/ChallengeView';
import { PBSession } from './pbSession';
import { PBD_PATH, PBDView } from './components/pbd/PBDView'; // FIX TEMPORAL PBD
import { CommunityPage } from './components/community/CommunityPage';
import { CommunityChallengePage } from './components/community/CommunityChallengePage';
import { StaticDumpBanner } from './staticDump/StaticDumpBanner';
import { readOnlyOr } from './staticDump/readOnlyRoute';
import { isStaticDump } from './staticDump/staticDump';

const AnalyticsComponent = () => {
  const location = useLocation();
  
  useEffect(() => {
    if(ReactGA.isInitialized) {
      ReactGA.send({ hitType: "pageview", page: location.pathname});
    }
  }, [location])

  return <>
    <StaticDumpBanner />
    <Outlet />
  </>
}

const router = createHashRouter([{
  element:<AnalyticsComponent/>, 
  children: [
  {
    path: "",
    element: <Home/>,
    errorElement: <PBError />
  },
  {
    path: "/desafio/guardado/:id",
    element: <SharedChallengeView/>,
    errorElement: <PBError />,
    loader: async ({ params }) => {
      const challenge = await PilasBloquesApi.getSharedChallenge(params.id!);
      return challenge
    },
  },
  {
    path: "/libros/:id",
    element: <BookView/>,
    errorElement: <PBError />
  },
  {
    path: "/desafio/:id",
    element: <ChallengeView/>,
    errorElement: <PBError />
  },
  {
    path: "/desafioEmber/:id",
    element: readOnlyOr(<ChallengeById/>),
    errorElement: <PBError />,
    // The old Ember player needs the server: the read-only copy shows a notice instead.
    loader: isStaticDump() ? undefined : async() => {
      await PBSession.saveUserIP()
      return null
    }
  },
  {
    path: "/desafios/:challengeName",
    element: <ChallengeByName />,
    errorElement: <PBError />
  },
  {
    path: "/desafioImportado",
    element: <ImportedChallengeView/>,
    errorElement: <PBError />
  },
  {
    path: "/acercade",
    element: <About/>
  },
  { // FIX TEMPORAL PBD
    path: PBD_PATH,
    element: <PBDView/>
  },
  {
    path: "/establecer-contrasenia",
    element: readOnlyOr(<ChangePasswordLoader/>),
    loader: isStaticDump() ? undefined : async ({ request }) => {
      const url = new URL(request.url);
      const token = url.searchParams.get("token");
      return await PilasBloquesApi.isValidToken(token!);
    },
  },
  {
    path: "/recuperar-contrasenia",
    element: readOnlyOr(<PasswordRecovery/>)
  },
  {
    path: "/registrar",
    element: readOnlyOr(<Register/>)
  },
  {
    path: "/comunidad",
    element: <CommunityPage/>,
    errorElement: <PBError />
  },
  {
    path: "/comunidad/:id",
    element: <CommunityChallengePage/>,
    errorElement: <PBError />
  },
  {
    path: "/creador/seleccionar",
    element: <ActorSelection/>
  },
  {
    path: "/creador/editar",
    element: <CreatorEditor/>
  },
  {
    path: "/creador/ver",
    element: <CreatorViewMode/>
  },
  {
    path: "/creador/verEmber",
    element: readOnlyOr(<EmberCreatorViewMode/>)
  },
  {
    path: "*",
    element: <PageNotFound/>
  }
]}]);


function App() {

  const { theme } = useThemeContext()

  return (
    <React.Fragment>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <RouterProvider router={router}/>
      </ThemeProvider>
    </React.Fragment>
  );
}

export default App;