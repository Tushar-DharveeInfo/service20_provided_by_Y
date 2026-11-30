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

import { IDeploymentEnv } from './shared/allinterface/IApiResponse';
import { AppContainer } from './appcontainer/AppContainer';

import type { IFeatureItem, IUserAuthSession } from './shared/context/allinterface/IMainApp';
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

const fnFormatFeature = (record: Record<string, any>) => {

    const toFeatureId = (value: string | number | undefined): string =>
        value === undefined || value === null ? "" : String(value);
    const toBool = (value: string | boolean | undefined, defaultValue = false): boolean => {
        if (typeof value === "boolean") return value;
        if (value === "1" || value === "true") return true;
        if (value === "0" || value === "false") return false;
        return defaultValue;
    };
    const featureId = toFeatureId(record._Feature ?? record.Feature);
    const menuId = toFeatureId(record.MenuID ?? featureId);

    return {
        ...record,
        EntityName: record.EntityName ?? "Feature",
        MenuID: menuId,
        _Feature: featureId,
        Label: record.Label ?? "",
        Tooltip: record.Tooltip ?? "",
        SortOrder: record.SortOrder,
        DefaultQA: toBool(record.DefaultQA),
        Secured: toBool(record.Secured),
        NodeType: record.NodeType ?? "",
        FeatureTag: record.FeatureTag ?? "",
        FilterForm: record.FilterForm ?? "",
        SearchPrompt: record.SearchPrompt ?? null,
        IsNZ: toBool(record.IsNZ, true),
        // serviceFeature.json often omits EntID; empty EntID makes every menu group match as "selected" and open.
        EntID: record.EntID ? String(record.EntID) : featureId,
        RecID: record.RecID ? String(record.RecID) : featureId,
        LastUpdated: record.LastUpdated ?? "",
    };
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

        const initializeData = async () => 
        {
            if (!mainAppContext.deploymentVars.length) {
                reportFatalError("Deployment variables are not loaded.");
                return;
            }
            if (!mainAppContext.ap?.length) {
                return;
            }

            try 
            {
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
            catch (err)
            {
                console.error("Error initializing app bootstrap data:", err);
                reportFatalError("Failed to load features from smFeatures.json.");
                return;
            }
        };

        void initializeData();
    }, [isDeploymentVarsLoaded, mainAppContext.deploymentVars, mainAppContext.ap]);

    // useEffect(() => {
    //     const loadDeploymentVars = async () => {
    //         try {
    //             let configObj: Record<string, unknown> =
    //                 (window as Window & { APP_CONFIG?: Record<string, unknown>; appSettings?: Record<string, unknown> }).APP_CONFIG
    //                 ?? (window as Window & { appSettings?: Record<string, unknown> }).appSettings
    //                 ?? {};

    //             if (Object.keys(configObj).length === 0) {
    //                 try {
    //                     const resp = await fetch('/config.js');
    //                     if (resp.ok) {
    //                         const scriptContent = await resp.text();
    //                         const fn = new Function('window', scriptContent);
    //                         fn(window);
    //                         configObj =
    //                             (window as Window & { APP_CONFIG?: Record<string, unknown>; appSettings?: Record<string, unknown> }).APP_CONFIG
    //                             ?? (window as Window & { appSettings?: Record<string, unknown> }).appSettings
    //                             ?? {};
    //                     }
    //                 } catch (fetchErr) {
    //                     console.warn("Failed to fetch /config.js:", fetchErr);
    //                 }
    //             }

    //             const appConfig: IDeploymentEnv[] = Object.entries(configObj).map(
    //                 ([key, value]) => ({
    //                     key,
    //                     value: String(value)
    //                 })
    //             );

    //             if (appConfig.length === 0) {
    //                 throw new Error("Environment configuration not found in config.js.");
    //             }

    //             mainAppContext.setDeploymentVars(appConfig);
    //             setIsDeploymentVarsLoaded(true);
    //         } catch (error) {
    //             reportFatalError(
    //                 error instanceof Error
    //                     ? error.message
    //                     : "Failed to load environment configuration."
    //             );
    //             setIsDeploymentVarsLoaded(false);
    //             setIsSessionCreated(false);
    //         }
    //     };

    //     void loadDeploymentVars();
    // }, []);

    // useEffect(() => {
    //     if (!isDeploymentVarsLoaded) return;

    //     const isMountedRef = { current: true };

    //     const initializeData = async () => {
    //         if (!mainAppContext.deploymentVars.length) {
    //             reportFatalError("Deployment variables are not loaded.");
    //             return;
    //         }
    //         if (!isMountedRef.current) return;

    //         let featureRecords: IFeatureItem[] = [];
    //         try {
    //             const response = await fetch('/serviceFeature.json');
    //             if (!response.ok) {
    //                 throw new Error(`Failed to fetch /serviceFeature.json: ${response.status}`);
    //             }
    //             const rawFeatures = await response.json();
    //             if (Array.isArray(rawFeatures)) {
    //                 featureRecords = rawFeatures.map(fnFormatFeature) as IFeatureItem[];
    //             } else {
    //                 throw new Error("serviceFeature.json is not an array");
    //             }
    //         } catch (err) {
    //             console.error("Error loading serviceFeature.json:", err);
    //             reportFatalError("Failed to load features from serviceFeature.json");
    //             return;
    //         }

    //         if (!featureRecords.length) {
    //             reportFatalError("Features table is empty");
    //             return;
    //         }

    //         mainAppContext.setFeatureRecords(featureRecords);
    //         const role =  (user.claims as any)?.toolboxRole || "";

    //         // let bid = user.email?.split('@')[1]?.trim().toLowerCase().split('.')[0] ?? "";
    //         // let cid = user.email ?? user.id;

    //         // const bidCidMap = getBidCidMap(user.id, user.email ?? "");
    //         // debugger

    //         // const bidCid = {
    //         //     bid: "bid_109",
    //         //     cid: "cid_bid_109_1"
    //         // };
    //         // bid = bidCid?.bid;
    //         // cid = bidCid?.cid;

    //         const authSession: IUserAuthSession = {
    //             id: user.id,
    //             username: user.username,
    //             displayName: user.displayName,
    //             email: user.email ?? null,
    //             phoneNumber: user.phoneNumber ?? null,
    //             authType: String(user.authType ?? ""),
    //             tenantNickname: user.tenantNickname ?? null,
    //             bucketName: mainAppContext.deploymentVars[0]?.BUCKET_NAME ?? mainAppContext.deploymentVars[0]?.FIREBASE_BUCKET ?? 'n20-bucket-01',
    //             baseFolder: mainAppContext.deploymentVars[0]?.BASE_FOLDER ?? 'sm',
    //             bid: user.tenantNickname ?? "", 
    //             cid: user.email ?? "",

    //             authrole: role,
    //             toolboxRole: (user.claims as any)?.toolboxRole ?? (user as any)?.toolboxRole ?? role,
    //             permittedapps,
    //             claims: user.claims ?? null,
    //             isAuthenticated: true,
    //             ProductName: (user as any)?.ProductName ?? (user as any)?.productName ?? "NetZoom",
    //         };

    //         mainAppContext.setAuthSession(authSession);

    //         sessionContext.setSessionList([]);
    //         setIsSessionCreated(true);

    //         try {
    //             onSuccess();
    //         } catch (error) {
    //             console.error("Error in onSuccess callback:", error);
    //         }
    //     };

    //     void initializeData();

    //     const root = document.documentElement;
    //     root.style.setProperty("--node_height", NodeHeight);
    //     root.style.setProperty("--submenu_height", SubMenuHeight);

    //     return () => {
    //         isMountedRef.current = false;
    //     };
    // }, [isDeploymentVarsLoaded, mainAppContext.deploymentVars]);


    // console.log('Y-[NzAppService]-mainAppContext', mainAppContext);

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
