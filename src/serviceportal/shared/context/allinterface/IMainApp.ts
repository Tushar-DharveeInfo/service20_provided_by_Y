
import { IContactDoc, IVssDownloadDoc } from "@n20a/libfsdb";
import type { IAxiosInterceptorDeps } from "@n20a/libaxios";
import { IDeploymentEnv } from "../../../shared/allinterface/IApiResponse";

interface IFeatureItem {
    PopupQa?: boolean;
    MenuID: string;
    _Feature: string;
    Label: string;
    NodeType: string;
    Tooltip: string;
    FeatureTag: string;
    SortOrder: number;
    DefaultQA: boolean;
    FilterForm: string;
    SearchPrompt: string | null;
    Secured: boolean;
    Internet?: boolean;
    PaneProps?: string;
    IsNZ: boolean;
    EntID: string;
    RecID: string;
    LastUpdated: string;
    EntityName: string;
    Lock?: boolean;
    Alias?: string;
    [key: string]: string | any;
}

interface IFeatureForHelp {
    featureID: string;
    featureName: string;
}

interface IUserAuthSession {
    id: string;
    username: string;
    email: string | null;
    displayName: string;

    phoneNumber: string | null;
    authType: string;
    tenantNickname: string | null;

    bucketName: string;
    baseFolder: string;

    ImpersonatedUser: string;
    ImpersonatedEmail: string;

    bid: string;
    cid: string;
    authrole: string;
    role: string;
    toolboxRole: string;
    isAuthenticated: boolean;

    buyerSkus?: string[];// netzoom, vss, amc, ssi, ...
    ImpersonatedDetails?: Record<string, unknown> | null;
    claims?: Record<string, unknown> | null;
    ProductName?: string;
    licenseKey?: string;
    licenseDetails?: Record<string, any>;
    
    smRoles: string[];
    availableApps: string[];
    permittedApps: string[];
}

interface IAp {
    apName: string; //application parameter like tax-il or tax-fl
    apValue: string; //value for the application parameter like 7.25 in percent
}

interface IContactInfo {
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
    company?: string;
}

interface IAddressInfo {
    address1: string;
    address2: string;
    city: string;
    state: string;
    country: string;
    zip: string;
}

interface IPaymentInfo {
    paymentMethod: 'card' | 'invoice' | 'quote';
    cardholderName?: string;
    stripeToken?: string;
    invoiceNotes?: string;
    quoteNotes?: string;
}

interface IOrderProcessingContacts {
    fromsales: IContactInfo;
    fromsupport: IContactInfo;
    contact: IContactInfo;
    billTo: IAddressInfo;
    shipTo: IAddressInfo;
    payment: IPaymentInfo;
}

interface IMainApp {
    featureRecords: IFeatureItem[];
    setFeatureRecords: React.Dispatch<React.SetStateAction<IFeatureItem[]>>;

    ap?: IAp[];
    setAp?: React.Dispatch<React.SetStateAction<IAp[] | undefined>>;
    getApValue: (apName: string) => string | undefined;
    
    authSession?: IUserAuthSession;
    setAuthSession: React.Dispatch<React.SetStateAction<IUserAuthSession | undefined>>;

    deploymentVars: IDeploymentEnv[];
    setDeploymentVars: React.Dispatch<
        React.SetStateAction<IDeploymentEnv[]>
    >;

    selectedFeatureForHelp?: IFeatureForHelp;
    setSelectedFeatureForHelp: React.Dispatch<
        React.SetStateAction<IFeatureForHelp | undefined>
    >;

    /**
     * Writes a single activity-log document to Firestore.
     * User identity (bid, cid, displayName, username, email) is taken
     * automatically from the current `authSession` stored in this context —
     * the caller only needs to supply the human-readable message string.
     */
    createActivityLog: (message: string) => Promise<void>;
    createDownloadDocLog: (downloadDoc: IVssDownloadDoc) => Promise<void>;

    distinctProductKeys: string[];
    setDistinctProductKeys: React.Dispatch<React.SetStateAction<string[]>>;

    /**
     * Memoized Axios interceptor dependencies for authenticated requests.
     */
    deps: IAxiosInterceptorDeps;

    firebaseIdToken: string | null;

    appDateFormat: string;
    setAppDateFormat: React.Dispatch<React.SetStateAction<string>>;

    contactsCache: Record<string, IContactDoc[]>;
    getBidContactsCache: (bid: string) => IContactDoc[];
    setBidContactsCache: (bid: string, contacts: IContactDoc[]) => void;
    clearContactsCache: (bid?: string) => void;

    OrderProcessingContacts: IOrderProcessingContacts;
    PopulateContactsForOrderProcessing: (overrides?: {
        contactCid?: string;
        billtoCid?: string;
        shiptoCid?: string;
        tenantBid?: string;
        userBid?: string;
        contacts?: IContactDoc[];
        payment?: Partial<IPaymentInfo>;
    }) => IOrderProcessingContacts;
}

export type {
    IMainApp,
    IFeatureItem,
    IFeatureForHelp,
    IUserAuthSession,
    IAp,
    IContactInfo,
    IAddressInfo,
    IPaymentInfo,
    IOrderProcessingContacts
};
