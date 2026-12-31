import { useCallback, useEffect, useMemo, useState } from 'react';
import { BrowserRouter as Router } from 'react-router-dom';
import { ThemeProvider, DefaultTheme } from 'styled-components';
import { ModuleRegistry as GridModuleRegistry, AllCommunityModule as GridAllCommunityModule } from 'ag-grid-community';
import './NzAppService.css';
import themes from './shared/theme-provider.json';
import { useSessionContext } from './shared/context/hooks/SessionHooks';
import { useMainAppContext } from './shared/context/hooks/MainAppHooks';
import { AppContextWrapper } from './shared/context/AppContextWrapper';
import { NodeHeight, SubMenuHeight } from './appcontainer/alldefaultprops/DefaultPropsAppContainer';
import { GlobalStyles } from './features/appqa/theme/GlobalStyles';
import { AppContainer } from './appcontainer/AppContainer'
import { FirestoreProvider, FirebaseStorageProvider, type IFirebaseStorageDeps } from '@n20a/libfsdb'
import { ServiceDataProvider } from './shared/context/contextandprovider/ServiceData'
import type { IAxiosInterceptorDeps } from '@n20a/libaxios'
import { AuthSession, getFirebaseServices } from '@n20a/libauth'
import { fnFilterPermittedFeatures } from './shared/allcommon/menu/FnFeatureNodeType';
import { createAuthSession, loadFeatureRecords, loadRuntimeConfig, parseApStringArray, toDeploymentEnv } from './shared/allcommon/NzAppBootstrap';

GridModuleRegistry.registerModules([GridAllCommunityModule]);

interface INzApp {
    uniqueName: string;
    user: AuthSession;
    fbToken?: string | null;
    onSuccess: () => void;
    onError: (error: string) => void;
}


function NzLoadContextAndVariables({ uniqueName, user, fbToken, onError, onSuccess }: INzApp) {
    // console.log('NzAppService received user:', user);

    const [selectedTheme, setSelectedTheme] = useState<DefaultTheme>(themes.data.light);
    const [isSessionCreated, setIsSessionCreated] = useState(false);
    const [isDeploymentVarsLoaded, setIsDeploymentVarsLoaded] = useState(false);

    const sessionContext = useSessionContext();
    const mainAppContext = useMainAppContext();
    const { ap, deploymentVars } = mainAppContext;

    // console.log('Y-mainAppContext:', mainAppContext);
    const permittedapps = ['saas', 'sm', 'service', "netzoom", "visiostencils"];

    const reportFatalError = useCallback(
        (message: string, err?: unknown) => {
            console.error("NzAppService fatal error:", message, err);
            onError?.(message);
        },
        [onError]
    );

    useEffect(() => {
        const loadDeploymentVars = async () => {
            try {
                const configObj = await loadRuntimeConfig();
                const appConfig = toDeploymentEnv(configObj);

                if (appConfig.length === 0) {
                    throw new Error("Environment configuration not found in config.js.");
                }

                mainAppContext.setDeploymentVars(appConfig);
                setIsDeploymentVarsLoaded(true);
            } catch (error) {
                reportFatalError(
                    error instanceof Error
                        ? error.message
                        : "Failed to load environment configuration."
                );
                setIsDeploymentVarsLoaded(false);
                setIsSessionCreated(false);
            }
        };

        void loadDeploymentVars();
    }, []);

    useEffect(() => {
        const root = document.documentElement;
        root.style.setProperty("--node_height", NodeHeight);
        root.style.setProperty("--submenu_height", SubMenuHeight);
    }, []);

    useEffect(() => {
        if (!isDeploymentVarsLoaded) return;

        const initializeData = async () => {
            if (!mainAppContext.deploymentVars.length) {
                reportFatalError("Deployment variables are not loaded.");
                return;
            }
            if (!mainAppContext.ap?.length) {
                return;
            }

            try {
                const featureRecords = await loadFeatureRecords();
                if (!featureRecords.length) {
                    reportFatalError("Features table is empty");
                    return;
                }

                const availableAppsRaw = mainAppContext.getApValue("AvailableApps");
                const availableApps = parseApStringArray(availableAppsRaw);  //it converts raw string to array of string

                if (!availableApps.length) {
                    reportFatalError("AvailableApps parameter is missing or invalid in AP configuration.");
                    return;
                }

                const smRolesRaw = mainAppContext.getApValue("SmRoles");
                const smRoles = parseApStringArray(smRolesRaw);  //it converts raw string to array of string

                if (!smRoles.length) {
                    reportFatalError("smRoles parameter is missing or invalid in AP configuration.");
                    return;
                }


                const authSession = createAuthSession({
                    user,
                    deploymentVars: mainAppContext.deploymentVars,
                    availableApps,
                    smRoles: smRoles
                });

                mainAppContext.setAuthSession(authSession);

                const initialFilteredFeatures = fnFilterPermittedFeatures(featureRecords, authSession, {
                    authSession,
                });
                mainAppContext.setFeatureRecords(initialFilteredFeatures);
                sessionContext.setSessionList([]);
                setIsSessionCreated(true);

                try {
                    onSuccess();
                } catch (error) {
                    console.error("Error in onSuccess callback:", error);
                }
            }
            catch (err) {
                console.error("Error initializing app bootstrap data:", err);
                reportFatalError("Failed to load features from smFeatures.json.");
                return;
            }
        };

        void initializeData();
    }, [isDeploymentVarsLoaded, mainAppContext.deploymentVars, mainAppContext.ap]);

    const handleThemeChange = useCallback((theme: unknown) => {
        if (typeof theme !== 'object' || theme === null || !('name' in theme)) {
            console.error('Invalid theme object');
            return;
        }

        const typedTheme = theme as DefaultTheme & { name: string };
        sessionStorage.setItem("selected_theme", typedTheme.name);
        setSelectedTheme(typedTheme);
    }, []);

    return (
        <ThemeProvider theme={selectedTheme}>
            <GlobalStyles />
            {isSessionCreated && isDeploymentVarsLoaded && (
                <AppContainer
                    isNewSession={true}
                    uniqueName={uniqueName}
                    handleThemeChange={handleThemeChange}
                />
            )}
        </ThemeProvider>
    );
}

function NzAppService(props: INzApp) {
    const [firebaseToken, setFirebaseToken] = useState<string | null>(null);

    useEffect(() => {
        const { auth } = getFirebaseServices();
        // onAuthStateChanged fires once auth state is restored from persistence
        const unsubscribe = auth.onAuthStateChanged(async (user) => {
            const token = user ? await user.getIdToken() : null;
            // console.warn('Yadav-firebaseToken:', token ? `${token.substring(0, 30)}...` : 'NULL - not signed in');
            setFirebaseToken(token);
        });
        return unsubscribe;
    }, []);

    const cfg = (window as Window & { APP_CONFIG?: Record<string, string> }).APP_CONFIG ?? {};

    const firestoreDeps = useMemo<IAxiosInterceptorDeps>(() => ({
        getBaseApiUrl: () => cfg.CLOUDRUN_URL || (import.meta.env.DEV ? 'http://localhost:8080' : ''),
        getSessionId: () => {
            const header = firebaseToken ? `Bearer ${firebaseToken}` : null;
            // console.warn('Yadav-getSessionId called, header:', header ? header.substring(0, 40) + '...' : 'NULL');
            return header;
        },
        sessionHeaderName: 'Authorization',
        defaultTimeoutMs: 30000,
    }), [firebaseToken]);

    const firebaseStorageDeps = useMemo<IFirebaseStorageDeps>(() => ({
        getFirebaseApp: () => getFirebaseServices().app,
    }), []);
    if (!firebaseToken) return null;

    return (
        <FirestoreProvider deps={firestoreDeps}>
            <FirebaseStorageProvider deps={firebaseStorageDeps}>
                <AppContextWrapper>
                    <ServiceDataProvider>
                        <Router>
                            <NzLoadContextAndVariables {...props} />
                        </Router>
                    </ServiceDataProvider>
                </AppContextWrapper>
            </FirebaseStorageProvider>
        </FirestoreProvider>
    );
}

export default NzAppService
