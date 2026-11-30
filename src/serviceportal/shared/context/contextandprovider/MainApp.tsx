import { createContext, useEffect, useMemo, useState, useCallback } from "react";
import { IFeatureForHelp, IFeatureItem, IMainApp, IUserAuthSession, IAp } from "../allinterface/IMainApp";
import { IAppContextWrapper } from "../allinterface/IAppContextWrapper";
import { useActivities, useFileDownload, useSubs } from "@n20a/libfsdb";

import { LoadJson } from "../../../shared/allcommon/LoadJson";
import {type IVssDownloadDoc } from '@n20a/libfsdb'; 
import { IDeploymentEnv } from "../../../shared/allinterface/IApiResponse";
import { useFirebaseIdToken} from '@n20a/libfsdb';
import type { IAxiosInterceptorDeps } from '@n20a/libaxios';

let featuresData: IFeatureItem[] | null = null;
let deploymentVarData: IDeploymentEnv[] | null = null;

const getfeaturesData = (): IFeatureItem[] | null => featuresData;
const getDeploymentVars = (): IDeploymentEnv[] | null => deploymentVarData;

const MainAppContext = createContext<IMainApp | undefined>(undefined);

function MainAppProvider({ children }: IAppContextWrapper) {
    const [featureRecords, setFeatureRecords] = useState<IFeatureItem[]>([]);
    const [deploymentVars, setDeploymentVars] = useState<IDeploymentEnv[]>([]);
    const [selectedFeatureForHelp, setSelectedFeatureForHelp] = useState<IFeatureForHelp>();
    const [authSession, setAuthSession] = useState<IUserAuthSession>();
    const [ap, setAp] = useState<IAp[]>();
    const [distinctProductKeys, setDistinctProductKeys] = useState<string[]>([]);
    const [firebaseIdToken, setFirebaseIdToken] = useState<string | null>(null);

    const fbToken = useFirebaseIdToken(); //set like this
    useEffect(() => {
        setFirebaseIdToken(fbToken);
    }, [fbToken]);

     // Memoize Axios interceptor dependencies for authenticated requests
  const deps = useMemo<IAxiosInterceptorDeps>(() => {
    const cfg = (window as Window & { APP_CONFIG?: Record<string, string> }).APP_CONFIG ?? {};
    return {
      getBaseApiUrl: () => (cfg.CLOUDRUN_URL ?? 'http://localhost:8080'),
      getSessionId: () => (firebaseIdToken ? `Bearer ${firebaseIdToken}` : null),
      sessionHeaderName: 'Authorization',
      defaultTimeoutMs: 30000,
    };
  }, [firebaseIdToken]);


    // const folderName = authSession?.baseFolder ?? "";
    // const { JsonFile: apJson } = LoadJson(folderName ? `n20-bucket-01/sm/ap/apservice.json` : "");

    // useEffect(() => {
    //     // apJson resolves asynchronously once authSession/folderName are available.
    //     if (!apJson) return;
    //     setAp(apJson as unknown as IAp[]);
    // }, [apJson]);

const folderName = authSession?.baseFolder ?? "";
    const { downloadSingleFile } = useFileDownload();

    useEffect(() => {
        let cancelled = false;

        const loadApJson = async () => {
            const filePath = `n20-bucket-01/sm/ap/apsm.json` 
            const apJson = await LoadJson(filePath, downloadSingleFile);

            if (!apJson || cancelled) return;

            // The JSON uses lowercase keys (apname, value); normalize to IAp shape (apName, apValue).
            const normalized = (apJson as Record<string, string>[]).map((item: any) => ({
                apName: item.apName ?? item.apname ?? '',
                apValue: item.apValue ?? item.value ?? '',
            }));

            if (!cancelled) {
                setAp(normalized as IAp[]);
            }
        };

        void loadApJson().catch((error) => {
            if (!cancelled) {
                console.error("Error loading APSM JSON:", error);
            }
        });

        return () => {
            cancelled = true;
        };
    }, [folderName, downloadSingleFile]);


    useEffect(() => {
        try {
            featuresData = featureRecords;
        } catch (error) {
            console.error("Error updating features data:", error);
        }
    }, [featureRecords]);

    useEffect(() => {
        try {
            deploymentVarData = deploymentVars;
        } catch (error) {
            console.error("Error updating deployment vars:", error);
        }
    }, [deploymentVars]);

    // Derive bid from authSession for useActivities.
    const bid = String(authSession?.bid ?? "").trim();
    const { createActivity } = useActivities(bid);
    const { createSub } = useSubs(bid);

    /**
     * Writes an activity-log document for the currently signed-in user.
     * All identity fields (bid, cid, displayName, username, email) are read
     * automatically from `authSession` stored in this context — the caller
     * only needs to supply the human-readable `message` string.
     *
     * Usage:
     *   // Login log
     *   await createActivityLog("User logged in");
     *   // Signout log
     *   await createActivityLog("User logged out");
     */
    const createActivityLog = useCallback(async (message: string): Promise<void> => {
        const cid = String(authSession?.cid ?? "").trim();
        if (!bid || !cid || !authSession) {
            // Not enough identity info to write a log — silently skip.
            return;
        }

        const now = new Date().toISOString();

        try {
            const result = await createActivity({
                bid,
                cid,
                activityid: `activity_${cid}_${Date.now()}`,
                message,
                monitorupdated: now,
                monitor: false,
                datecreated: now,
            });
            if (!result) {
                console.error("createActivityLog: createActivity returned null for message:", message);
                return;
            }

            if (!result.success) {
                console.error("createActivityLog failed:", result.error);
            }
        } catch (error) {
            console.error("createActivityLog error:", error);
        }
    }, [authSession, bid, createActivity]);

    const createDownloadDocLog = useCallback(async (downloadDoc: IVssDownloadDoc): Promise<void> => {
        try {
            const result = await createSub(downloadDoc as any);
            if (!result) {
                console.error("createDownloadLog: createDownload returned null for message:", downloadDoc);
                return;
            }

            if (!result.success) {
                console.error("createDownloadLog failed:", result.error);
            }
        } catch (error) {
            console.error("createDownloadLog error:", error);
        }
    }, [createSub]);

    const getApValue = (apName: string): string | undefined => {
        return ap?.find((item) => item.apName === apName)?.apValue;
    };

    const providers = useMemo(
        (): IMainApp => ({
            featureRecords,
            setFeatureRecords,
            authSession,
            setAuthSession,
            deploymentVars,
            ap,
            setDeploymentVars,
            selectedFeatureForHelp,
            setSelectedFeatureForHelp,
            createActivityLog,
            getApValue,
            createDownloadDocLog,
            distinctProductKeys,
            setDistinctProductKeys,
            deps,
            firebaseIdToken,
        }),
        [
            featureRecords,
            authSession,
            ap,
            deploymentVars,
            selectedFeatureForHelp,
            createActivityLog,
            getApValue,
            createDownloadDocLog,
            distinctProductKeys,
            deps,
            firebaseIdToken,
        ]
    );

    return (
        <MainAppContext.Provider value={providers}>
            {children}
        </MainAppContext.Provider>
    );
}

export { MainAppContext, MainAppProvider, getfeaturesData, getDeploymentVars };
