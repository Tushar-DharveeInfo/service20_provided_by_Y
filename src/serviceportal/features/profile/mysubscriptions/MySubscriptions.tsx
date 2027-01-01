import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import './MySubscriptions.css'
import { Label } from '../../../shared/basic/label/Label.tsx'
import { CardLayout, ICardLayoutField } from './cardlayout/CardLayout.tsx'
import { FnFormatTicketDateOnly } from '../../../shared/allcommon/tree/FnFormatTicketDate.ts'
import { useMainAppContext } from '../../../shared/context/hooks/MainAppHooks.ts'
import { useStatusBarContext } from '../../../shared/context/hooks/StatusBarHooks.ts'
import { ISubsDoc, IVssDownloadDoc, useSubs, useSubDownloads, useActivities } from '@n20a/libfsdb'
import { YesNoFormContainer } from '../../../shared/basic/yesnoformcontainer/YesNoFormContainer.tsx'
import { Splitter, SplitterPanel } from 'primereact/splitter'
import { BasicGrid } from '../../../shared/tablegrid/BasicGrid'
import type { IBasicGridColDef } from '../../../shared/allinterface/tablegrid/IBasicGrid'
import type { AgGridReact } from 'ag-grid-react'
import type { ICellRendererParams } from 'ag-grid-community'
import * as XLSX from 'xlsx'
import { saveAs } from 'file-saver'

type ISubDoc = ISubsDoc & {
    buyer?: string;
    ProductName?: string;
};
interface IMySubscriptions {
    uniqueName: string; // uniqueName for the control and required
    featureId: string; // feature id
    headerText?: string; // header text coming from the selected menu item
    handleShowUserMessage?: (messageText: string) => void;
}

/**
 * Parses any date format (Firestore timestamp object { seconds, nanoseconds },
 * object with toDate(), numeric epoch, or ISO date string) into a JavaScript Date.
 */
const parseToDate = (value: unknown): Date | null => {
    if (!value) return null;
    if (value instanceof Date) return value;
    if (typeof value === 'object') {
        if ('toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
            return (value as { toDate: () => Date }).toDate();
        }
        if ('seconds' in value && typeof (value as { seconds: number }).seconds === 'number') {
            return new Date((value as { seconds: number }).seconds * 1000);
        }
        if ('_seconds' in value && typeof (value as { _seconds: number })._seconds === 'number') {
            return new Date((value as { _seconds: number })._seconds * 1000);
        }
    }
    if (typeof value === 'number') {
        return new Date(value < 1e11 ? value * 1000 : value);
    }
    if (typeof value === 'string') {
        const ms = Date.parse(value);
        return isNaN(ms) ? null : new Date(ms);
    }
    return null;
};

const toDateString = (value: unknown): string => {
    if (!value) return '';
    if (typeof value === 'string') return value;
    const d = parseToDate(value);
    return d ? d.toISOString() : '';
};

const formatSubDate = (value: unknown, _dateFormat: string = 'MM/dd/yyyy'): string => {
    const d = parseToDate(value);
    if (!d) return '';
    return FnFormatTicketDateOnly(d) || d.toLocaleDateString();
};

/* Helper to check whether a subscription license has expired. */
const isSubscriptionExpired = (endDateValue: unknown): boolean => {
    const d = parseToDate(endDateValue);
    if (!d) {
        return false;
    }
    return d.getTime() < Date.now();
};

const normalizeSub = (sub: Record<string, any>): ISubDoc => {
    const subsid = String(
        sub.subsid ?? sub._NZLicenseKey ?? sub._nzlicensekey ?? sub.licensekey ?? sub.id ?? ''
    ).trim();
    const product = String(
        sub.product ?? sub.ProductName ?? sub.productname ?? 'NetZoom'
    ).trim();
    const startDateRaw = toDateString(sub.startdate ?? sub.StartDate ?? sub.datecreated);
    const endDateRaw = toDateString(sub.enddate ?? sub.EndDate);
    const status = String(sub.status ?? sub.Status ?? '').trim();
    const buyer = String(sub.buyer ?? sub.Buyer ?? '').trim();
    const orderid = String(sub.orderid ?? sub.OrderID ?? '').trim();
    const bid = String(sub.bid ?? '').trim();
    const cid = String(sub.cid ?? '').trim();
    const productkey = String(sub.productkey ?? sub.productKey ?? sub._NZLicenseKey ?? sub.licensekey ?? '').trim();
    const statusupdatedby = String(sub.statusupdatedby ?? '').trim();
    const statusreason = String(sub.statusreason ?? '').trim();
    const datecreated = toDateString(sub.datecreated);
    const monitor = Boolean(sub.monitor ?? false);
    const monitorupdated = toDateString(sub.monitorupdated);

    return {
        ...sub,
        bid,
        cid,
        orderid,
        monitorupdated,
        monitor,
        buyer,
        subsid,
        subscription: String(sub.subscription ?? subsid),
        product,
        productkey,
        status,
        statusupdatedby,
        statusreason,
        startdate: startDateRaw,
        enddate: endDateRaw,
        datecreated,
    };
};

const getStatusStyle = (statusStr: string, isExpired: boolean): { text: string; color: string } => {
    const raw = (statusStr || '').trim().toLowerCase();
    if (raw === 'expired' || (isExpired && !raw)) {
        return { text: 'Expired', color: 'red' };
    }
    if (raw === 'block' || raw === 'blocked') {
        return { text: 'Block', color: 'black' };
    }
    if (raw === 'active' || (!raw && !isExpired)) {
        return { text: 'Active', color: 'green' };
    }
    const formatted = statusStr ? statusStr.charAt(0).toUpperCase() + statusStr.slice(1).toLowerCase() : 'Active';
    const lower = formatted.toLowerCase();
    if (lower.includes('expir')) {
        return { text: formatted, color: 'red' };
    }
    if (lower.includes('block')) {
        return { text: formatted, color: 'black' };
    }
    if (lower.includes('activ')) {
        return { text: formatted, color: 'green' };
    }
    return { text: formatted, color: 'green' };
};

/* Card fields configured to render:
 * Top Header row (space-between):
 *   Left:  Subscription: <subsid>
 *   Right: Red Delete Icon
 * Middle Detail row (space-between):
 *   Left:  <Status (Green/Red/Black)> Product: <ProductName>
 *   Right: Start Date: <StartDate>   End Date: <EndDate>
 * Bottom Detail row (space-between):
 *   Left:  Order ID: <OrderID>
 *   Right: Buyer: <Buyer>
 */
const getLicenseFields = (sub: ISubDoc, dateFormat: string = 'MM/dd/yyyy'): ICardLayoutField[] => {
    const isExpired = isSubscriptionExpired(sub.enddate);
    const { text: statusText, color: statusColor } = getStatusStyle(sub.status || '', isExpired);

    const productTitleContent = (
        <span style={{ fontSize: '11px', color: 'var(--textprimary, #333333)' }}>
            <span style={{ color: statusColor, fontWeight: '600' }}>{statusText}</span>
            {' Product: '}
            <span>{sub.product || 'NetZoom'}</span>
        </span>
    );

    const datesStr = `Start Date: ${formatSubDate(sub.startdate, dateFormat) || 'N/A'}   End Date: ${formatSubDate(sub.enddate, dateFormat) || 'N/A'}`;

    return [
        {
            Name: "",
            Value: `Subscription: ${sub.subsid}`,
            Header: 1,
        },
        {
            Name: "",
            Value: `${statusText} Product: ${sub.product || 'NetZoom'}`,
            ValueContent: productTitleContent,
            Group: "header-info-row",
            Row: "space-between",
        },
        {
            Name: "",
            Value: datesStr,
            Group: "header-info-row",
            Row: "space-between",
        },
        {
            Name: "Order ID",
            Value: sub.orderid || sub.subsid || 'N/A',
            Group: "sub-info-row",
            Row: "space-between",
        },
        {
            Name: "Buyer",
            Value: sub.buyer || 'N/A',
            Group: "sub-info-row",
            Row: "space-between",
        },
    ];
};

const MySubscriptions = (mySubscriptionsProps: IMySubscriptions) => {
    const [selectedLicenseId, setSelectedLicenseId] = useState<string>();
    const mainAppContext = useMainAppContext();
    const statusBarContext = useStatusBarContext();
    const statusBarContextRef = useRef(statusBarContext);
    statusBarContextRef.current = statusBarContext;

    const authSession = mainAppContext.authSession;
    const bid = String(authSession?.bid ?? '').trim();
    const cid = String(authSession?.cid ?? '').trim();

    const [promptMessage, setPromptMessage] = useState<string>('');
    const [isPromptOpen, setIsPromptOpen] = useState<boolean>(false);
    const [deleteSubTarget, setDeleteSubTarget] = useState<ISubDoc | null>(null);
    const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState<boolean>(false);

    const [downloadList, setDownloadList] = useState<IVssDownloadDoc[]>([]);
    const downloadsGridRef = useRef<AgGridReact>(null);

    // Subcollection hook to manage downloads for the selected subscription
    const {
        items: subDownloads,
        getItems: getDownloadItems,
        reset: resetDownloads,
    } = useSubDownloads(bid, selectedLicenseId || '');

    const getDownloadItemsRef = useRef(getDownloadItems);
    getDownloadItemsRef.current = getDownloadItems;
    const resetDownloadsRef = useRef(resetDownloads);
    resetDownloadsRef.current = resetDownloads;
    const lastFetchedDownloadsKeyRef = useRef<string>('');

    useEffect(() => {
        if (!bid || !selectedLicenseId) {
            lastFetchedDownloadsKeyRef.current = '';
            resetDownloadsRef.current();
            setDownloadList([]);
            return;
        }

        const fetchKey = `${bid}_${selectedLicenseId}`;
        if (lastFetchedDownloadsKeyRef.current === fetchKey) {
            return;
        }
        lastFetchedDownloadsKeyRef.current = fetchKey;

        let isCancelled = false;
        void (async () => {
            statusBarContextRef.current?.setIsLoading?.(true);
            statusBarContextRef.current?.setLoadingLabel?.('Loading downloads...');
            try {
                const res = await getDownloadItemsRef.current();
                if (!isCancelled) {
                    if (Array.isArray(res) && res.length > 0) {
                        setDownloadList(res as unknown as IVssDownloadDoc[]);
                    } else {
                        setDownloadList([]);
                    }
                }
            } catch (err) {
                console.error("MySubscriptions: failed to get download items", err);
                if (!isCancelled) {
                    setDownloadList([]);
                }
            } finally {
                statusBarContextRef.current?.setIsLoading?.(false);
                statusBarContextRef.current?.setLoadingLabel?.('');
            }
        })();

        return () => {
            isCancelled = true;
            statusBarContextRef.current?.setIsLoading?.(false);
            statusBarContextRef.current?.setLoadingLabel?.('');
        };
    }, [bid, selectedLicenseId]);

    const effectiveDownloads = useMemo<IVssDownloadDoc[]>(() => {
        if (downloadList.length > 0) {
            return downloadList;
        }
        if (Array.isArray(subDownloads) && subDownloads.length > 0) {
            return subDownloads as unknown as IVssDownloadDoc[];
        }
        return [];
    }, [downloadList, subDownloads]);

    const showRightPane = Boolean(
        selectedLicenseId && effectiveDownloads.length > 0
    );

    const downloadColumnDefs = useMemo<IBasicGridColDef[]>(() => [
        {
            headerName: 'EQID',
            field: 'eqid',
            width: 140,
            resizable: true,
            sortable: true,
            filter: true,
        },
        {
            headerName: 'File Name',
            field: 'filename',
            flex: 1,
            minWidth: 200,
            resizable: true,
            sortable: true,
            filter: true,
        },
        {
            headerName: 'Date Used',
            field: 'dateused',
            width: 180,
            resizable: true,
            sortable: true,
            filter: true,
            comparator: (valueA: unknown, valueB: unknown) => {
                const timeA = parseToDate(valueA)?.getTime() ?? 0;
                const timeB = parseToDate(valueB)?.getTime() ?? 0;
                return timeA - timeB;
            },
            cellRenderer: (params: ICellRendererParams) => (
                <span>{params.value ? formatSubDate(params.value, mainAppContext.appDateFormat) || String(params.value) : ''}</span>
            ),
        },
    ], [mainAppContext.appDateFormat]);

    const handleDownloadDownloadsExcel = useCallback(() => {
        const rows: (string | number)[][] = [
            ['EQID', 'File Name', 'Date Used']
        ];
        effectiveDownloads.forEach((row) => {
            const legacyDateUsed = (row as IVssDownloadDoc & { dateused?: unknown }).dateused;
            rows.push([
                String(row.eqid || ''),
                String(row.filename || ''),
                formatSubDate(legacyDateUsed, mainAppContext.appDateFormat) || String(legacyDateUsed || ''),
            ]);
        });

        if (rows.length <= 1) return;

        try {
            const workbook = XLSX.utils.book_new();
            const worksheet = XLSX.utils.aoa_to_sheet(rows);
            XLSX.utils.book_append_sheet(workbook, worksheet, 'Downloads');
            const wbout = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
            const blob = new Blob([wbout], {
                type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            });
            saveAs(blob, `downloads_${selectedLicenseId || 'sub'}.xlsx`);
        } catch (error) {
            console.error('MySubscriptions: failed to export downloads Excel', error);
        }
    }, [effectiveDownloads, selectedLicenseId, mainAppContext.appDateFormat]);

    // SMDB hook from @n20a/libfsdb to manage subscriptions for current user
    const { subs, loading, error, getSubs, deleteSub } = useSubs(bid);

    // SMDB hook to manage user activities and logging
    const { createActivity } = useActivities(bid);

    const getSubsRef = useRef(getSubs);
    getSubsRef.current = getSubs;
    const lastFetchedSubsKeyRef = useRef<string>('');

    useEffect(() => {
        if (!bid) {
            lastFetchedSubsKeyRef.current = '';
            return;
        }
        const fetchKey = `${bid}_${cid}`;
        if (lastFetchedSubsKeyRef.current === fetchKey) {
            return;
        }
        lastFetchedSubsKeyRef.current = fetchKey;

        let isCancelled = false;
        statusBarContextRef.current?.setIsLoading?.(true);
        statusBarContextRef.current?.setLoadingLabel?.('Loading subscriptions...');
        const filters = cid
            ? [{ field: 'cid', op: '==' as const, value: cid }]
            : undefined;
        void getSubsRef.current(filters).finally(() => {
            statusBarContextRef.current?.setIsLoading?.(false);
            statusBarContextRef.current?.setLoadingLabel?.('');
        });
        return () => {
            isCancelled = true;
            statusBarContextRef.current?.setIsLoading?.(false);
            statusBarContextRef.current?.setLoadingLabel?.('');
        };
    }, [bid, cid]);

    // Live data from useSubs hook
    const licenses = useMemo<ISubDoc[]>(() => {
        if (Array.isArray(subs)) {
            return subs.map(normalizeSub);
        }
        return [];
    }, [subs]);

    const handleDeleteClick = (sub: ISubDoc) => {
        setDeleteSubTarget(sub);
        setIsDeleteConfirmOpen(true);
    };

    const handleConfirmDelete = async () => {
        if (!deleteSubTarget) return;
        const target = deleteSubTarget;
        const subsidToDelete = String(
            target.subsid || (target as any)._NZLicenseKey || (target as any).EntID || ''
        ).trim();

        if (!subsidToDelete) {
            setIsDeleteConfirmOpen(false);
            setDeleteSubTarget(null);
            return;
        }

        try {
            setIsDeleteConfirmOpen(false);
            statusBarContext?.setIsLoading?.(true);
            statusBarContext?.setLoadingLabel?.('Deleting subscription...');

            const result = await deleteSub(subsidToDelete);
            if (!result || result.success === false) {
                console.error("MySubscriptions: deleteSub returned failure", result?.error);
            }

            const now = new Date().toISOString();
            const logMessage = `${cid || 'User'} of ${bid} deleted subscription ${subsidToDelete} successfully.`;
            try {
                if (mainAppContext.createActivityLog) {
                    await mainAppContext.createActivityLog(logMessage);
                }
            } catch (logErr) {
                console.error("MySubscriptions: mainAppContext.createActivityLog failed", logErr);
            }

            try {
                if (bid) {
                    await createActivity({
                        bid,
                        cid: cid || 'User',
                        activityid: `activity_${cid || 'User'}_${Date.now()}`,
                        message: logMessage,
                        monitorupdated: now,
                        monitor: false,
                        datecreated: now,
                    });
                }
            } catch (directLogErr) {
                console.error("MySubscriptions: direct createActivity failed", directLogErr);
            }

            if (selectedLicenseId === target.subsid) {
                setSelectedLicenseId(undefined);
                setDownloadList([]);
                resetDownloads();
            }

            setPromptMessage("Subscription deleted successfully.");
            setIsPromptOpen(true);

            // Re-fetch user's subscriptions
            lastFetchedSubsKeyRef.current = '';
            await getSubs(cid ? [{ field: 'cid', op: '==' as const, value: cid }] : undefined);
        } catch (err: any) {
            console.error("MySubscriptions: failed to delete subscription", err);
            setPromptMessage(`Failed to delete subscription: ${err?.message || 'Unknown error'}`);
            setIsPromptOpen(true);
        } finally {
            setDeleteSubTarget(null);
            statusBarContext?.setIsLoading?.(false);
            statusBarContext?.setLoadingLabel?.('');
        }
    };

    const subscriptionsListContent = (
        <div className='nz-my-subscriptions-list'>
            {loading && (!subs || subs.length === 0) ? (
                <div style={{
                    padding: '1rem', color: 'var(--textsecondary, #6b7280)',
                    height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'flex-start'
                }}>
                    Loading subscriptions...
                </div>
            ) : null}
            {error ? (
                <div style={{ padding: '1rem', color: 'red' }}>
                    Error: {error}
                </div>
            ) : null}
            {!loading && licenses.length === 0 ? (
                <div style={{
                    padding: '1rem', color: 'var(--textsecondary, #6b7280)',
                    height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'left'
                }}>
                    No subscriptions found.
                </div>
            ) : null}
            {licenses.map((sub) => {
                const isExpired = isSubscriptionExpired(sub.enddate);
                return (
                    <CardLayout
                        key={sub.subsid}
                        uniqueName={`${mySubscriptionsProps.uniqueName}-${sub.subsid}`}
                        featureId={mySubscriptionsProps.featureId}
                        data={sub}
                        fields={getLicenseFields(sub, mainAppContext.appDateFormat)}
                        className={`nz-my-subscriptions-card ${isExpired ? 'nz-my-subscriptions-card-expired' : ''}`.trim()}
                        isSelected={selectedLicenseId === sub.subsid}
                        hideRightMouseMenu={true}
                        keyboardNavigationOrientation={'vertical'}
                        tabIndex={0}
                        onClick={() => setSelectedLicenseId(sub.subsid)}
                        allowDeleteButton={true}
                        handleMouseForDelete={(data) => handleDeleteClick(data as ISubDoc)}
                    />
                );
            })}
        </div>
    );

    return (
        <div key={mySubscriptionsProps.uniqueName} className='nz-my-subscriptions-container nz-wh-100'>
            <div className='nz-sub-header' style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Label
                    uniqueName={`${mySubscriptionsProps.uniqueName}-header`}
                    label={mySubscriptionsProps.headerText ?? "My Subscriptions"}
                    fontWeight='bold' />
            </div>
            <div className='nz-my-subscriptions-body'>
                {showRightPane ? (
                    <Splitter className="nz-wh-100 nz-my-subscriptions-splitter" layout="horizontal">
                        <SplitterPanel size={40} minSize={25} className="nz-my-subscriptions-left-pane">
                            {subscriptionsListContent}
                        </SplitterPanel>
                        <SplitterPanel size={60} minSize={30} className="nz-my-subscriptions-right-pane">
                            <div className="nz-wh-100" style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
                                <div className="nz-sub-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <Label
                                        uniqueName={`${mySubscriptionsProps.uniqueName}-downloads-header`}
                                        label={`Downloads (${selectedLicenseId})`}
                                        fontWeight="600"
                                    />
                                </div>
                                <div style={{ flex: '1 1 auto', minHeight: 0, overflow: 'hidden' }}>
                                    <BasicGrid
                                        gridRef={downloadsGridRef}
                                        showGrid={true}
                                        uniqueName={`${mySubscriptionsProps.uniqueName}-downloads-grid`}
                                        allowAutoSizeColumn={false}
                                        containerName="nz_sub_downloads"
                                        instanceName="nz_sub_downloads"
                                        featureId={mySubscriptionsProps.featureId}
                                        allowColumnResize={true}
                                        isExportOnCopy={true}
                                        handleDownloadData={handleDownloadDownloadsExcel}
                                        exportFileName={`downloads_${selectedLicenseId}`}
                                        rowData={effectiveDownloads}
                                        isReadOnly={true}
                                        allowColumnFilter={true}
                                        columnDefs={downloadColumnDefs}
                                        allowPagination={true}
                                        paginationAutoPageSize={true}
                                        allowSort={true}
                                        totalRecords={effectiveDownloads.length}
                                        featureData={undefined}
                                    />
                                </div>
                            </div>
                        </SplitterPanel>
                    </Splitter>
                ) : (
                    subscriptionsListContent
                )}
            </div>

            {/* Prompt Dialog */}
            <YesNoFormContainer
                isOpen={isPromptOpen}
                uniqueName="my-subscriptions-prompt-dialog"
                message={promptMessage}
                dialogTitle="Information"
                showOkButton={true}
                handleOkButtonClick={() => setIsPromptOpen(false)}
                handleYesButtonClick={() => setIsPromptOpen(false)}
                handleNoButtonClick={() => setIsPromptOpen(false)}
            />

            {/* Delete Confirmation Dialog */}
            <YesNoFormContainer
                isOpen={isDeleteConfirmOpen}
                uniqueName="my-subscriptions-delete-confirm-dialog"
                message={`Are you sure you want to delete subscription ${deleteSubTarget?.subsid || ''}?`}
                dialogTitle="Delete Confirmation"
                showOkButton={false}
                handleYesButtonClick={() => void handleConfirmDelete()}
                handleNoButtonClick={() => {
                    setIsDeleteConfirmOpen(false);
                    setDeleteSubTarget(null);
                }}
            />
        </div>
    )
}

export { MySubscriptions }
export default MySubscriptions
