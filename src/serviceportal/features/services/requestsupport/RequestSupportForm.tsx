import { useCallback, useMemo, useState } from 'react';
import { SettingsLibForm } from '../../../shared/settingsform/settingslibform/SettingsLibForm';
import { DisplayControlEnums } from '../../../shared/alldefaultprops/basic/DefaultPropsFormContainer';
import { IControl } from '../../../shared/allinterface/settingsform/ISettingsLibForm';
import { Label } from '../../../shared/basic/label/Label';
import { ActionImage } from '../../../shared/basic/actionimage/ActionImage';
import { YesNoFormContainer } from '../../../shared/basic/yesnoformcontainer/YesNoFormContainer';
import { Delete24x24 } from '@n20a/libicon';
import { FnGetCssVariable } from '../../../shared/allcommon/FnGetCssVariable';
import { FnFormatTicketDate } from '../../../shared/allcommon/tree/FnFormatTicketDate';
import { useBusinessTickets, useFileDelete } from '@n20a/libfsdb';
import { useMainAppContext } from '../../../shared/context/hooks/MainAppHooks';
import { useStatusBarContext } from '../../../shared/context/hooks/StatusBarHooks';
import { useServiceDataContext } from '../../../shared/context/hooks/ServiceDataHooks';
import { FnHideShowSaveIconForForm } from '../../../shared/allcommon/basic/FnHideShowSaveIconForForm';
import type { INoteItems } from '../../../shared/allinterface/sidebar/IFqaNotes';
import type { ITicketDoc } from '@n20a/libfsdb';
import type { IImage } from '../../../shared/allinterface/basic/IImage';
import './RequestSupport.css';

interface IRequestSupportFormData {
    UserName: string;
    LastUpdated: string;
    Status?: string;
    NotesType: string;
    EntityName: string;
    NodeType: string;
    NotesMAX: string;
    FileUID?: string;
}

interface IRequestSupportFormProps {
    uniqueName?: string;
    selectedNote?: INoteItems | null;
    selectedTicket?: ITicketDoc | null;
    onSave?: (savedData: IRequestSupportFormData) => void;
    onTicketUpdated?: (updatedTicket: ITicketDoc) => void;
    onTicketDeleted?: (ticketId: string) => void;
}

const TICKET_TYPE_OPTIONS: Array<{ label: string; value: string }> = [
    { label: 'Request Device Models', value: 'Request Device Models' },
    { label: 'Request Support', value: 'Request Support' },
];

const REQUEST_SUPPORT_HIDDEN_FIELDS = new Set<string>([
    'EQID',
    'Manufacturer',
    'MfgProdLine',
    'MfgEqtype',
    'MfgProdNo',
]);

const isRequestSupportTicketType = (ticketType?: string | null): boolean =>
    String(ticketType ?? '').trim().toLowerCase() === 'request support';

const isClosedOrCompletedStatus = (status?: string | null): boolean => {
    if (!status) return false;
    const clean = status.trim().toLowerCase().replace(/[-_\s]+/g, '');
    return clean === 'close' || clean === 'closed' || clean === 'completed';
};

function extractControlString(val: unknown): string {
    if (val && typeof val === 'object' && 'value' in val) {
        return String((val as { value?: unknown }).value ?? '').trim();
    }
    return String(val ?? '').trim();
}

type ITicketDetailField = {
    ticketKey?: keyof ITicketDoc;
    formName: string;
    label: string;
    displayControl: DisplayControlEnums;
    sortOrder: number;
    formatAsDate?: boolean;
    editable?: boolean;
    options?: Array<{ label: string; value: string }>;
    getValue?: (
        ticket: ITicketDoc,
        lookups: { businessName: string; contactName: string; email: string }
    ) => unknown;
};

const TICKET_FIELD_DEFS: ITicketDetailField[] = [
    { ticketKey: 'ticketid', formName: 'Ticket', label: 'Ticket', displayControl: DisplayControlEnums.TextControl, sortOrder: 1, getValue: (t) => t.ticketid },
    { ticketKey: 'status', formName: 'Status', label: 'Status', displayControl: DisplayControlEnums.TextControl, sortOrder: 2, getValue: (t) => t.status },
    { ticketKey: 'tickettype', formName: 'TicketType', label: 'Ticket Type', displayControl: DisplayControlEnums.ComboBoxControl, sortOrder: 3, editable: true, options: TICKET_TYPE_OPTIONS, getValue: (t) => t.tickettype },
    { ticketKey: 'bid', formName: 'Business', label: 'Business', displayControl: DisplayControlEnums.TextControl, sortOrder: 4, getValue: (t, lookups) => lookups.businessName || t.bid },
    { ticketKey: 'cid', formName: 'Contact', label: 'Contact', displayControl: DisplayControlEnums.TextControl, sortOrder: 5, getValue: (t, lookups) => lookups.contactName || t.cid },
    { formName: 'Email', label: 'Email', displayControl: DisplayControlEnums.TextControl, sortOrder: 6, getValue: (_t, lookups) => lookups.email },
    { ticketKey: 'subscription', formName: 'Subscription', label: 'Subscription', displayControl: DisplayControlEnums.TextControl, sortOrder: 7, getValue: (t) => t.subscription },
    {
        ticketKey: 'eqid',
        formName: 'EQID',
        label: 'EQID',
        displayControl: DisplayControlEnums.TextControl,
        sortOrder: 8,
        getValue: (t) => t.eqid ?? (t as ITicketDoc & { EQID?: string }).EQID ?? '',
    },
    {
        ticketKey: 'mfg',
        formName: 'Manufacturer',
        label: 'Manufacturer',
        displayControl: DisplayControlEnums.TextControl,
        sortOrder: 9,
        getValue: (t) => t.mfg ?? '',
    },
    {
        formName: 'MfgProdLine',
        label: 'MfgProdLine',
        displayControl: DisplayControlEnums.TextControl,
        sortOrder: 10,
        getValue: (t) => {
            const extra = t as ITicketDoc & { MfgProdLine?: string; mfgprodline?: string };
            return extra.MfgProdLine ?? extra.mfgprodline ?? '';
        },
    },
    {
        ticketKey: 'eqtype',
        formName: 'MfgEqtype',
        label: 'MfgEqtype',
        displayControl: DisplayControlEnums.TextControl,
        sortOrder: 11,
        getValue: (t) => {
            const extra = t as ITicketDoc & { MfgEqtype?: string; mfgeqtype?: string };
            return extra.MfgEqtype ?? extra.mfgeqtype ?? t.eqtype ?? '';
        },
    },
    {
        ticketKey: 'prodno',
        formName: 'MfgProdNo',
        label: 'Product No',
        displayControl: DisplayControlEnums.TextControl,
        sortOrder: 12,
        getValue: (t) => {
            const extra = t as ITicketDoc & { MfgProdNo?: string; mfgprodno?: string; ProdNo?: string; prodNo?: string };
            return extra.MfgProdNo ?? extra.mfgprodno ?? extra.ProdNo ?? extra.prodNo ?? t.prodno ?? '';
        },
    },
    { ticketKey: 'moreinfo', formName: 'MoreInfo', label: 'More Info', displayControl: DisplayControlEnums.TextareaControl, sortOrder: 13, editable: true, getValue: (t) => t.moreinfo },
    { ticketKey: 'daterequested', formName: 'RequestedOn', label: 'Date Requested', displayControl: DisplayControlEnums.TextControl, sortOrder: 14, formatAsDate: true, getValue: (t) => t.daterequested },
    { ticketKey: 'datereleased', formName: 'ReleasedOn', label: 'Date Released', displayControl: DisplayControlEnums.TextControl, sortOrder: 15, formatAsDate: true, getValue: (t) => t.datereleased },
    { ticketKey: 'lastupdated', formName: 'LastUpdated', label: 'Last Updated', displayControl: DisplayControlEnums.TextControl, sortOrder: 16, formatAsDate: true, getValue: (t) => t.lastupdated },
];

function toProfileValue(field: ITicketDetailField, value: unknown): string {
    if (field.formatAsDate) {
        return FnFormatTicketDate(value as Date | string);
    }
    return value == null ? '' : String(value);
}

const buildSupportControls = (status?: string | null, hideEqidFields = true): IControl[] => {
    const isReadOnly = isClosedOrCompletedStatus(status);
    return TICKET_FIELD_DEFS
        .filter((field) => !(hideEqidFields && REQUEST_SUPPORT_HIDDEN_FIELDS.has(field.formName)))
        .map((field) => {
            const isEditable = !isReadOnly && Boolean(field.editable);
            const displayControl = isEditable
                ? field.displayControl
                : field.displayControl === DisplayControlEnums.TextareaControl
                    ? DisplayControlEnums.TextareaControl
                    : DisplayControlEnums.TextControl;
            return {
                CanChange: isEditable ? 1 : 0,
                IsRequired: 0,
                GroupName: 'TicketDetails',
                GroupNameDesc: 'Ticket Details',
                SubGroupEntID: '',
                SubGroupName: 'FormControl',
                SubGroupNameDesc: '',
                _AP: field.formName,
                PropertyLabel: field.label,
                NameDesc: field.label,
                DefaultAPValue: '',
                Value: '',
                ValueDesc: '',
                SortOrder: field.sortOrder,
                MaxInstances: 0,
                InputMask: '',
                RegEx: '',
                DisplayGroupControl: 'Ticket Details',
                DisplayControl: displayControl,
                ChangeEvent: '',
                Secured: false,
                IsNZ: false,
                EntID: field.formName,
                RecID: field.formName,
                LastUpdated: '',
                EntityName: 'Ticket',
                Name: field.formName,
                disabled: !isEditable,
                IsReadOnly: !isEditable,
                Options: field.options,
            };
        });
};

const RequestSupportForm = ({
    uniqueName = 'request-support-form',
    selectedTicket,
    onSave,
    onTicketUpdated,
    onTicketDeleted,
}: IRequestSupportFormProps) => {
    const mainAppContext = useMainAppContext();
    const { setIsLoading, setLoadingLabel } = useStatusBarContext();
    const serviceDataContext = useServiceDataContext();
    const authSession = mainAppContext.authSession;
    const bid = String(authSession?.bid ?? '').trim();
    const cid = String(authSession?.cid ?? '').trim();
    const bucketName = authSession?.bucketName ?? 'n20-bucket-01';
    const baseFolder = authSession?.baseFolder ?? 'sm';

    const { updateTicket, deleteTicket } = useBusinessTickets(bid);
    const { deleteFiles } = useFileDelete();

    const [isDeleteOpen, setIsDeleteOpen] = useState<boolean>(false);

    const getStoragePath = useCallback((filename: string): string => {
        if (!filename) return '';
        if (filename.includes('/')) return filename;
        return `${bucketName}/${baseFolder}/smfiles/tickets/${filename}`;
    }, [bucketName, baseFolder]);

    const isReadOnly = isClosedOrCompletedStatus(selectedTicket?.status);
    const hideEqidFields = isRequestSupportTicketType(selectedTicket?.tickettype ?? 'Request Support');
    const controls = useMemo(
        () => buildSupportControls(selectedTicket?.status, hideEqidFields),
        [selectedTicket?.status, hideEqidFields]
    );

    const lookups = useMemo(() => {
        if (!selectedTicket) {
            return { businessName: '', contactName: '', email: '' };
        }
        const tBid = String(selectedTicket.bid ?? '').trim().toLowerCase();
        const tCid = String(selectedTicket.cid ?? '').trim().toLowerCase();
        const contact = (serviceDataContext?.contacts ?? []).find((row) => {
            const rBid = String(row.bid ?? '').trim().toLowerCase();
            const rCid = String(row.cid ?? '').trim().toLowerCase();
            return rCid === tCid && (!rBid || !tBid || rBid === tBid);
        });
        const sessionBname = String((authSession as Record<string, unknown> | undefined)?.bname ?? '').trim();
        return {
            businessName: sessionBname || selectedTicket.bid || '',
            contactName: contact?.cname ?? selectedTicket.cid ?? '',
            email: contact?.email ?? '',
        };
    }, [selectedTicket, serviceDataContext?.contacts, authSession]);

    const profileString = useMemo(() => {
        if (!selectedTicket) return '';
        const profile: Record<string, string> = {};
        TICKET_FIELD_DEFS.forEach((field) => {
            const rawVal = field.getValue
                ? field.getValue(selectedTicket, lookups)
                : (field.ticketKey ? selectedTicket[field.ticketKey] : '');
            profile[field.formName] = toProfileValue(field, rawVal);
        });
        return JSON.stringify([profile]);
    }, [selectedTicket, lookups]);

    const handleSaveForm = useCallback(async (profileDataJson: string) => {
        let parsed: Record<string, unknown> = {};
        try {
            const raw = JSON.parse(profileDataJson);
            parsed = Array.isArray(raw) && raw.length > 0 ? raw[0] : raw;
        } catch {
            parsed = { raw: profileDataJson };
        }

        const source =
            parsed.TableSections && typeof parsed.TableSections === 'object'
                ? ((Object.values(parsed.TableSections)[0] as Record<string, unknown>) ?? parsed)
                : parsed;

        const newNotes = String(
            source.MoreInfo ??
            source.moreinfo ??
            source['Ticket Details_MoreInfo'] ??
            source.NotesMAX ??
            source['Request Details_NotesMAX'] ??
            source.message ??
            ''
        ).trim();

        const newTicketType =
            source.TicketType !== undefined
                ? extractControlString(source.TicketType)
                : source.tickettype !== undefined
                    ? extractControlString(source.tickettype)
                    : undefined;

        if (selectedTicket?.ticketid) {
            const ticketIdToUpdate = selectedTicket.ticketid;
            const now = new Date().toISOString();
            const updatePayload: Record<string, unknown> = {
                moreinfo: newNotes,
                lastupdated: now,
                monitorupdated: now,
            };
            if (newTicketType) {
                updatePayload.tickettype = newTicketType;
            }

            setIsLoading(true);
            try {
                const result = await updateTicket(ticketIdToUpdate, updatePayload);
                if (result && result.success !== false) {
                    FnHideShowSaveIconForForm('hide');
                    try {
                        await mainAppContext.createActivityLog(
                            `${cid} of ${bid} updated ticket ${ticketIdToUpdate} successfully.`
                        );
                    } catch (logErr) {
                        console.error('RequestSupportForm: createActivityLog failed on update', logErr);
                    }
                    const updatedTicket: ITicketDoc = {
                        ...selectedTicket,
                        moreinfo: newNotes,
                        tickettype: newTicketType || selectedTicket.tickettype,
                        lastupdated: now,
                        monitorupdated: now,
                    };
                    if (onTicketUpdated) {
                        onTicketUpdated(updatedTicket);
                    }
                } else {
                    console.error('RequestSupportForm: updateTicket failed', result?.error);
                }
            } catch (err) {
                console.error('RequestSupportForm: updateTicket error', err);
            } finally {
                setIsLoading(false);
            }
        }

        if (onSave) {
            onSave(parsed as unknown as IRequestSupportFormData);
        }
    }, [selectedTicket, updateTicket, bid, cid, mainAppContext, onTicketUpdated, onSave, setIsLoading]);

    const handleDeleteIconClick = useCallback((e?: React.MouseEvent<HTMLDivElement> | React.KeyboardEvent<HTMLDivElement>) => {
        e?.stopPropagation?.();
        setIsDeleteOpen(true);
    }, []);

    const handleConfirmDeleteYes = useCallback(async () => {
        setIsDeleteOpen(false);

        const ticketIdToDelete = selectedTicket?.ticketid;
        if (!ticketIdToDelete) return;

        const rawFileName = String(
            selectedTicket?.prodno ||
            (selectedTicket as unknown as Record<string, unknown>)?.filename ||
            ''
        ).trim();

        setIsLoading(true);
        setLoadingLabel?.('Deleting ticket...');

        try {
            const result = await deleteTicket(ticketIdToDelete);
            if (result && result.success !== false) {
                if (rawFileName && !rawFileName.startsWith('sample-file-')) {
                    try {
                        setLoadingLabel?.('Deleting attachment...');
                        const storagePath = getStoragePath(rawFileName);
                        await deleteFiles([storagePath]);
                    } catch (storageErr) {
                        console.warn('RequestSupportForm: Cloud storage file deletion failed', storageErr);
                    }
                }

                try {
                    await mainAppContext.createActivityLog(
                        `${cid} of ${bid} deleted ticket ${ticketIdToDelete} successfully.`
                    );
                } catch (logErr) {
                    console.error('RequestSupportForm: createActivityLog failed on delete', logErr);
                }

                if (onTicketDeleted) {
                    onTicketDeleted(ticketIdToDelete);
                }
            } else {
                console.error('RequestSupportForm: deleteTicket failed', result?.error);
            }
        } catch (err) {
            console.error('RequestSupportForm: delete operation failed', err);
        } finally {
            setIsLoading(false);
            setLoadingLabel?.(undefined);
        }
    }, [selectedTicket, deleteTicket, getStoragePath, deleteFiles, mainAppContext, cid, bid, onTicketDeleted, setIsLoading, setLoadingLabel]);

    const deleteImageData: IImage = useMemo(() => ({
        uniqueName: `${uniqueName}-header-delete-image`,
        source: (
            <Delete24x24
                size={FnGetCssVariable('--image-size-2')}
                fill="none"
                strokeWidth={1}
            />
        ),
        w: 'var(--image-size-2)',
        tooltip: 'Delete Ticket',
        type: 'svg',
    }), [uniqueName]);

    const headerDeleteAction = useMemo(() => {
        return (
            <ActionImage
                uniqueName={`${uniqueName}-header-delete-ai`}
                image={deleteImageData}
                w={'var(--node_height)'}
                h={'var(--node_height)'}
                actionCode={'delete'}
                tooltip="Delete Ticket"
                handleMouse={handleDeleteIconClick}
            />
        );
    }, [uniqueName, deleteImageData, handleDeleteIconClick]);

    if (!selectedTicket) {
        return (
            <div className="nz-request-support-empty-pane nz-wh-100 nz-d-flex-hv-left" style={{ padding: 'var(--spacing-2)' }}>
                <Label
                    uniqueName={`${uniqueName}-empty-label`}
                    label="Select a ticket to view details."
                />
            </div>
        );
    }

    const formId = selectedTicket.ticketid || selectedTicket.prodno || 'ticket';
    const ticketId = selectedTicket.ticketid || 'Ticket';
    const prodNo = selectedTicket.prodno && selectedTicket.prodno.trim() ? selectedTicket.prodno.trim() : '';
    const headerTitle = prodNo ? `${ticketId} — ${prodNo}` : ticketId;

    const deleteConfirmMessage = selectedTicket.ticketid
        ? `Are you sure you want to delete ticket ${selectedTicket.ticketid}?`
        : 'Are you sure you want to delete this ticket?';

    return (
        <div className="nz-request-support-form-container nz-wh-100" key={uniqueName}>
            <SettingsLibForm
                key={`${uniqueName}-${selectedTicket.ticketid || 'ticket'}-${selectedTicket.lastupdated || selectedTicket.prodno || 'initial'}-${isReadOnly ? 'ro' : 'rw'}`}
                id={formId}
                uniqueName={`${uniqueName}-fc`}
                controls={controls}
                profileString={profileString}
                allowShowHeader={true}
                allowShowSectionHeader={true}
                headerText={headerTitle}
                headerActions={headerDeleteAction}
                isDisableForm={isReadOnly}
                isAutoSave={false}
                handleSaveForm={handleSaveForm}
            />
            <YesNoFormContainer
                isOpen={isDeleteOpen}
                uniqueName={`${uniqueName}-confirm-delete`}
                message={deleteConfirmMessage}
                showOkButton={false}
                handleYesButtonClick={handleConfirmDeleteYes}
                handleNoButtonClick={() => setIsDeleteOpen(false)}
                handleOkButtonClick={() => setIsDeleteOpen(false)}
            />
        </div>
    );
};

export { RequestSupportForm, buildSupportControls };
export type { IRequestSupportFormData, IRequestSupportFormProps };
export default RequestSupportForm;
