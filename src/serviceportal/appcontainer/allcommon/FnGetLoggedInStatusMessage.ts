import type {
    IUserAuthSession,
} from "../../shared/context/allinterface/IMainApp";

type TSubscriberProduct = "NetZoom" | "Visio Stencils" | string;

/* Resolves display name from the signed-in IUserAuthSession. */
const FnGetAuthDisplayName = (authSession?: IUserAuthSession | null): string => {
    if (!authSession) {
        return "";
    }
    return (authSession.displayName || authSession.username || authSession.email || "").trim();
};

/* Resolves subscriber product name from IUserAuthSession. */
const FnGetSubscriberProduct = (
    authSession?: IUserAuthSession | null
): TSubscriberProduct | undefined => {
    const product = authSession?.ProductName;
    return product ? product.trim() : undefined;
};

/*
 * Builds the status-bar login identity line from IUserAuthSession.
 * Example: "You are logged in as Jane Doe NetZoom. bid=bid_103. cid=cid_bid_103_1"
 */
const FnGetLoggedInStatusMessage = (authSession?: IUserAuthSession | null): string => {
    const displayName = FnGetAuthDisplayName(authSession);
    const role = String(authSession?.role ?? "").trim();
    const subscriberProduct = FnGetSubscriberProduct(authSession);
    const cid = String(authSession?.cid ?? "").trim();

    let identity = "You are logged in as a guest user";
    if (displayName) {
        identity = role != "useradmin" && role != "user" ? `You are logged in as ${displayName} (${role})` : `You are logged in Yadav as ${displayName}`;
    }
    else
        if (!authSession) {
            identity = "You are logged in as a guest user";
        }

    const scopeParts: string[] = [];
    if (cid) scopeParts.push(` ${cid}`);
    return `${identity}`;
};

export { FnGetLoggedInStatusMessage, FnGetAuthDisplayName, FnGetSubscriberProduct };
export type { TSubscriberProduct };
