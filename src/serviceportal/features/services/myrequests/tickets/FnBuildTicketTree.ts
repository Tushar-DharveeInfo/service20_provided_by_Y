import { FnFormatTicketDateOnly } from "../../../../shared/allcommon/tree/FnFormatTicketDate";
import { IFeatureTree } from "../../../../shared/allinterface/tree/ITreeForHierarchicalDataContainer";
import { ITicketFilterValues } from "./TicketFilterForm";
import type { ITicketDoc } from "@n20a/libfsdb";
import { TreeNodeIcon } from "../../../../shared/tree/treenodeicon/TreeNodeIcon";
import { TreeNodeTitle } from "../../../../shared/tree/treenodetitle/TreeNodeTitle";
import { ITreeNode } from "../../../../shared/allinterface/tree/ITreeControl";

type NodeContext = {
    featureTreeProps?: IFeatureTree;
    featureId?: string;
};

type DateGroup = {
    dateValue: Date | string | null | undefined;
    manufacturers: Map<string, ITicketDoc[]>;
};


// =========================================================
// MAIN
// =========================================================

function FnBuildTicketTree(
    tickets: ITicketDoc[],
    filter: ITicketFilterValues,
    featureTreeProps?: IFeatureTree,
    featureId?: string
): ITreeNode[] {

    const context: NodeContext = {
        featureTreeProps,
        featureId
    };

    /*
     * Don't clone when showAll is true.
     */
    const filteredTickets = filter.showAll
        ? tickets
        : tickets.filter(
            ticket => ticket.status === "Pending"
        );

    if (filteredTickets.length === 0) {

        const rootKey = filter.byMfg
            ? "root##tickets"
            : "root##by-requested-date";

        const rootLabel = filter.byMfg
            ? "Tickets"
            : "By Requested Date";

        const rootNode = createNode({
            key: rootKey,
            name: rootLabel,
            nodeType: "Root",
            parentEntID: null,
            isLeaf: false,
            description: rootLabel
        });

        const supportNode = createNode({
            key: `${rootKey}##support-tickets`,
            name: "Support tickets",
            nodeType: "Category",
            parentEntID: rootKey,
            isLeaf: true,
            description: "Support tickets"
        });

        const mfgGroupNode = createNode({
            key: `${rootKey}##mfg-group`,
            name: "Mfg",
            nodeType: "MfgGroup",
            parentEntID: rootKey,
            isLeaf: true,
            description: "Mfg"
        });

        rootNode.children = [
            finalizeNode(supportNode, context),
            finalizeNode(mfgGroupNode, context)
        ];

        return [
            finalizeNode(
                rootNode,
                context
            )
        ];
    }

    const rootKey = filter.byMfg
        ? "root##tickets"
        : "root##by-requested-date";

    const rootLabel = filter.byMfg
        ? "Tickets"
        : "By Requested Date";

    let children: ITreeNode[];

    if (filter.byMfg) {

        children = buildMfgTreeOptimized(
            filteredTickets,
            rootKey,
            context
        );

    } else {

        children = buildDateTreeOptimized(
            filteredTickets,
            rootKey,
            context
        );
    }

    const rootNode = createNode({
        key: rootKey,
        name: rootLabel,
        nodeType: "Root",
        parentEntID: null,
        isLeaf: children.length === 0,
        description: rootLabel
    });

    rootNode.children = children;

    return [
        finalizeNode(
            rootNode,
            context
        )
    ];
}


// =========================================================
// BY MANUFACTURER
// =========================================================

function buildMfgTreeOptimized(
    tickets: ITicketDoc[],
    rootKey: string,
    context: NodeContext
): ITreeNode[] {

    const sortedTickets = [...tickets].sort(
        compareProdNo
    );

    const mfgMap = new Map<string, ITicketDoc[]>();
    const supportTickets: ITicketDoc[] = [];

    for (const ticket of sortedTickets) {
        const rawMfg = ticket.mfg && ticket.mfg.trim();
        if (rawMfg && rawMfg.toLowerCase() !== "support tickets") {
            let group = mfgMap.get(rawMfg);
            if (group) {
                group.push(ticket);
            } else {
                mfgMap.set(rawMfg, [ticket]);
            }
        } else {
            supportTickets.push(ticket);
        }
    }

    // 1. Sub Node 1: Support tickets
    const supportTicketsKey = `${rootKey}##support-tickets`;
    const supportTicketsChildren = supportTickets.map((ticket, index) =>
        createTicketNode(
            ticket,
            supportTicketsKey,
            `prod##support##${ticket.prodno || ticket.ticketid || index}##${ticket.ticketid || index}`,
            context
        )
    );

    const supportTicketsNode = createNode({
        key: supportTicketsKey,
        name: "Support tickets",
        nodeType: "Category",
        parentEntID: rootKey,
        isLeaf: supportTicketsChildren.length === 0,
        description: "Support tickets"
    });
    supportTicketsNode.children = supportTicketsChildren;
    const finalizedSupportNode = finalizeNode(supportTicketsNode, context);

    // 2. Sub Node 2: Mfg -> Manufacturers -> Tickets
    const mfgGroupKey = `${rootKey}##mfg-group`;
    const manufacturers = Array.from(mfgMap.keys()).sort(compareString);

    const mfgChildren: ITreeNode[] = new Array(manufacturers.length);

    for (let i = 0; i < manufacturers.length; i++) {
        const mfg = manufacturers[i];
        const mfgTickets = mfgMap.get(mfg)!;
        mfgChildren[i] = createMfgNodeOptimized(
            mfg,
            mfgTickets,
            `mfg##${mfg}`,
            mfgGroupKey,
            `prod##${mfg}##`,
            context
        );
    }

    const mfgGroupNode = createNode({
        key: mfgGroupKey,
        name: "Mfg",
        nodeType: "MfgGroup",
        parentEntID: rootKey,
        isLeaf: mfgChildren.length === 0,
        description: "Mfg"
    });
    mfgGroupNode.children = mfgChildren;
    const finalizedMfgGroupNode = finalizeNode(mfgGroupNode, context);

    return [finalizedSupportNode, finalizedMfgGroupNode];
}


// =========================================================
// BY DATE
// =========================================================

function buildDateTreeOptimized(
    tickets: ITicketDoc[],
    rootKey: string,
    context: NodeContext
): ITreeNode[] {

    const sortedTickets = [...tickets].sort(
        compareProdNo
    );

    const dateMap = new Map<number, DateGroup>();
    const supportTickets: ITicketDoc[] = [];

    for (const ticket of sortedTickets) {
        const rawMfg = ticket.mfg && ticket.mfg.trim();
        if (rawMfg && rawMfg.toLowerCase() !== "support tickets") {
            const dateKey = daySortKey(ticket.daterequested);
            let dateGroup = dateMap.get(dateKey);
            if (!dateGroup) {
                dateGroup = {
                    dateValue: ticket.daterequested,
                    manufacturers: new Map<string, ITicketDoc[]>()
                };
                dateMap.set(dateKey, dateGroup);
            }
            let mfgTickets = dateGroup.manufacturers.get(rawMfg);
            if (mfgTickets) {
                mfgTickets.push(ticket);
            } else {
                dateGroup.manufacturers.set(rawMfg, [ticket]);
            }
        } else {
            supportTickets.push(ticket);
        }
    }

    // 1. Sub Node 1: Support tickets
    const supportTicketsKey = `${rootKey}##support-tickets`;
    const supportTicketsChildren = supportTickets.map((ticket, index) =>
        createTicketNode(
            ticket,
            supportTicketsKey,
            `prod##support##${ticket.prodno || ticket.ticketid || index}##${ticket.ticketid || index}`,
            context
        )
    );

    const supportTicketsNode = createNode({
        key: supportTicketsKey,
        name: "Support tickets",
        nodeType: "Category",
        parentEntID: rootKey,
        isLeaf: supportTicketsChildren.length === 0,
        description: "Support tickets"
    });
    supportTicketsNode.children = supportTicketsChildren;
    const finalizedSupportNode = finalizeNode(supportTicketsNode, context);

    // 2. Sub Node 2: Mfg -> Date -> Manufacturer -> Tickets
    const mfgGroupKey = `${rootKey}##mfg-group`;

    const dateEntries = Array.from(dateMap.entries()).sort(compareDateDescending);
    const dateChildren: ITreeNode[] = new Array(dateEntries.length);

    for (let dateIndex = 0; dateIndex < dateEntries.length; dateIndex++) {
        const [sortKey, dateGroup] = dateEntries[dateIndex];
        const dateLabel = formatDateRequested(dateGroup.dateValue);
        const dateNodeKey = `${mfgGroupKey}##date##${sortKey}`;

        const dateNode = createNode({
            key: dateNodeKey,
            name: dateLabel,
            nodeType: "date",
            parentEntID: mfgGroupKey,
            isLeaf: false,
            description: `Requested ${dateLabel}`
        });

        dateNode.title = dateLabel;
        dateNode.TableLabel = dateLabel;

        const manufacturers = Array.from(dateGroup.manufacturers.keys()).sort(compareString);
        const mfgChildren = new Array<ITreeNode>(manufacturers.length);

        for (let mfgIndex = 0; mfgIndex < manufacturers.length; mfgIndex++) {
            const mfg = manufacturers[mfgIndex];
            const mfgTickets = dateGroup.manufacturers.get(mfg)!;
            mfgTickets.sort(compareProdNo);

            mfgChildren[mfgIndex] = createMfgNodeOptimized(
                mfg,
                mfgTickets,
                `${dateNodeKey}##mfg##${mfg}`,
                dateNode.key,
                `prod##${sortKey}##${mfg}##`,
                context
            );
        }

        dateNode.children = mfgChildren;
        dateChildren[dateIndex] = finalizeNode(dateNode, context);
    }

    const mfgGroupNode = createNode({
        key: mfgGroupKey,
        name: "Mfg",
        nodeType: "MfgGroup",
        parentEntID: rootKey,
        isLeaf: dateChildren.length === 0,
        description: "Mfg"
    });
    mfgGroupNode.children = dateChildren;
    const finalizedMfgGroupNode = finalizeNode(mfgGroupNode, context);

    return [finalizedSupportNode, finalizedMfgGroupNode];
}


// =========================================================
// MFG NODE
// =========================================================

function createMfgNodeOptimized(
    mfg: string,
    tickets: ITicketDoc[],
    mfgKey: string,
    parentKey: string,
    ticketKeyPrefix: string,
    context: NodeContext
): ITreeNode {

    const mfgNode =
        createNode({
            key:
                mfgKey,

            name:
                mfg,

            nodeType:
                "Mfg",

            parentEntID:
                parentKey,

            isLeaf:
                false,

            description:
                mfg
        });

    /*
     * IMPORTANT:
     *
     * No sorting here.
     *
     * The caller has already sorted the tickets.
     */
    const ticketChildren =
        new Array<ITreeNode>(
            tickets.length
        );

    for (
        let i = 0;
        i < tickets.length;
        i++
    ) {

        const ticket =
            tickets[i];

        ticketChildren[i] =
            createTicketNode(
                ticket,
                mfgNode.key,
                `${ticketKeyPrefix}${ticket.prodno || ticket.ticketid || i}##${ticket.ticketid || i}`,
                context
            );
    }

    mfgNode.children =
        ticketChildren;

    return finalizeNode(
        mfgNode,
        context
    );
}


// =========================================================
// TICKET NODE
// =========================================================

function createTicketNode(
    ticket: ITicketDoc,
    parentKey: string,
    key: string,
    context: NodeContext
): ITreeNode {

    const prodNoName =
        (ticket.prodno && ticket.prodno.trim()) ? ticket.prodno.trim() : (ticket.ticketid || "Ticket");

    const node =
        createNode({
            key,
            name:
                prodNoName,

            nodeType:
                "ProdNo",

            parentEntID:
                parentKey,

            isLeaf:
                true,

            ticket,

            description:
                `${ticket.ticketid || 'Ticket'} · ${ticket.status || 'Pending'}`
        });

    /*
     * DO NOT REMOVE THIS.
     *
     * TreeNodeTitle() renders the status icon.
     */
    return finalizeNode(
        node,
        context
    );
}


// =========================================================
// CREATE NODE
// =========================================================

function createNode(params: {
    key: string;
    name: string;
    nodeType: string;
    parentEntID: string | null;
    isLeaf: boolean;
    ticket?: ITicketDoc;
    description?: string;
}): ITreeNode {

    const {
        key,
        name,
        nodeType,
        parentEntID,
        isLeaf,
        ticket,
        description
    } = params;

    return {
        key,

        NodeEntID:
            key,

        EntID:
            key,

        NodeEntityname:
            nodeType === "Mfg"
                ? name
                : nodeType,

        NodeType:
            nodeType,

        Name:
            name,

        TableLabel:
            name,

        Description:
            description ?? name,

        NodeState:
            ticket?.status ?? null,

        IsAuthorized:
            false,

        title:
            name,

        icon:
            null,

        children:
            [],

        treetype:
            nodeType,

        Type:
            nodeType,

        parentEntID,

        stepNo:
            0,

        HasChildren:
            isLeaf
                ? 0
                : 1,

        isLeaf,

        checkable:
            false,

        ticketId:
            ticket?.ticketid ?? null,

        Status:
            ticket?.status,

        ticket,
    };
}


// =========================================================
// FINALIZE
// =========================================================

function finalizeNode(
    node: ITreeNode,
    context: NodeContext
): ITreeNode {

    const {
        featureTreeProps,
        featureId
    } = context;

    if (
        featureTreeProps &&
        featureId
    ) {

        /*
         * Required for ticket status icons.
         */
        node.title =
            TreeNodeTitle(
                node,
                featureTreeProps
            );

        /*
         * Manufacturer icon.
         */
        if (
            featureTreeProps.allowIcon &&
            node.NodeType === "Mfg"
        ) {

            node.icon =
                TreeNodeIcon(
                    node,
                    featureTreeProps.instanceName ?? ""
                );
        }

    } else {

        node.title =
            node.TableLabel ??
            node.Name ??
            node.title;
    }

    return node;
}


// =========================================================
// COMPARATORS
// =========================================================

function compareString(
    a: string,
    b: string
): number {

    return a.localeCompare(b);
}


function compareProdNo(
    a: ITicketDoc,
    b: ITicketDoc
): number {
    const aLabel = (a.prodno && a.prodno.trim()) ? a.prodno.trim() : (a.ticketid || "");
    const bLabel = (b.prodno && b.prodno.trim()) ? b.prodno.trim() : (b.ticketid || "");
    return aLabel.localeCompare(bLabel);
}


function compareDateDescending(
    a: [
        number,
        DateGroup
    ],
    b: [
        number,
        DateGroup
    ]
): number {

    return b[0] - a[0];
}


// =========================================================
// DATE FORMAT
// =========================================================

function formatDateRequested(
    value:
        Date |
        string |
        null |
        undefined
): string {

    if (!value) {
        return "Unknown Date";
    }

    const date =
        value instanceof Date
            ? value
            : new Date(value);

    if (
        Number.isNaN(
            date.getTime()
        )
    ) {

        return (
            typeof value === "string" &&
            value.trim()
        )
            ? value.trim()
            : "Unknown Date";
    }

    const formatted =
        FnFormatTicketDateOnly(
            date
        );

    if (formatted?.trim()) {
        return formatted.trim();
    }

    const pad = (
        n: number
    ) =>
        n.toString().padStart(
            2,
            "0"
        );

    return (
        `${pad(date.getMonth() + 1)}/` +
        `${pad(date.getDate())}/` +
        `${date.getFullYear()}`
    );
}


// =========================================================
// DAY KEY
// =========================================================

function daySortKey(
    value:
        Date |
        string |
        null |
        undefined
): number {

    if (!value) {
        return 0;
    }

    const date =
        value instanceof Date
            ? value
            : new Date(value);

    if (
        Number.isNaN(
            date.getTime()
        )
    ) {
        return 0;
    }

    return new Date(
        date.getFullYear(),
        date.getMonth(),
        date.getDate()
    ).getTime();
}


// =========================================================
// FIND FIRST TICKET LEAF
// =========================================================

export function findFirstTicketLeaf(
    nodes: ITreeNode[]
): ITreeNode | null {
    if (!nodes?.length) {
        return null;
    }

    for (const node of nodes) {
        if (node.ticket || node.NodeType === "ProdNo") {
            return node;
        }
        if (node.children?.length) {
            const found = findFirstTicketLeaf(node.children);
            if (found) return found;
        }
    }

    return null;
}


// =========================================================
// GET ANCESTOR KEYS
// =========================================================

export function getAncestorKeys(
    nodes: ITreeNode[],
    leafKey: string
): string[] {

    const path: string[] = [];

    const walk = (
        currentNodes: ITreeNode[],
        ancestors: string[]
    ): boolean => {

        for (
            const node of currentNodes
        ) {

            if (
                node.key === leafKey
            ) {

                path.push(
                    ...ancestors
                );

                return true;
            }

            if (
                node.children?.length &&
                walk(
                    node.children,
                    [
                        ...ancestors,
                        node.key
                    ]
                )
            ) {

                return true;
            }
        }

        return false;
    };

    walk(
        nodes,
        []
    );

    return path;
}


export {
    FnBuildTicketTree
};