// -------------------------------------------------------------
    // Order Processing Contacts
    // -------------------------------------------------------------
    const [fromsales, setFromsales] = useState<IContactDoc | undefined>();
    const [fromsupport, setFromsupport] = useState<IContactDoc | undefined>();
    const [contact, setContact] = useState<IContactDoc | undefined>();
    const [billto, setBillto] = useState<IContactDoc | undefined>();
    const [shipto, setShipto] = useState<IContactDoc | undefined>();

    const PopulateContactsForOrderProcessing = useCallback((overrides?: {
        contactCid?: string;
        billtoCid?: string;
        shiptoCid?: string;
        tenantBid?: string;
        userBid?: string;
    }) => {
        // 1. Tenant Shortname & Bid
        const tenantShortName = String(
            overrides?.tenantBid ||
            authSession?.tenantNickname ||
            selection.selectedtenantshortname ||
            ''
        ).trim();

        const matchingTenantBusiness = (datasets.businesses ?? []).find((b) =>
            String(b.bid || '').toLowerCase() === tenantShortName.toLowerCase() ||
            String(b.bname || '').toLowerCase() === tenantShortName.toLowerCase() ||
            String((b as Record<string, unknown>).shortname || '').toLowerCase() === tenantShortName.toLowerCase()
        );
        const tenantBid = matchingTenantBusiness?.bid || tenantShortName || 'bid_netzoom';

        // 2. All available contacts pool
        const allContactsPool: IContactDoc[] = [
            ...(datasets.contacts ?? []),
            ...getFullContactsCached(),
        ];

        // 3. fromsales: using { bid: bid of tenant-shortname, cid: sales@netzoom.com }
        const salesContact = allContactsPool.find((c) =>
            (String(c.bid || '').toLowerCase() === tenantBid.toLowerCase() || !c.bid) &&
            (String(c.cid || '').toLowerCase() === 'sales@netzoom.com' ||
             String(c.email || '').toLowerCase() === 'sales@netzoom.com')
        ) || allContactsPool.find((c) =>
            String(c.cid || '').toLowerCase() === 'sales@netzoom.com' ||
            String(c.email || '').toLowerCase() === 'sales@netzoom.com'
        );

        const resolvedFromsales: IContactDoc = salesContact ?? FnMapToContactDoc({
            bid: tenantBid,
            cid: 'sales@netzoom.com',
            cname: 'NetZoom Sales',
            email: 'sales@netzoom.com',
            contacttype: 'sales',
            status: 'Active',
            role: 'Sales',
        }, tenantBid);

        // 4. fromsupport: using { bid: bid of tenant-shortname, cid: support@netzoom.com }
        const supportContact = allContactsPool.find((c) =>
            (String(c.bid || '').toLowerCase() === tenantBid.toLowerCase() || !c.bid) &&
            (String(c.cid || '').toLowerCase() === 'support@netzoom.com' ||
             String(c.email || '').toLowerCase() === 'support@netzoom.com')
        ) || allContactsPool.find((c) =>
            String(c.cid || '').toLowerCase() === 'support@netzoom.com' ||
            String(c.email || '').toLowerCase() === 'support@netzoom.com'
        );

        const resolvedFromsupport: IContactDoc = supportContact ?? FnMapToContactDoc({
            bid: tenantBid,
            cid: 'support@netzoom.com',
            cname: 'NetZoom Support',
            email: 'support@netzoom.com',
            contacttype: 'support',
            status: 'Active',
            role: 'Support',
        }, tenantBid);

        // 5. contact: using { bid: bid of login user, cid: <cid of login user> }
        const userBid = String(
            overrides?.userBid ||
            authSession?.bid ||
            authSession?.tenantNickname ||
            selection.bid ||
            ''
        ).trim();

        const userCid = String(
            overrides?.contactCid ||
            authSession?.cid ||
            authSession?.email ||
            authSession?.username ||
            ''
        ).trim();

        const foundUserContact = allContactsPool.find((c) => {
            const matchBid = userBid ? String(c.bid || '').toLowerCase() === userBid.toLowerCase() : true;
            const matchCid = userCid ? (
                String(c.cid || '').toLowerCase() === userCid.toLowerCase() ||
                String(c.email || '').toLowerCase() === userCid.toLowerCase()
            ) : false;
            return matchBid && matchCid;
        }) || (userCid ? allContactsPool.find((c) =>
            String(c.cid || '').toLowerCase() === userCid.toLowerCase() ||
            String(c.email || '').toLowerCase() === userCid.toLowerCase()
        ) : undefined);

        const resolvedContact: IContactDoc = foundUserContact ?? FnMapToContactDoc({
            bid: userBid,
            cid: userCid || 'contact_user',
            cname: authSession?.displayName || authSession?.username || 'Current User',
            email: authSession?.email || userCid,
            contacttype: 'contact',
            status: 'Active',
        }, userBid);

        // 6. billto: (if billto not found set same as for contact), using { bid: bid of login user, cid: <cid of billto user> }
        const targetBilltoCid = overrides?.billtoCid ? String(overrides.billtoCid).trim().toLowerCase() : '';
        const billtoContact = allContactsPool.find((c) => {
            const matchBid = userBid ? String(c.bid || '').toLowerCase() === userBid.toLowerCase() : true;
            if (!matchBid) return false;
            if (targetBilltoCid) {
                return String(c.cid || '').toLowerCase() === targetBilltoCid ||
                       String(c.email || '').toLowerCase() === targetBilltoCid;
            }
            return String(c.contacttype || '').toLowerCase() === 'billto';
        });

        const resolvedBillto: IContactDoc = billtoContact ?? resolvedContact;

        // 7. shipto: (if shipto not found set same as for contact), using { bid: bid of login user, cid: <cid of shipto user> }
        const targetShiptoCid = overrides?.shiptoCid ? String(overrides.shiptoCid).trim().toLowerCase() : '';
        const shiptoContact = allContactsPool.find((c) => {
            const matchBid = userBid ? String(c.bid || '').toLowerCase() === userBid.toLowerCase() : true;
            if (!matchBid) return false;
            if (targetShiptoCid) {
                return String(c.cid || '').toLowerCase() === targetShiptoCid ||
                       String(c.email || '').toLowerCase() === targetShiptoCid;
            }
            return String(c.contacttype || '').toLowerCase() === 'shipto';
        });

        const resolvedShipto: IContactDoc = shiptoContact ?? resolvedContact;

        setFromsales(resolvedFromsales);
        setFromsupport(resolvedFromsupport);
        setContact(resolvedContact);
        setBillto(resolvedBillto);
        setShipto(resolvedShipto);

        return {
            fromsales: resolvedFromsales,
            fromsupport: resolvedFromsupport,
            contact: resolvedContact,
            billto: resolvedBillto,
            shipto: resolvedShipto,
        };
    }, [authSession, datasets.businesses, datasets.contacts, selection.bid, selection.selectedtenantshortname]);
