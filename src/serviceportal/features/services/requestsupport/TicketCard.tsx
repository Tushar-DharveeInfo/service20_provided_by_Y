import React from 'react';
import { CardLayout, ICardLayoutField } from '../../profile/mysubscriptions/cardlayout/CardLayout';
import { FnFormatTicketDate } from '../../../shared/allcommon/tree/FnFormatTicketDate';
import { FnGetCssVariable } from '../../../shared/allcommon/FnGetCssVariable';
import {
    Attach24x24,
    Close24x24,
    LibraryColor128x128,
    NetZoom24x24,
    RequestSupport24x24,
    Visio,
} from '@n20a/libicon';
import type { IContactDoc, ITicketDoc } from '@n20a/libfsdb';
import './TicketCard.css';

interface ITicketCardProps {
    uniqueName: string;
    ticket: ITicketDoc;
    contact?: IContactDoc;
    businessName?: string;
    purchasedSkus?: string[];
    attachmentName?: string;
    isSelected: boolean;
    onSelect: (ticket: ITicketDoc) => void;
    onDelete?: (ticket: ITicketDoc) => void;
    onDownloadAttachment?: (ticket: ITicketDoc, event: React.MouseEvent<HTMLButtonElement>) => void;
}

function isRequestSupportTicket(ticketType?: string): boolean {
    const lower = (ticketType ?? '').trim().toLowerCase();
    return (
        lower === 'request support' ||
        lower.includes('support') ||
        lower.includes('service')
    );
}

function getSkuIcon(sku: string): React.ReactNode | null {
    const key = (sku || '').trim().toLowerCase();
    if (key === 'netzoom' || key === 'nz' || key.includes('netzoom')) {
        return <NetZoom24x24 size="16px" />;
    }
    if (key === 'visiostencils' || key === 'visio' || key === 'vss' || key.includes('visio')) {
        return <Visio size="16px" />;
    }
    return null;
}

const TicketCard: React.FC<ITicketCardProps> = ({
    uniqueName,
    ticket,
    contact,
    businessName,
    purchasedSkus = [],
    attachmentName,
    isSelected,
    onSelect,
    onDelete,
    onDownloadAttachment,
}) => {
    const rawStatus = (ticket.status ?? '').trim();
    const cleanStatus = rawStatus.toLowerCase().replace(/[-_\s]+/g, '');
    let displayedStatus = rawStatus;
    if (!cleanStatus || cleanStatus === 'new') {
        displayedStatus = 'New';
    } else if (cleanStatus === 'needmoreinfo') {
        displayedStatus = 'NeedMoreInfo';
    } else if (cleanStatus === 'approved') {
        displayedStatus = 'Approved';
    } else if (cleanStatus === 'close' || cleanStatus === 'closed') {
        displayedStatus = 'Closed';
    } else if (cleanStatus === 'completed') {
        displayedStatus = 'Completed';
    }

    const isNewOrEmpty = !cleanStatus || cleanStatus === 'new';
    const isApproved = cleanStatus === 'approved';
    const isCompleted = cleanStatus === 'completed';
    const isApprovedOrCompleted = isApproved || isCompleted;
    const hasAttachment = Boolean(attachmentName && attachmentName.trim() !== '');

    const fields: ICardLayoutField[] = [
        {
            Name: 'Ticket',
            Value: ticket.ticketid || '—',
            Header: 1,
        },
    ];

    fields.push({
        Name: '',
        Value: '',
        ValueContent: (
            <div className="nz-ticket-card-apps-row">
                <div className="nz-ticket-card-skus">
                    {purchasedSkus.map((sku) => {
                        const icon = getSkuIcon(sku);
                        return (
                            <button
                                key={sku}
                                type="button"
                                disabled={true}
                                className={`nz-ticket-sku-chip nz-ticket-sku-chip-disabled ${icon ? 'nz-ticket-sku-chip-icon' : ''}`}
                                title={sku}
                                aria-label={sku}
                            >
                                {icon ? (
                                    <span className="nz-ticket-sku-icon-wrapper" aria-label={sku}>
                                        {icon}
                                    </span>
                                ) : (
                                    sku
                                )}
                            </button>
                        );
                    })}
                </div>
                <div className="nz-ticket-card-actions">
                    {hasAttachment && onDownloadAttachment && (
                        <button
                            type="button"
                            className="nz-ticket-action-btn nz-ticket-action-btn-attach nz-ticket-action-btn-icon"
                            title={`Download ${attachmentName}`}
                            aria-label={`Download ${attachmentName}`}
                            onClick={(e) => {
                                e.stopPropagation();
                                onDownloadAttachment(ticket, e);
                            }}
                        >
                            <Attach24x24
                                size="12px"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth={1.8}
                            />
                        </button>
                    )}
                    <button
                        type="button"
                        disabled={true}
                        className={`nz-ticket-action-btn ${isApprovedOrCompleted ? 'nz-ticket-action-btn-completed' : 'nz-ticket-action-btn-status'}`}
                        title={displayedStatus}
                        onClick={(e) => e.stopPropagation()}
                    >
                        {displayedStatus}
                    </button>
                    {isNewOrEmpty && onDelete && (
                        <button
                            type="button"
                            className="nz-ticket-action-btn nz-ticket-action-btn-discard nz-ticket-action-btn-icon"
                            title="Delete Ticket"
                            aria-label="Delete Ticket"
                            onClick={(e) => {
                                e.stopPropagation();
                                onDelete(ticket);
                            }}
                        >
                            <Close24x24
                                size="12px"
                                strokeWidth="2.5"
                                stroke="currentColor"
                                strokeLinecap="round"
                                fill="none"
                            />
                        </button>
                    )}
                </div>
            </div>
        ),
    });

    const rawTicket = ticket as unknown as Record<string, unknown>;
    const dateReceived =
        ticket.daterequested ||
        (rawTicket.datecreated as string) ||
        (rawTicket.createdAt as string) ||
        '';
    const dateUpdated =
        ticket.lastupdated ||
        (rawTicket.dateupdated as string) ||
        (rawTicket.updatedAt as string) ||
        (rawTicket.monitorupdated as string) ||
        dateReceived;

    const formattedReceived = FnFormatTicketDate(dateReceived);
    const formattedUpdated = FnFormatTicketDate(dateUpdated);

    if (formattedReceived) {
        fields.push({
            Name: 'Received',
            Value: formattedReceived,
            Group: 'ticket-dates-row',
            Row: 'inline',
        });
    }

    if (formattedUpdated) {
        fields.push({
            Name: 'Updated',
            Value: formattedUpdated,
            Group: 'ticket-dates-row',
            Row: 'inline',
        });
    }

    fields.push({
        Name: 'bname',
        Value: businessName || ticket.bid || '—',
        Group: 'bid-cid-row',
        Row: 'inline',
    });

    const cname = String(contact?.cname || '').trim();
    const cidDisplay = ticket.cid
        ? (cname ? `${ticket.cid} (${cname})` : ticket.cid)
        : '—';

    fields.push({
        Name: 'cid',
        Value: cidDisplay,
        Group: 'bid-cid-row',
        Row: 'inline',
    });

    if (contact?.email) {
        fields.push({
            Name: 'Email',
            Value: contact.email,
            Row: 'space-between',
        });
    }

    if (contact?.phone) {
        fields.push({
            Name: 'Phone',
            Value: contact.phone,
        });
    }

    if (ticket.tickettype && String(ticket.tickettype).trim()) {
        fields.push({
            Name: 'Ticket Type',
            Value: String(ticket.tickettype).trim(),
        });
    }

    if (ticket.moreinfo && String(ticket.moreinfo).trim()) {
        fields.push({
            Name: 'More Info',
            Value: String(ticket.moreinfo).trim(),
        });
    }

    return (
        <CardLayout
            uniqueName={uniqueName}
            className={`nz-contact-card nz-ticket-card${isApprovedOrCompleted ? ' nz-ticket-card-completed' : ''}`}
            data={ticket}
            fields={fields}
            isSelected={isSelected}
            hideRightMouseMenu={true}
            onClick={() => onSelect(ticket)}
            ContentImage={{
                uniqueName: `${uniqueName}-avatar`,
                source: isRequestSupportTicket(ticket.tickettype) ? (
                    <RequestSupport24x24
                        size={FnGetCssVariable('--image-size-2')}
                        fill="none"
                        strokeWidth={1}
                    />
                ) : (
                    <LibraryColor128x128
                        size={FnGetCssVariable('--image-size-2')}
                    />
                ),
                w: 'var(--image-size-2)',
                h: 'var(--image-size-2)',
                type: 'svg',
                tooltip: ticket.tickettype || 'Ticket',
            }}
        />
    );
};

export { TicketCard };
export type { ITicketCardProps };
