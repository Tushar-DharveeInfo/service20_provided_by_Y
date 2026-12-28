
import type { AuthSession } from "@n20a/libauth";
import type { IContactDoc } from "@n20a/libfsdb";

type TMyProfileAuthUser = Pick<AuthSession, "tenantNickname" | "username" | "displayName" | "email"> & {
    phoneNumber?: string | null;
    cid?: string | null;
};

const getPhoneNumber = (authUser: TMyProfileAuthUser): string => {
    if (authUser.phoneNumber) {
        return authUser.phoneNumber;
    }

    const rawUser = authUser as AuthSession & { phoneNumber?: string | null };
    return rawUser.phoneNumber ?? "";
};

// cid is the identity the app is acting on behalf of (defaults to the signed-in user's own
// email, but is overridden by the ?cid= launch param for an external/impersonated launch).
// When cid differs from the signed-in user's own email, the real user's own displayName/email
// must not leak into the profile shown for the impersonated identity.
const isImpersonatedIdentity = (authUser: TMyProfileAuthUser): boolean => {
    const cid = (authUser.cid ?? "").trim().toLowerCase();
    const email = (authUser.email ?? "").trim().toLowerCase();
    return Boolean(cid) && cid !== email;
};

const toBoolean = (value: unknown): boolean => {
    if (typeof value === "boolean") {
        return value;
    }
    const raw = String(value ?? "").trim().toLowerCase();
    return raw === "true" || raw === "1";
};

const FnBuildMyProfileString = (
    authUser: TMyProfileAuthUser,
    contact: IContactDoc & { title?: string; department?: string; website?: string; tagline?: string }
): string => {
    const profile = {
        Company: authUser.tenantNickname ?? "",
        Login: authUser.username ?? "",
        Name: (contact as any)?.cname || (isImpersonatedIdentity(authUser) ? "" : authUser.displayName) || "",
        Email: authUser.cid || authUser.email || "",
        Phone: (contact as any)?.phone || (isImpersonatedIdentity(authUser) ? "" : getPhoneNumber(authUser)),
        Title: contact.title ?? "",
        Department: contact.department ?? "",
        Website: contact.website ?? "",
        Tagline: contact.tagline ?? "",
        Address1: contact.address1 ?? "",
        Address2: contact.address2 ?? "",
        City: contact.city ?? "",
        State: contact.state ?? "",
        Country: contact.country ?? "",
        Zip: contact.zip ?? "",
        CountryCode: contact.countrycode ?? "",
        TimezoneOffset: contact.timezoneoffset ?? "",
        Donotcallme: toBoolean(contact?.donotcallme),
        Removemefrommailinglist: toBoolean(contact?.removemefrommailinglist),
        Smsoptin: toBoolean(contact?.smsoptin),
    };

    return JSON.stringify([profile]);
};

export { FnBuildMyProfileString };
export type { TMyProfileAuthUser };
