
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import * as XLSX from 'xlsx'
import { saveAs } from 'file-saver'
import { AgGridReact } from 'ag-grid-react'
import type { ICellRendererParams } from 'ag-grid-community'
import { Filter24x24 } from '@n20a/libicon'
import { useContactActivities, type IFirestoreOrderBy, type IFirestoreQueryFilter } from '@n20a/libfsdb'
import { DisplayControlEnums } from '../../../shared/alldefaultprops/basic/DefaultPropsFormContainer'
import { Label } from '../../../shared/basic/label/Label'
import { ActionImage } from '../../../shared/basic/actionimage/ActionImage'
import { BasicGrid } from '../../../shared/tablegrid/BasicGrid'
import type { IBasicGridColDef } from '../../../shared/allinterface/tablegrid/IBasicGrid'
import { useMainAppContext } from '../../../shared/context/hooks/MainAppHooks'
import { FnConvertDateToUtcOrUtcToLocalDate } from '@n20a/libmiscfn'
import { FnFormatTicketDate } from '../../../shared/allcommon/tree/FnFormatTicketDate'
import { FnGetCssVariable } from '../../../shared/allcommon/FnGetCssVariable'
import { PopupFilterForm } from '../../../shared/searchfilter/popupfilterform/PopupFilterForm'
import { YesNoFormContainer } from '../../../shared/basic/yesnoformcontainer/YesNoFormContainer'
import type { IControl } from '../../../shared/settingsform/settingslibform/SettingsLibForm'
import './MyActivities.css'

interface IMyActivities {
    uniqueName: string;//uniqueName for the control and required
    featureId: string;// feature id
    headerText?: string;// header text coming from the selected menu item
    allowSort?: boolean;// allow grid column sort, defaults to true
    handleShowUserMessage?: (messageText: string) => void;
}

interface IActivitiesFilter {
    startDate?: string;
    endDate?: string;
    message?: string;
}

function formatActivityDate(value: unknown, dateFormat: string = 'MM/dd/yyyy'): string {
    if (value == null || value === '') {
        return '';
    }
    if (typeof value === 'string') {
        return FnFormatTicketDate(value) || value;
    }
    if (typeof value === 'object' && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
        return (value as { toDate: () => Date }).toDate().toLocaleString();
    }
    if (typeof value === 'object' && 'seconds' in value && typeof (value as { seconds: number }).seconds === 'number') {
        return new Date((value as { seconds: number }).seconds * 1000).toLocaleString();
    }
    return String(value);
}

function parseActivityDate(value: unknown, row?: Record<string, unknown>): number {
    if (value != null && value !== '') {
        if (typeof value === 'number') {
            return value;
        }
        if (value instanceof Date) {
            return value.getTime();
        }
        if (typeof value === 'object') {
            if ('toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
                return (value as { toDate: () => Date }).toDate().getTime();
            }
            if ('seconds' in value && typeof (value as { seconds: number }).seconds === 'number') {
                return (value as { seconds: number }).seconds * 1000;
            }
        }
        if (typeof value === 'string') {
            const parsed = Date.parse(value);
            if (!isNaN(parsed)) {
                return parsed;
            }
        }
    }
    // Fallback: extract timestamp if activityid ends with numeric timestamp (e.g. activity_cid_1788857795000)
    if (row && typeof row.activityid === 'string') {
        const match = row.activityid.match(/_(\d{10,13})$/);
        if (match) {
            const ts = Number(match[1]);
            if (!isNaN(ts)) {
                return ts;
            }
        }
    }
    return 0;
}

/**
 * Parse a filter date string to start or end of that calendar day (local time timestamp).
 */
function parseFilterDateBoundary(raw: string, isEndOfDay: boolean, dateFormat: string = 'MM/dd/yyyy'): number | null {
    if (!raw?.trim()) return null;
    const str = raw.trim();

    try {
        let utcIsoString = '';
        if (/^\d{4}[-/]\d{1,2}[-/]\d{1,2}/.test(str)) {
            const localFormatted = FnConvertDateToUtcOrUtcToLocalDate(dateFormat, str, false, false);
            if (localFormatted) {
                utcIsoString = FnConvertDateToUtcOrUtcToLocalDate(dateFormat, localFormatted, true, true);
            }
        } else {
            utcIsoString = FnConvertDateToUtcOrUtcToLocalDate(dateFormat, str, true, true);
        }

        if (utcIsoString) {
            const dateObj = new Date(utcIsoString);
            if (!isNaN(dateObj.getTime())) {
                const year = dateObj.getFullYear();
                const month = dateObj.getMonth();
                const day = dateObj.getDate();
                return isEndOfDay
                    ? new Date(year, month, day, 23, 59, 59, 999).getTime()
                    : new Date(year, month, day, 0, 0, 0, 0).getTime();
            }
        }
    } catch (err) {
        console.error('Error in parseFilterDateBoundary using FnConvertDateToUtcOrUtcToLocalDate:', err);
    }

    const d = new Date(str);
    if (!isNaN(d.getTime())) {
        return isEndOfDay
            ? new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999).getTime()
            : new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0).getTime();
    }

    return null;
}

function extractFieldValue(data: Record<string, unknown>, fieldName: string): string {
    if (!data || typeof data !== 'object') return '';

    if (data[fieldName] !== undefined && data[fieldName] !== null && String(data[fieldName]).trim() !== '') {
        return String(data[fieldName]);
    }

    const target = fieldName.toLowerCase().replace(/[^a-z0-9]/g, '');

    for (const [key, value] of Object.entries(data)) {
        if (value === undefined || value === null || String(value).trim() === '') continue;

        const kLower = key.toLowerCase();
        const cleanK = kLower.replace(/[^a-z0-9]/g, '');

        if (cleanK === target || kLower.endsWith(`_${fieldName.toLowerCase()}`) || kLower.includes(`_${fieldName.toLowerCase()}_`) || kLower.includes(fieldName.toLowerCase())) {
            return String(value);
        }
    }

    return '';
}

function extractDateRangeValues(data: Record<string, unknown>): { startDate: string; endDate: string } {
    let startDate = '';
    let endDate = '';

    for (const [key, value] of Object.entries(data)) {
        if ((key === 'dateRange' || key.toLowerCase().includes('daterange')) && value && typeof value === 'object') {
            const range = value as { startDate?: unknown; endDate?: unknown };
            if (range.startDate != null && String(range.startDate).trim() !== '') {
                startDate = String(range.startDate).trim();
            }
            if (range.endDate != null && String(range.endDate).trim() !== '') {
                endDate = String(range.endDate).trim();
            }
        }
    }

    if (!startDate) {
        startDate = extractFieldValue(data, 'StartDate') || extractFieldValue(data, 'startDate');
    }
    if (!endDate) {
        endDate = extractFieldValue(data, 'EndDate') || extractFieldValue(data, 'endDate');
    }

    return { startDate, endDate };
}

const MyActivities = (myActivitiesProps: IMyActivities) => {
    const headerTitle = myActivitiesProps.headerText ?? "My Activities";
    const mainAppContext = useMainAppContext();
    const bid = String(mainAppContext.authSession?.bid ?? '').trim();
    const cid = String(mainAppContext.authSession?.cid ?? '').trim();
    const { getActivities } = useContactActivities(bid, cid);
    const maxLogDocs = useMemo(() => {
        const apItem = mainAppContext.ap?.find(
            (item) => item.apName?.toLowerCase() === 'maxlogdocs'
        );
        const parsed = Number(apItem?.apValue);
        return Number.isFinite(parsed) && parsed > 0 ? parsed : 200;
    }, [mainAppContext.ap, mainAppContext.getApValue]);

    const [activities, setActivities] = useState<Record<string, unknown>[] | null>(null);
    const [loading, setLoading] = useState<boolean>(false);
    const [error, setError] = useState<string | null>(null);

    const gridRef = useRef<AgGridReact>(null);

    const [isFilterOpen, setIsFilterOpen] = useState(false);
    const [isFilterIconVisible, setIsFilterIconVisible] = useState(false);
    const [appliedFilter, setAppliedFilter] = useState<IActivitiesFilter>({});
    const [popupMessage, setPopupMessage] = useState<string>('');
    const [isPopupOpen, setIsPopupOpen] = useState<boolean>(false);

    const hasCheckedInitialLoadRef = useRef(false);
    const latestFilterValuesRef = useRef<Record<string, unknown>>({});
    const bidRef = useRef(bid);
    bidRef.current = bid;

    const fetchActivitiesData = useCallback(async (dateFilter?: { startDate?: string; endDate?: string }): Promise<Record<string, unknown>[]> => {
        if (!bidRef.current) {
            setActivities([]);
            return [];
        }
        setLoading(true);
        setError(null);
        try {
            const filters: IFirestoreQueryFilter[] = [
                { field: 'bid', op: '==', value: bidRef.current },
            ];
            if (dateFilter?.startDate?.trim()) {
                const startTs = parseFilterDateBoundary(dateFilter.startDate.trim(), false, mainAppContext.appDateFormat);
                if (startTs != null) {
                    filters.push({ field: 'datecreated', op: '>=', value: new Date(startTs).toISOString() });
                }
            }
            if (dateFilter?.endDate?.trim()) {
                const endTs = parseFilterDateBoundary(dateFilter.endDate.trim(), true, mainAppContext.appDateFormat);
                if (endTs != null) {
                    filters.push({ field: 'datecreated', op: '<=', value: new Date(endTs).toISOString() });
                }
            }

            const data = await (getActivities as (
                filters?: IFirestoreQueryFilter[],
                fetchByFilter?: unknown,
                limit?: number,
                orderBy?: IFirestoreOrderBy,
            ) => Promise<Record<string, unknown>[] | null>)(
                filters,
                undefined,
                maxLogDocs + 1,
                { field: 'datecreated', direction: 'desc' }
            );
            const rows = data ?? [];
            setActivities(rows);
            return rows;
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to fetch activities');
            setActivities([]);
            return [];
        } finally {
            setLoading(false);
        }
    }, [getActivities, maxLogDocs, mainAppContext.appDateFormat]);

    useEffect(() => {
        void fetchActivitiesData();
    }, [fetchActivitiesData]);

    useEffect(() => {
        if (!loading && activities !== null) {
            if (!hasCheckedInitialLoadRef.current) {
                hasCheckedInitialLoadRef.current = true;
                if (activities.length > maxLogDocs) {
                    setIsFilterIconVisible(true);
                    setPopupMessage(`More than ${maxLogDocs} records exist. Please use filter to refine your search.`);
                    setIsPopupOpen(true);
                } else {
                    setIsFilterIconVisible(false);
                }
            }
        }
    }, [loading, activities, maxLogDocs]);

    // profileString built from appliedFilter — used to pre-populate the filter form on reopen.
    const filterProfileString = useMemo(() => {
        if (!appliedFilter.startDate && !appliedFilter.endDate && !appliedFilter.message) return '';
        return JSON.stringify([{
            StartDate: appliedFilter.startDate ?? '',
            EndDate: appliedFilter.endDate ?? '',
            message: appliedFilter.message ?? '',
        }]);
    }, [appliedFilter]);

    const filterFormControls = useMemo<IControl[]>(() => [
        {
            CanChange: 1,
            IsRequired: 0,
            GroupName: 'FilterDetails',
            GroupNameDesc: 'Filter Activities',
            SubGroupEntID: '',
            SubGroupName: 'FormControl',
            SubGroupNameDesc: '',
            _AP: 'StartDate',
            PropertyLabel: 'Date Created',
            NameDesc: 'Filter activities by start date',
            DefaultAPValue: appliedFilter.startDate ?? '',
            Value: appliedFilter.startDate || null,
            ValueDesc: '',
            SortOrder: 1,
            MaxInstances: 0,
            InputMask: null,
            RegEx: null,
            DisplayGroupControl: 'Filter Activities',
            DisplayControl: DisplayControlEnums.DateControl,
            ChangeEvent: '',
            Secured: false,
            IsNZ: true,
            EntID: 'StartDate',
            RecID: 'StartDate',
            LastUpdated: '',
            EntityName: 'Activity',
            Name: 'StartDate',
            disabled: false,
        },
        {
            CanChange: 1,
            IsRequired: 0,
            GroupName: 'FilterDetails',
            GroupNameDesc: 'Filter Activities',
            SubGroupEntID: '',
            SubGroupName: 'FormControl',
            SubGroupNameDesc: '',
            _AP: 'EndDate',
            PropertyLabel: 'End Date',
            NameDesc: 'Filter activities by end date',
            DefaultAPValue: appliedFilter.endDate ?? '',
            Value: appliedFilter.endDate || null,
            ValueDesc: '',
            SortOrder: 2,
            MaxInstances: 0,
            InputMask: null,
            RegEx: null,
            DisplayGroupControl: 'Filter Activities',
            DisplayControl: DisplayControlEnums.DateControl,
            ChangeEvent: '',
            Secured: false,
            IsNZ: true,
            EntID: 'EndDate',
            RecID: 'EndDate',
            LastUpdated: '',
            EntityName: 'Activity',
            Name: 'EndDate',
            disabled: false,
        },
        {
            CanChange: 1,
            IsRequired: 0,
            GroupName: 'FilterDetails',
            GroupNameDesc: 'Filter Activities',
            SubGroupEntID: '',
            SubGroupName: 'FormControl',
            SubGroupNameDesc: '',
            _AP: 'message',
            PropertyLabel: 'Message',
            NameDesc: 'Filter by message content',
            DefaultAPValue: appliedFilter.message ?? '',
            Value: appliedFilter.message || null,
            ValueDesc: '',
            SortOrder: 3,
            MaxInstances: 0,
            InputMask: null,
            RegEx: null,
            DisplayGroupControl: 'Filter Activities',
            DisplayControl: DisplayControlEnums.EditTextControl,
            ChangeEvent: '',
            Secured: false,
            IsNZ: true,
            EntID: 'message',
            RecID: 'message',
            LastUpdated: '',
            EntityName: 'Activity',
            Name: 'message',
            disabled: false,
        },
    ], [appliedFilter]);

    const columnDefs = useMemo<IBasicGridColDef[]>(() => [
        {
            headerName: 'Date Created',
            field: 'datecreated',
            width: 180,
            resizable: true,
            sortable: myActivitiesProps.allowSort ?? true,
            sort: 'desc',
            comparator: (valueA: unknown, valueB: unknown, nodeA, nodeB) => {
                const timeA = parseActivityDate(valueA, nodeA?.data as Record<string, unknown> | undefined);
                const timeB = parseActivityDate(valueB, nodeB?.data as Record<string, unknown> | undefined);
                return timeA - timeB;
            },
            cellRenderer: (params: ICellRendererParams) => (
                <span>{formatActivityDate(params.value, mainAppContext.appDateFormat)}</span>
            ),
        },
        {
            headerName: 'Message',
            field: 'message',
            flex: 1,
            minWidth: 220,
            resizable: true,
            sortable: myActivitiesProps.allowSort ?? true,
        },
    ], [myActivitiesProps.allowSort, mainAppContext.appDateFormat]);

    const allFilteredRows = useMemo(() => {
        if (!activities?.length) return [];
        let list = [...activities];

        const hasStartDate = Boolean(appliedFilter.startDate?.trim());
        const hasEndDate = Boolean(appliedFilter.endDate?.trim());

        if (hasStartDate || hasEndDate) {
            const startTs = hasStartDate ? parseFilterDateBoundary(appliedFilter.startDate!.trim(), false, mainAppContext.appDateFormat) : null;
            const endTs = hasEndDate ? parseFilterDateBoundary(appliedFilter.endDate!.trim(), true, mainAppContext.appDateFormat) : null;

            list = list.filter((row) => {
                const ts = parseActivityDate(row.datecreated, row as Record<string, unknown>);
                if (!ts) return false;
                if (startTs != null && ts < startTs) return false;
                if (endTs != null && ts > endTs) return false;
                return true;
            });
        }

        if (appliedFilter.message?.trim()) {
            const words = appliedFilter.message.trim().toLowerCase().split(/\s+/).filter(Boolean);
            list = list.filter((row) => {
                const msg = String(row.message || '').toLowerCase();
                return words.every((w) => msg.includes(w));
            });
        }

        return list.sort((a, b) => {
            const timeA = parseActivityDate(a?.datecreated, a as Record<string, unknown>);
            const timeB = parseActivityDate(b?.datecreated, b as Record<string, unknown>);
            return timeB - timeA; // Descending: newest record on top
        });
    }, [activities, appliedFilter, mainAppContext.appDateFormat]);

    // Slice to display max maxLogDocs records on grid
    const rowData = useMemo(() => {
        return allFilteredRows.slice(0, maxLogDocs);
    }, [allFilteredRows, maxLogDocs]);

    const handleDownloadExcel = useCallback(() => {
        const api = gridRef.current?.api;
        const rows: (string | number)[][] = [
            ['Date Created', 'Message']
        ];

        if (api) {
            api.forEachNodeAfterFilterAndSort((node) => {
                if (node.group) return;
                const dateVal = formatActivityDate(node.data?.datecreated, mainAppContext.appDateFormat);
                const msgVal = node.data?.message != null ? String(node.data.message) : '';
                rows.push([dateVal, msgVal]);
            });
        } else if (rowData.length > 0) {
            rowData.forEach((row) => {
                const dateVal = formatActivityDate(row.datecreated, mainAppContext.appDateFormat);
                const msgVal = row.message != null ? String(row.message) : '';
                rows.push([dateVal, msgVal]);
            });
        }

        if (rows.length <= 1) {
            return;
        }

        try {
            const workbook = XLSX.utils.book_new();
            const worksheet = XLSX.utils.aoa_to_sheet(rows);
            XLSX.utils.book_append_sheet(workbook, worksheet, 'MyActivities');

            const wbout = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
            const blob = new Blob([wbout], {
                type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            });
            saveAs(blob, 'myactivities.xlsx');
        } catch (error) {
            console.error('MyActivities: failed to export Excel', error);
            myActivitiesProps.handleShowUserMessage?.('Unable to export activities. Please try again.');
        }
    }, [rowData, myActivitiesProps, mainAppContext.appDateFormat]);

    const handleApplyFilter = useCallback(async (_filterDataJson: string, parsedData: Record<string, unknown>) => {
        const merged = { ...latestFilterValuesRef.current, ...parsedData };
        const { startDate, endDate } = extractDateRangeValues(merged);
        const message = extractFieldValue(merged, 'message').trim();

        setAppliedFilter({ startDate, endDate, message });
        setIsFilterOpen(false);

        const fetched = await fetchActivitiesData({ startDate, endDate });
        let list = [...fetched];
        if (startDate || endDate) {
            const startTs = startDate ? parseFilterDateBoundary(startDate, false, mainAppContext.appDateFormat) : null;
            const endTs = endDate ? parseFilterDateBoundary(endDate, true, mainAppContext.appDateFormat) : null;

            list = list.filter((row) => {
                const ts = parseActivityDate(row.datecreated, row as Record<string, unknown>);
                if (!ts) return false;
                if (startTs != null && ts < startTs) return false;
                if (endTs != null && ts > endTs) return false;
                return true;
            });
        }
        if (message) {
            const words = message.toLowerCase().split(/\s+/).filter(Boolean);
            list = list.filter((row) => {
                const msg = String(row.message || '').toLowerCase();
                return words.every((w) => msg.includes(w));
            });
        }

        if (list.length > maxLogDocs) {
            setPopupMessage(`More than ${maxLogDocs} records exist. Please use filter to refine your search.`);
            setIsPopupOpen(true);
        }
    }, [fetchActivitiesData, maxLogDocs, mainAppContext.appDateFormat]);

    const showGrid = !loading && !error && rowData.length > 0;

    return (
        <div key={myActivitiesProps.uniqueName} className='nz-my-activities-container nz-wh-100'>
            <div className='nz-sub-header'>
                <div className='nz-d-flex-row nz-align-center'>
                    <Label
                        uniqueName={`${myActivitiesProps.uniqueName}-header`}
                        label={headerTitle}
                        fontWeight='600'
                    />
                </div>

            </div>
            <div className='nz-my-activities-content'>
                <div className='nz-activities-grid'>
                    <div className="nz-filter-activity">
                        {isFilterIconVisible && (
                            <ActionImage
                                uniqueName={`${myActivitiesProps.uniqueName}-filter-ai`}
                                image={{
                                    uniqueName: `${myActivitiesProps.uniqueName}-filter-image`,
                                    source: (
                                        <Filter24x24
                                            size={FnGetCssVariable('--image-size-2')}
                                            fill="none"
                                            strokeWidth={1}
                                        />
                                    ),
                                    w: 'var(--image-size-2)',
                                    tooltip: 'Filter Activities',
                                    type: 'svg',
                                }}
                                w={'var(--node_height)'}
                                h={'var(--node_height)'}
                                actionCode="filter"
                                handleMouse={() => setIsFilterOpen(true)}
                            />
                        )}
                    </div>
                    {loading ? (
                        <div className='nz-activities-status'>Loading...</div>
                    ) : error ? (
                        <div className='nz-activities-status'>{error}</div>
                    ) : showGrid ? (
                        <BasicGrid
                            gridRef={gridRef}
                            showGrid={true}
                            uniqueName={`${myActivitiesProps.uniqueName}-grid`}
                            allowAutoSizeColumn={false}
                            containerName='nz_my_activities'
                            instanceName='nz_my_activities'
                            featureId={myActivitiesProps.featureId}
                            allowColumnResize={true}
                            isExportOnCopy={true}
                            handleDownloadData={handleDownloadExcel}
                            exportFileName='myactivities'
                            rowData={rowData}
                            isReadOnly={true}
                            allowColumnFilter={true}
                            columnDefs={columnDefs}
                            allowPagination={true}
                            paginationAutoPageSize={true}
                            allowSort={myActivitiesProps.allowSort ?? true}
                            totalRecords={rowData.length}
                            featureData={undefined}
                        />
                    ) : (
                        <div className='nz-activities-status'>Activity log details not found.</div>
                    )}
                </div>
            </div>
            {isFilterOpen && (() => {
                latestFilterValuesRef.current = {
                    StartDate: appliedFilter.startDate ?? '',
                    EndDate: appliedFilter.endDate ?? '',
                    startDate: appliedFilter.startDate ?? '',
                    endDate: appliedFilter.endDate ?? '',
                    message: appliedFilter.message ?? '',
                };
                return (
                    <PopupFilterForm
                        uniqueName={`${myActivitiesProps.uniqueName}-popup-filter`}
                        isOpen={isFilterOpen}
                        headerText="Filter Activities"
                        controls={filterFormControls}
                        profileString={filterProfileString}
                        isFilterChange={Boolean(appliedFilter.startDate || appliedFilter.endDate || appliedFilter.message)}
                        onApplyFilter={handleApplyFilter}
                        onFilterChange={(values) => {
                            const { startDate, endDate } = extractDateRangeValues(values);
                            const msgVal = extractFieldValue(values, 'message');
                            latestFilterValuesRef.current = {
                                ...latestFilterValuesRef.current,
                                ...values,
                                ...(startDate ? { StartDate: startDate, startDate } : {}),
                                ...(endDate ? { EndDate: endDate, endDate } : {}),
                                ...(msgVal ? { message: msgVal } : {}),
                            };
                        }}
                        onClose={() => setIsFilterOpen(false)}
                    />
                );
            })()}
            {isPopupOpen && <YesNoFormContainer
                uniqueName={`${myActivitiesProps.uniqueName}-over-500-popup`}
                isOpen={isPopupOpen}
                message={popupMessage}
                dialogTitle="Information"
                showOkButton={true}
                handleOkButtonClick={() => setIsPopupOpen(false)}
            />}
        </div>
    )
}

export { MyActivities }
export default MyActivities
