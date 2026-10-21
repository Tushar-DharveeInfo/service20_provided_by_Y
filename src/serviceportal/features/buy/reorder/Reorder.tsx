import React, { useState, useMemo, useEffect } from 'react';
import { Splitter, SplitterPanel } from 'primereact/splitter';
import { Cart24x24 } from '@n20a/libicon';
import { EditTextXControl } from '@n20a/libform';
import { useOrders } from '@n20a/libfsdb';
import { useMainAppContext } from '../../../shared/context/hooks/MainAppHooks';
import { Label } from '../../../shared/basic/label/Label';
import { FnGetCssVariable } from '../../../shared/allcommon/FnGetCssVariable';
import { handleContainerKeyDown } from '../../../shared/allcommon/basic/FnHandleContainerKeyDown';
import { CardLayout, type ICardLayoutField } from '../../profile/mysubscriptions/cardlayout/CardLayout';
import type { IOrderDoc } from '../../services/myrequests/tickets/ICollections';
import './reorder.css';

interface IReorderProps {
    uniqueName?: string;
    headerText?: string;
    featureId?: string;
    bid?: string;
    cid?: string;
    handleShowUserMessage?: (messageText: string) => void;
}

const buildOrderCardFields = (order: IOrderDoc): ICardLayoutField[] => {
    const fields: ICardLayoutField[] = [
        {
            Name: "Order ID",
            Value: order.orderid || order.title || "—",
            Header: 1,
        },
    ];

    if (order.title && order.title !== order.orderid) {
        fields.push({
            Name: "Title",
            Value: order.title,
        });
    }

    if (order.invoiceid) {
        fields.push({
            Name: "Invoice ID",
            Value: order.invoiceid,
            Row: "space-between",
        });
    }

    if (order.amount !== undefined && order.amount !== null) {
        const formattedAmount = typeof order.amount === "number"
            ? `$${order.amount.toLocaleString()}`
            : String(order.amount);
        fields.push({
            Name: "Amount",
            Value: formattedAmount,
            Group: "amount-status",
        });
    }

    if (order.status) {
        fields.push({
            Name: "Status",
            Value: order.status,
            Group: "amount-status",
        });
    }

    if (order.datecreated) {
        const formattedDate = order.datecreated.length >= 10
            ? order.datecreated.slice(0, 10)
            : order.datecreated;
        fields.push({
            Name: "Date Created",
            Value: formattedDate,
        });
    }

    if (order.expirydate) {
        const formattedExpiry = order.expirydate.length >= 10
            ? order.expirydate.slice(0, 10)
            : order.expirydate;
        fields.push({
            Name: "Expiry Date",
            Value: formattedExpiry,
        });
    }

    return fields;
};

const Reorder = (props: IReorderProps = {}) => {
    const uniqueName = props.uniqueName ?? 'feature-buy-reorder';
    const rawHeaderText = props.headerText ?? 'Reorder';
    const headerTitle = rawHeaderText.startsWith('[')
        ? rawHeaderText
        : `[Buy] ${rawHeaderText}`;

    const mainAppContext = useMainAppContext();
    const bid = (props.bid || String(mainAppContext.authSession?.bid ?? '')).trim();
    const cid = (props.cid || String(mainAppContext.authSession?.cid ?? '')).trim();

    const [selectedOrderId, setSelectedOrderId] = useState<string>('');
    const [filterKeyword, setFilterKeyword] = useState<string>('');

    const { loading, error, getOrders, orders } = useOrders(bid);

    useEffect(() => {
        if (bid) {
            const filters = cid ? [{ field: 'cid', op: '==' as const, value: cid }] : undefined;
            void getOrders(filters);
        }
    }, [bid, cid, getOrders]);

    const userOrders = useMemo<IOrderDoc[]>(() => {
        const list = Array.isArray(orders) ? (orders as unknown as IOrderDoc[]) : [];
        if (!cid) return list;
        return list.filter((o) => {
            const oCid = String(o.cid ?? '').trim().toLowerCase();
            return !oCid || oCid === cid.toLowerCase();
        });
    }, [orders, cid]);

    useEffect(() => {
        if (userOrders.length > 0) {
            setSelectedOrderId((prev) => {
                const exists = userOrders.some((o) => o.orderid === prev);
                return exists ? prev : (userOrders[0].orderid ?? '');
            });
        }
    }, [userOrders]);

    const filteredOrders = useMemo(() => {
        const query = filterKeyword.trim().toLowerCase();
        if (!query) {
            return userOrders;
        }

        return userOrders.filter((item) => {
            const haystack = [
                item.orderid,
                item.title,
                item.invoiceid,
                item.status,
                String(item.amount ?? ""),
                item.datecreated,
            ]
                .filter(Boolean)
                .join(" ")
                .toLowerCase();

            return haystack.includes(query);
        });
    }, [userOrders, filterKeyword]);

    return (
        <div
            id="FeatureContainer"
            className="nz-reorder-container nz-wh-100"
            key={uniqueName}
            tabIndex={1}
            onKeyDown={handleContainerKeyDown}
        >
            <div className='nz-reorder-sub-header nz-sub-header'>
                <Label
                    uniqueName={`${uniqueName}-header`}
                    label={headerTitle}
                    fontWeight='600' />
            </div>

            <div className="nz-reorder-splitter-wrapper">
                <Splitter className="nz-w-100 nz-h-100" tabIndex={-1}>
                    {/* Pane 1: Orders list */}
                    <SplitterPanel tabIndex={-1} size={50} minSize={20} className="nz-reorder-pane1">
                        <div className="nz-reorder-pane1-header">
                            <Label
                                uniqueName={`${uniqueName}-orders-header`}
                                label={`Orders${userOrders.length > 0 ? ` (${filteredOrders.length})` : ""}`}
                                fontWeight="600"
                            />
                        </div>

                        {userOrders.length > 0 && (
                            <div className="nz-reorder-search">
                                <EditTextXControl
                                    name={`${uniqueName}-filter`}
                                    label=""
                                    placeholder="Filter orders..."
                                    value={filterKeyword}
                                    onChange={(val) => setFilterKeyword(String(val ?? ""))}
                                />
                            </div>
                        )}

                        <div className="nz-reorder-list-content">
                            {loading ? (
                                <div className="nz-reorder-empty">
                                    Loading orders...
                                </div>
                            ) : error ? (
                                <div className="nz-reorder-empty">
                                    {error}
                                </div>
                            ) : userOrders.length === 0 ? (
                                <div className="nz-reorder-empty">
                                    No orders found.
                                </div>
                            ) : filteredOrders.length === 0 ? (
                                <div className="nz-reorder-empty">
                                    No orders matching filter.
                                </div>
                            ) : (
                                filteredOrders.map((order, index) => (
                                    <CardLayout
                                        key={order.orderid || `${uniqueName}-card-${index}`}
                                        uniqueName={`${uniqueName}-order-card-${order.orderid}`}
                                        className="nz-reorder-card"
                                        data={order}
                                        fields={buildOrderCardFields(order)}
                                        isSelected={selectedOrderId === order.orderid}
                                        hideRightMouseMenu={true}
                                        onClick={() => setSelectedOrderId(order.orderid ?? '')}
                                        ContentImage={{
                                            uniqueName: `${uniqueName}-order-icon-${order.orderid}`,
                                            source: (
                                                <Cart24x24
                                                    size={FnGetCssVariable("--image-size-2")}
                                                    fill="none"
                                                    strokeWidth={1}
                                                />
                                            ),
                                            w: "var(--image-size-2)",
                                            h: "var(--image-size-2)",
                                            type: "svg",
                                            tooltip: order.title || order.orderid || "Order",
                                        }}
                                    />
                                ))
                            )}
                        </div>
                    </SplitterPanel>

                    {/* Pane 2: Cart Pane placeholder */}
                    <SplitterPanel tabIndex={-1} size={50} minSize={20} className="nz-reorder-pane2">
                        <div className="nz-reorder-pane2-header">
                            <Label
                                uniqueName={`${uniqueName}-cart-header`}
                                label="Cart"
                                fontWeight="600"
                            />
                        </div>
                        <div className="nz-reorder-pane2-content">
                            <div className="nz-reorder-pane2-msg">
                                Y will implement components
                            </div>
                        </div>
                    </SplitterPanel>
                </Splitter>
            </div>
        </div>
    );
};

export { Reorder };
export type { IReorderProps };
export default Reorder;
