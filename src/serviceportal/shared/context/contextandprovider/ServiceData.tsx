import { createContext, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useBusinessTickets, useContacts, type IContactDoc, type ITicketDoc } from "@n20a/libfsdb";
import { IAppContextWrapper } from "../allinterface/IAppContextWrapper";
import { IServiceData, IServiceSelection, ITicketFilterValues } from "../allinterface/IServiceData";
import { useMainAppContext } from "../hooks/MainAppHooks";
import { FnNormalizeTicket } from "../../../features/services/myrequests/tickets/FnNormalizeTicket";
import { useLoadRemoteJson, type IUseLoadRemoteJsonOptions } from "../../allcommon/LoadRemoteJsonHooks";

const DEFAULT_TICKET_FILTER: ITicketFilterValues = {
    showAll: true,
    byMfg: true,
};

const FILTER_OP = "==" as const;

interface IEqidVsStencil {
    EQID: string;
    StencilName: string;
}

type IEqidVsStencils = IEqidVsStencil[];

function normalizeEqidVsStencils(value: unknown): IEqidVsStencils {
    if (Array.isArray(value)) {
        return value as IEqidVsStencils;
    }
    if (value && typeof value === "object") {
        const maybeEqidVsStencil = (value as { EQIDvsStencil?: unknown }).EQIDvsStencil;
        if (Array.isArray(maybeEqidVsStencil)) {
            return maybeEqidVsStencil as IEqidVsStencils;
        }
        const maybeRows = (value as { rows?: unknown }).rows;
        if (Array.isArray(maybeRows)) {
            return maybeRows as IEqidVsStencils;
        }
    }
    return [];
}

function toFilterJsonString(values: ITicketFilterValues): string {
    return JSON.stringify(
        Object.entries(values).map(([field, value]) => ({
            field,
            op: FILTER_OP,
            value: String(value),
        }))
    );
}

const ServiceDataContext = createContext<IServiceData | undefined>(undefined);

// function emptySelection(): IServiceSelection {
//     return {};
// }

function selectionCacheKey(selection: IServiceSelection): string {
    return JSON.stringify({
        bid: selection.bid ?? "",
        cid: selection.cid ?? "",
    });
}

function normalizeId(value: unknown): string | undefined {
    if (value === undefined || value === null || value === "") {
        return undefined;
    }
    const text = String(value).trim();
    return text || undefined;
}

function ServiceDataProvider({ children }: IAppContextWrapper) {
    const mainAppContext = useMainAppContext();

    const [selection, setSelection] = useState<IServiceSelection>({});
    const [filterJson, setFilterJson] = useState<string>(
        toFilterJsonString(DEFAULT_TICKET_FILTER)
    );
    const [tickets, setTickets] = useState<ITicketDoc[]>([]);
    const [isTicketsLoaded, setIsTicketsLoaded] = useState(false);
    const [isTicketsLoading, setIsTicketsLoading] = useState(false);
    const [ticketsError, setTicketsError] = useState<string | null>(null);
    const [contacts, setContacts] = useState<IContactDoc[]>([]);
    const [isContactsLoaded, setIsContactsLoaded] = useState(false);
    const [isContactsLoading, setIsContactsLoading] = useState(false);
    const [contactsError, setContactsError] = useState<string | null>(null);

    ////////////////////////////////////////////load eqid vs stencils
    const [eqidVsStencils, setEqidVsStencils] = useState<IEqidVsStencils>([]);
    const [eqidVsStencilsError, setEqidVsStencilsError] = useState<string | null>(null);

    const options: IUseLoadRemoteJsonOptions<IEqidVsStencils> = {
        // specify the options here
        bucket: "n20-bucket-01",
        baseFolder: "vssfolder-01",
        fileName: "eqidvsstencil.json",
        onSuccess: (data) => {
            setEqidVsStencils(normalizeEqidVsStencils(data));
            setEqidVsStencilsError(null);
        },
        onError: (message) => {
            setEqidVsStencilsError(message);
            console.error("Failed to load eqidvsstencil.json:", message);
        }
    };

    useLoadRemoteJson(options);
    //////////////////////////////////////////////////////////////
    const bid = mainAppContext.authSession?.bid ?? "";
    const cid = mainAppContext.authSession?.cid ?? "";
    // console.log("Y-in ServiceDataProvider - Retrieved from authSession - Current bid:", bid, "cid:", cid);

    const { getTickets } = useBusinessTickets(bid);
    const { getContacts } = useContacts(bid);
    const {
        getBidContactsCache,
        setBidContactsCache,
        PopulateContactsForOrderProcessing,
    } = mainAppContext;

    const selectionKeyRef = useRef(selectionCacheKey({}));

    const setBidCid = useCallback((nextBid?: string, nextCid?: string) => {
        const nextSelection: IServiceSelection = {
            bid: normalizeId(nextBid),
            cid: normalizeId(nextCid),
        };
        const nextKey = selectionCacheKey(nextSelection);
        if (nextKey === selectionKeyRef.current) {
            return;
        }
        selectionKeyRef.current = nextKey;
        setSelection(nextSelection);
        setIsTicketsLoaded(false);
        setIsTicketsLoading(false);
        setTickets([]);
        setTicketsError(null);
        const cachedContacts = nextSelection.bid ? getBidContactsCache(nextSelection.bid) : [];
        setContacts(cachedContacts);
        setIsContactsLoaded(cachedContacts.length > 0);
        setIsContactsLoading(false);
        setContactsError(null);
    }, [getBidContactsCache]);

    useEffect(() => {

        setBidCid(mainAppContext.authSession?.bid, mainAppContext.authSession?.cid);
    }, [mainAppContext.authSession, setBidCid]);

    useEffect(() => {
        if (!bid) {
            if (mainAppContext.authSession) {
                setTickets([]);
                setTicketsError(null);
                setIsTicketsLoaded(true);
                setIsTicketsLoading(false);
            }
            return;
        }

        let cancelled = false;
        setIsTicketsLoading(true);
        setIsTicketsLoaded(false);
        setTicketsError(null);

        const filters = cid
            ? [{ field: "cid", op: "==" as const, value: cid }]
            : undefined;

        void getTickets(filters).then((rows) => {
            if (cancelled) {
                return;
            }
            if (rows == null) {
                setTickets([]);
                setTicketsError("Failed to load tickets");
            } else {
                setTickets(rows.map((row) => FnNormalizeTicket(row as unknown as Record<string, unknown>)));
                setTicketsError(null);
            }
            setIsTicketsLoaded(true);
            setIsTicketsLoading(false);
        });

        return () => {
            cancelled = true;
        };
    }, [bid, cid, getTickets, mainAppContext.authSession]);

    useEffect(() => {
        if (!bid) {
            if (mainAppContext.authSession) {
                setContacts([]);
                setContactsError(null);
                setIsContactsLoaded(true);
                setIsContactsLoading(false);
            }
            return;
        }

        let cancelled = false;
        const cached = getBidContactsCache(bid);
        if (cached.length > 0) {
            setContacts(cached);
            setIsContactsLoaded(true);
            PopulateContactsForOrderProcessing?.({ contacts: cached, userBid: bid });
        } else {
            setIsContactsLoaded(false);
        }
        setIsContactsLoading(true);
        setContactsError(null);

        void getContacts().then((rows) => {
            if (cancelled) {
                return;
            }
            if (rows == null) {
                if (cached.length === 0) {
                    setContacts([]);
                }
                setContactsError("Failed to load contacts");
                PopulateContactsForOrderProcessing?.({ contacts: cached, userBid: bid });
            } else {
                const contactRows = rows as unknown as IContactDoc[];
                setContacts(contactRows);
                setBidContactsCache(bid, contactRows);
                setContactsError(null);
                PopulateContactsForOrderProcessing?.({ contacts: contactRows, userBid: bid });
            }
            setIsContactsLoaded(true);
            setIsContactsLoading(false);
        });

        return () => {
            cancelled = true;
        };
    }, [bid, getContacts, getBidContactsCache, setBidContactsCache, PopulateContactsForOrderProcessing, mainAppContext.authSession]);

    const updateTickets = useCallback((records: ITicketDoc[]) => {
        setTickets(records);
        setIsTicketsLoaded(true);
        setIsTicketsLoading(false);
        setTicketsError(null);
    }, []);

    const reloadTickets = useCallback(async (): Promise<ITicketDoc[]> => {
        if (!bid) {
            setTickets([]);
            setTicketsError(null);
            setIsTicketsLoaded(true);
            setIsTicketsLoading(false);
            return [];
        }

        setIsTicketsLoading(true);
        setTicketsError(null);

        const filters = cid
            ? [{ field: "cid", op: "==" as const, value: cid }]
            : undefined;

        try {
            const rows = await getTickets(filters);
            if (rows == null) {
                setTickets([]);
                setTicketsError("Failed to load tickets");
                return [];
            } else {
                const normalized = rows.map((row) => FnNormalizeTicket(row as unknown as Record<string, unknown>));
                setTickets(normalized);
                setTicketsError(null);
                return normalized;
            }
        } catch (error: any) {
            setTicketsError(error?.message || "Failed to load tickets");
            return [];
        } finally {
            setIsTicketsLoaded(true);
            setIsTicketsLoading(false);
        }
    }, [bid, cid, getTickets]);

    const updateContacts = useCallback((records: IContactDoc[]) => {
        const list = Array.isArray(records) ? records : [];
        setContacts(list);
        if (bid) {
            setBidContactsCache(bid, list);
            PopulateContactsForOrderProcessing?.({ contacts: list, userBid: bid });
        }
        setIsContactsLoaded(true);
        setIsContactsLoading(false);
        setContactsError(null);
    }, [bid, setBidContactsCache, PopulateContactsForOrderProcessing]);

    const reloadContacts = useCallback(async (): Promise<IContactDoc[]> => {
        if (!bid) {
            setContacts([]);
            setContactsError(null);
            setIsContactsLoaded(true);
            setIsContactsLoading(false);
            return [];
        }

        setIsContactsLoading(true);
        setContactsError(null);

        try {
            const rows = await getContacts();
            if (rows == null) {
                const cached = getBidContactsCache(bid);
                setContacts(cached);
                setContactsError("Failed to load contacts");
                PopulateContactsForOrderProcessing?.({ contacts: cached, userBid: bid });
                return cached;
            } else {
                const contactRows = rows as unknown as IContactDoc[];
                setContacts(contactRows);
                setBidContactsCache(bid, contactRows);
                setContactsError(null);
                PopulateContactsForOrderProcessing?.({ contacts: contactRows, userBid: bid });
                return contactRows;
            }
        } catch (error: any) {
            setContactsError(error?.message || "Failed to load contacts");
            const cached = getBidContactsCache(bid);
            PopulateContactsForOrderProcessing?.({ contacts: cached, userBid: bid });
            return cached;
        } finally {
            setIsContactsLoaded(true);
            setIsContactsLoading(false);
        }
    }, [bid, getContacts, getBidContactsCache, setBidContactsCache, PopulateContactsForOrderProcessing]);

    const getStencilName = useCallback((EQID: string): string | null => {
        //   console.log("Y-ServiceData: Getting stencil name for EQID:", EQID);
        try {
            if (!EQID || !Array.isArray(eqidVsStencils) || eqidVsStencils.length == 0) {
                return null;
            }
            const match = eqidVsStencils.find((item) => item.EQID === EQID);
            return match?.StencilName ?? null;
        }
        catch (error) {
            console.log("Y-ServiceData: Error occurred while getting stencil name for EQID:", EQID, "Error:", error);

            return null;
        }
    }, [eqidVsStencils]);

    const setFilterJsonValue = useCallback((nextFilterJson: ITicketFilterValues) => {
        const appliedFilterJson = toFilterJsonString(nextFilterJson ?? DEFAULT_TICKET_FILTER);
        setFilterJson((prev) => (prev === appliedFilterJson ? prev : appliedFilterJson));
    }, []);

    const contextValue = useMemo((): IServiceData => ({
        selection,
        tickets,
        isTicketsLoaded,
        isTicketsLoading,
        ticketsError,
        contacts,
        isContactsLoaded,
        isContactsLoading,
        contactsError,
        filterJson,
        setBidCid,
        setFilterJson: setFilterJsonValue,
        updateTickets,
        reloadTickets,
        updateContacts,
        reloadContacts,
        getStencilName,
    }), [
        selection,
        tickets,
        isTicketsLoaded,
        isTicketsLoading,
        ticketsError,
        contacts,
        isContactsLoaded,
        isContactsLoading,
        contactsError,
        filterJson,
        setBidCid,
        setFilterJsonValue,
        updateTickets,
        reloadTickets,
        updateContacts,
        reloadContacts,
        getStencilName,
    ]);

    return (
        <ServiceDataContext.Provider value={contextValue}>
            {children}
        </ServiceDataContext.Provider>
    );
}

export { ServiceDataContext, ServiceDataProvider };
