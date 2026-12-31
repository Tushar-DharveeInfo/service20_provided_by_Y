import { createContext, useEffect, useMemo, useRef, useState, useCallback } from "react";
import {
    IFeatureForHelp,
    IFeatureItem,
    IMainApp,
    IUserAuthSession,
    IAp,
    IContactInfo,
    IAddressInfo,
    IPaymentInfo,
    IOrderProcessingContacts
} from "../allinterface/IMainApp";
import { IAppContextWrapper } from "../allinterface/IAppContextWrapper";
import { useActivities, useFileDownload, useSubs, type IContactDoc } from "@n20a/libfsdb";

import { LoadJson } from "../../../shared/allcommon/LoadJson";
import { type IVssDownloadDoc } from '@n20a/libfsdb';
import { IDeploymentEnv } from "../../../shared/allinterface/IApiResponse";
import { useFirebaseIdToken } from '@n20a/libfsdb';
import type { IAxiosInterceptorDeps } from '@n20a/libaxios';
import { FnMapToContactDoc } from "../../allcommon/FnMapToContactDoc";

let featuresData: IFeatureItem[] | null = null;
let deploymentVarData: IDeploymentEnv[] | null = null;

const getfeaturesData = (): IFeatureItem[] | null => featuresData;
const getDeploymentVars = (): IDeploymentEnv[] | null => deploymentVarData;

const mapContactDocToContactInfo = (
    doc?: IContactDoc,
    companyFallback?: string
): IContactInfo => ({
    firstName: String(doc?.cname ?? ""),
    lastName: "",
    email: String(doc?.email ?? ""),
    phone: String(doc?.phone ?? ""),
    company: String(doc?.bid || companyFallback || ""),
});

const mapContactDocToAddressInfo = (doc?: IContactDoc): IAddressInfo => ({
    address1: String(doc?.address1 ?? ""),
    address2: String(doc?.address2 ?? ""),
    city: String(doc?.city ?? ""),
    state: String(doc?.state ?? ""),
    country: String(doc?.country ?? ""),
    zip: String(doc?.zip ?? ""),
});

const createDefaultPaymentInfo = (
    overrides?: Partial<IPaymentInfo>
): IPaymentInfo => ({
    paymentMethod: overrides?.paymentMethod ?? "card",
    cardholderName: overrides?.cardholderName ?? "",
    stripeToken: overrides?.stripeToken ?? "",
    invoiceNotes: overrides?.invoiceNotes ?? "",
    quoteNotes: overrides?.quoteNotes ?? "",
});

const MainAppContext = createContext<IMainApp | undefined>(undefined);

function MainAppProvider({ children }: IAppContextWrapper) {
    const [featureRecords, setFeatureRecords] = useState<IFeatureItem[]>([]);
    const [deploymentVars, setDeploymentVars] = useState<IDeploymentEnv[]>([]);
    const [selectedFeatureForHelp, setSelectedFeatureForHelp] = useState<IFeatureForHelp>();
    const [authSession, setAuthSession] = useState<IUserAuthSession>();
    const [ap, setAp] = useState<IAp[]>();
    const [distinctProductKeys, setDistinctProductKeys] = useState<string[]>([]);
    const [firebaseIdToken, setFirebaseIdToken] = useState<string | null>(null);
    const [appDateFormat, setAppDateFormat] = useState<string>("MM/dd/yyyy");
    const [contactsCache, setContactsCache] = useState<Record<string, IContactDoc[]>>({});
    const contactsCacheRef = useRef<Record<string, IContactDoc[]>>({});
    const [fromsales, setFromsales] = useState<IContactInfo | undefined>();
    const [fromsupport, setFromsupport] = useState<IContactInfo | undefined>();
    const [contact, setContact] = useState<IContactInfo | undefined>();
    const [billTo, setBillTo] = useState<IAddressInfo | undefined>();
    const [shipTo, setShipTo] = useState<IAddressInfo | undefined>();
    const [payment, setPayment] = useState<IPaymentInfo>(() => createDefaultPaymentInfo());

    const getBidContactsCache = useCallback((targetBid: string): IContactDoc[] => {
        const cleanBid = String(targetBid ?? "").trim();
        if (!cleanBid) return [];
        return contactsCacheRef.current[cleanBid] ?? [];
    }, []);

    const setBidContactsCache = useCallback((targetBid: string, contacts: IContactDoc[]): void => {
        const cleanBid = String(targetBid ?? "").trim();
        if (!cleanBid) return;
        const list = Array.isArray(contacts) ? contacts : [];
        const nextCache = { ...contactsCacheRef.current, [cleanBid]: list };
        contactsCacheRef.current = nextCache;
        setContactsCache(nextCache);
    }, []);

    const clearContactsCache = useCallback((targetBid?: string): void => {
        if (targetBid) {
            const cleanBid = String(targetBid).trim();
            if (!cleanBid) return;
            const nextCache = { ...contactsCacheRef.current };
            delete nextCache[cleanBid];
            contactsCacheRef.current = nextCache;
            setContactsCache(nextCache);
            return;
        }
        contactsCacheRef.current = {};
        setContactsCache({});
    }, []);

    const OrderProcessingContacts = useMemo<IOrderProcessingContacts>(() => ({
        fromsales: fromsales ?? mapContactDocToContactInfo(),
        fromsupport: fromsupport ?? mapContactDocToContactInfo(),
        contact: contact ?? mapContactDocToContactInfo(),
        billTo: billTo ?? mapContactDocToAddressInfo(),
        shipTo: shipTo ?? mapContactDocToAddressInfo(),
        payment,
    }), [fromsales, fromsupport, contact, billTo, shipTo, payment]);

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
                console.log('normalized', normalized)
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

    // -------------------------------------------------------------
    // Order Processing Contacts
    // -------------------------------------------------------------
    const PopulateContactsForOrderProcessing = useCallback((overrides?: {
        contactCid?: string;
        billtoCid?: string;
        shiptoCid?: string;
        tenantBid?: string;
        userBid?: string;
        contacts?: IContactDoc[];
        payment?: Partial<IPaymentInfo>;
    }): IOrderProcessingContacts => {
        // 1. Tenant Shortname & Bid
        const tenantShortName = String(
            overrides?.tenantBid ||
            authSession?.tenantNickname ||
            ""
        ).trim();
        const tenantBid = tenantShortName || "bid_netzoom";

        // 2. User Bid & Cid
        const userBid = String(
            overrides?.userBid ||
            authSession?.bid ||
            authSession?.tenantNickname ||
            ""
        ).trim();
        const userCid = String(
            overrides?.contactCid ||
            authSession?.cid ||
            authSession?.email ||
            authSession?.username ||
            ""
        ).trim();

        // 3. All available contacts pool (from context cache for userBid/tenantBid + optional overrides)
        const allContactsPool: IContactDoc[] = [
            ...(overrides?.contacts ?? []),
            ...(userBid ? getBidContactsCache(userBid) : []),
            ...(tenantBid && tenantBid !== userBid ? getBidContactsCache(tenantBid) : []),
        ];

        // 4. fromsales: using { bid: bid of tenant-shortname, cid: sales@netzoom.com }
        const salesContact = allContactsPool.find((c) =>
            (String(c.bid || "").toLowerCase() === tenantBid.toLowerCase() || !c.bid) &&
            (String(c.cid || "").toLowerCase() === "sales@netzoom.com" ||
                String(c.email || "").toLowerCase() === "sales@netzoom.com")
        ) || allContactsPool.find((c) =>
            String(c.cid || "").toLowerCase() === "sales@netzoom.com" ||
            String(c.email || "").toLowerCase() === "sales@netzoom.com"
        );
        const resolvedFromsales: IContactDoc = salesContact ?? FnMapToContactDoc({
            bid: tenantBid,
            cid: "sales@netzoom.com",
            cname: "NetZoom Sales",
            email: "sales@netzoom.com",
            contacttype: "sales",
            status: "Active",
            role: "Sales",
        }, tenantBid);

        // 5. fromsupport: using { bid: bid of tenant-shortname, cid: support@netzoom.com }
        const supportContact = allContactsPool.find((c) =>
            (String(c.bid || "").toLowerCase() === tenantBid.toLowerCase() || !c.bid) &&
            (String(c.cid || "").toLowerCase() === "support@netzoom.com" ||
                String(c.email || "").toLowerCase() === "support@netzoom.com")
        ) || allContactsPool.find((c) =>
            String(c.cid || "").toLowerCase() === "support@netzoom.com" ||
            String(c.email || "").toLowerCase() === "support@netzoom.com"
        );
        const resolvedFromsupport: IContactDoc = supportContact ?? FnMapToContactDoc({
            bid: tenantBid,
            cid: "support@netzoom.com",
            cname: "NetZoom Support",
            email: "support@netzoom.com",
            contacttype: "support",
            status: "Active",
            role: "Support",
        }, tenantBid);

        // 6. contact: using { bid: bid of login user, cid: <cid of login user> }
        const foundUserContact = allContactsPool.find((c) => {
            const matchBid = userBid ? String(c.bid || "").toLowerCase() === userBid.toLowerCase() : true;
            const matchCid = userCid ? (
                String(c.cid || "").toLowerCase() === userCid.toLowerCase() ||
                String(c.email || "").toLowerCase() === userCid.toLowerCase()
            ) : false;
            return matchBid && matchCid;
        }) || (userCid ? allContactsPool.find((c) =>
            String(c.cid || "").toLowerCase() === userCid.toLowerCase() ||
            String(c.email || "").toLowerCase() === userCid.toLowerCase()
        ) : undefined);

        const resolvedContact: IContactDoc = foundUserContact ?? FnMapToContactDoc({
            bid: userBid,
            cid: userCid || "contact_user",
            cname: authSession?.displayName || authSession?.username || "Current User",
            email: authSession?.email || userCid,
            contacttype: "contact",
            status: "Active",
        }, userBid);

        // 7. billto: (if billto not found set same as for contact)
        const targetBilltoCid = overrides?.billtoCid ? String(overrides.billtoCid).trim().toLowerCase() : "";
        const billtoContact = allContactsPool.find((c) => {
            const matchBid = userBid ? String(c.bid || "").toLowerCase() === userBid.toLowerCase() : true;
            if (!matchBid) return false;
            if (targetBilltoCid) {
                return String(c.cid || "").toLowerCase() === targetBilltoCid ||
                    String(c.email || "").toLowerCase() === targetBilltoCid;
            }
            return String((c as unknown as Record<string, unknown>).contacttype || "").toLowerCase() === "billto";
        });
        const resolvedBillto: IContactDoc = billtoContact ?? resolvedContact;

        // 8. shipto: (if shipto not found set same as for contact)
        const targetShiptoCid = overrides?.shiptoCid ? String(overrides.shiptoCid).trim().toLowerCase() : "";
        const shiptoContact = allContactsPool.find((c) => {
            const matchBid = userBid ? String(c.bid || "").toLowerCase() === userBid.toLowerCase() : true;
            if (!matchBid) return false;
            if (targetShiptoCid) {
                return String(c.cid || "").toLowerCase() === targetShiptoCid ||
                    String(c.email || "").toLowerCase() === targetShiptoCid;
            }
            return String((c as unknown as Record<string, unknown>).contacttype || "").toLowerCase() === "shipto";
        });
        const resolvedShipto: IContactDoc = shiptoContact ?? resolvedContact;

        const mappedFromsales = mapContactDocToContactInfo(resolvedFromsales, tenantBid);
        const mappedFromsupport = mapContactDocToContactInfo(resolvedFromsupport, tenantBid);
        const mappedContact = mapContactDocToContactInfo(
            resolvedContact,
            authSession?.tenantNickname || userBid
        );
        const mappedBillTo = mapContactDocToAddressInfo(resolvedBillto);
        const mappedShipTo = mapContactDocToAddressInfo(resolvedShipto);
        const mappedPayment = createDefaultPaymentInfo(overrides?.payment);

        setFromsales(mappedFromsales);
        setFromsupport(mappedFromsupport);
        setContact(mappedContact);
        setBillTo(mappedBillTo);
        setShipTo(mappedShipTo);
        setPayment(mappedPayment);

        return {
            fromsales: mappedFromsales,
            fromsupport: mappedFromsupport,
            contact: mappedContact,
            billTo: mappedBillTo,
            shipTo: mappedShipTo,
            payment: mappedPayment,
        };
    }, [authSession, getBidContactsCache]);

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
            appDateFormat,
            setAppDateFormat,
            contactsCache,
            getBidContactsCache,
            setBidContactsCache,
            clearContactsCache,
            OrderProcessingContacts,
            PopulateContactsForOrderProcessing,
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
            appDateFormat,
            setAppDateFormat,
            contactsCache,
            getBidContactsCache,
            setBidContactsCache,
            clearContactsCache,
            OrderProcessingContacts,
            PopulateContactsForOrderProcessing,
        ]
    );

    return (
        <MainAppContext.Provider value={providers}>
            {children}
        </MainAppContext.Provider>
    );
}

export { MainAppContext, MainAppProvider, getfeaturesData, getDeploymentVars };
