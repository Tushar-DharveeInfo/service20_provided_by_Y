import { useEffect, useMemo, useRef, useState } from 'react'
import { Key } from 'rc-tree/lib/interface'
import { Splitter, SplitterPanel } from 'primereact/splitter'
import './MyRequests.css';
import { FnBuildTicketTree, findFirstTicketLeaf, getAncestorKeys } from './tickets/FnBuildTicketTree'
import { useServiceDataContext } from '../../../shared/context/hooks/ServiceDataHooks'
import { useMainAppContext } from '../../../shared/context/hooks/MainAppHooks';

import { FnSearchKeywordInLocalTree } from '../../../shared/allcommon/tree/FnSearchKeywordInLocalTree'
import { ISelectedNodeInfo, ITreeNode } from '../../../shared/allinterface/tree/ITreeControl'
import { SearchControl } from '../../../shared/searchfilter/searchcontrol/SearchControl'
import { TreeControl } from '../../../shared/tree/treecontrol/TreeControl'
import { TicketDetailPane } from './tickets/TicketDetailPane'
import { TicketFilterForm, type ITicketFilterValues } from './tickets/TicketFilterForm'
import { Label } from '../../../shared/basic/label/Label';
import { useBusinessTickets, type ITicketDoc } from '@n20a/libfsdb';
import { FnNormalizeTicket } from './tickets/FnNormalizeTicket';

import { useStatusBarContext } from '../../../shared/context/hooks/StatusBarHooks';
import { FnHideShowSaveIconForForm } from '../../../shared/allcommon/basic/FnHideShowSaveIconForForm';

function findTicketLeafById(nodes: ITreeNode[], ticketId: string): ITreeNode | null {
    if (!ticketId || !nodes?.length) return null
    const target = ticketId.trim().toLowerCase()
    for (const node of nodes) {
        const nodeTicket = (node as any).ticket as ITicketDoc | undefined
        const leafTicketId = nodeTicket?.ticketid || (node as any).ticketId
        if (leafTicketId && String(leafTicketId).trim().toLowerCase() === target) {
            return node
        }
        if (node.children?.length) {
            const found = findTicketLeafById(node.children, ticketId)
            if (found) return found
        }
    }
    return null
}

interface IFeatureTree {
    hideKebabMenu?: boolean;// if true kebab menu on node will not show
    allowCheckbox?: boolean;// Whether checkboxes are enabled for nodes
    allowIcon?: boolean;// Whether icons should be displayed for nodes
    hideCopyIcon?: boolean;// if true copy icon on node will not show
    reuseFromCache?: boolean;// whether to reuse from cache but it will used for treeContainerForFlatData
    instanceName?: string;// instancename for the tree unique to apply condition if needed
    isAllowDrag?: boolean;// to allow drag on node
    isAllowDrop?: boolean;// to allow drop on node
    allowCheckStrictly?: boolean;// Whether checkboxes follow strict hierarchy rules
    allowInternalDrag?: boolean | undefined;// Whether internal drag-and-drop is enabled
    multiRootNode?: boolean;// whether tree is multiroot or not
    openAllNodes?: boolean;// Whether all nodes should be expanded by default
    allowCustomCheck?: boolean;//If true user need to handle handleCheck event 
    disableSelection?: boolean;// Disable selection of node
    showLeafStatusIcon?: boolean;
}

interface IMyRequestsContainer {
    uniqueName: string
    headerText: string
    featureId?: string
}

const DEFAULT_FILTER: ITicketFilterValues = {
    showAll: true,
    byMfg: true,
}

function buildFeatureTreeProps(): IFeatureTree {
    return {
        hideKebabMenu: true,
        allowCheckbox: false,
        allowIcon: true,
        hideCopyIcon: true,
        reuseFromCache: false,
        instanceName: 'my_requests_explorer_tree',
        isAllowDrag: false,
        isAllowDrop: false,
        allowCheckStrictly: false,
        allowInternalDrag: false,
        multiRootNode: false,
        openAllNodes: false,
        allowCustomCheck: false,
        disableSelection: false,
        showLeafStatusIcon: true,
    }
}

const MyRequests = (myRequestsProps: IMyRequestsContainer) => {
    // console.log('myRequestsProps', myRequestsProps)
    const featureTreeProps = useMemo(() => buildFeatureTreeProps(), [])
    const [treeData, setTreeData] = useState<ITreeNode[]>([])
    const [defaultExpandedKeys, setDefaultExpandedKeys] = useState<Key[]>([])
    const [defaultSelectedKeys, setDefaultSelectedKeys] = useState<Key[]>([])
    const [defaultSelectedNodeInfo, setDefaultSelectedNodeInfo] = useState<ISelectedNodeInfo | null>(null)

    const [selectedTicket, setSelectedTicket] = useState<ITicketDoc | null>(null)
    const selectedTicketIdRef = useRef<string | undefined>(undefined)

    useEffect(() => {
        selectedTicketIdRef.current = selectedTicket?.ticketid
    }, [selectedTicket])

    const [searchText, setSearchText] = useState('')
    const [searchHistory, setSearchHistory] = useState<string[]>([])
    const [isShowFilterForm, setIsShowFilterForm] = useState(false)
    const [isFilterChange, setIsFilterChange] = useState(false)
    const [appliedFilter, setAppliedFilter] = useState<ITicketFilterValues>(DEFAULT_FILTER)
    const [draftFilter, setDraftFilter] = useState<ITicketFilterValues>(DEFAULT_FILTER)

    const serviceDataContext = useServiceDataContext()
    const mainAppContext = useMainAppContext()
    const statusBarContext = useStatusBarContext()
    const { tickets, isTicketsLoaded, isTicketsLoading, ticketsError, selection, updateTickets, reloadTickets } = serviceDataContext
    const loading = isTicketsLoading || !isTicketsLoaded || treeData.length === 0
    const error = ticketsError
    const bid = selection.bid
    const cid = selection.cid
    const { updateTicket, getTickets } = useBusinessTickets(bid ?? '')

    const selectLeaf = (
        node: ITreeNode,
        expandedKeys: Key[],
        currentTree: ITreeNode[],
        event: ISelectedNodeInfo['event'] = 'auto-select'
    ) => {
        const info: ISelectedNodeInfo = {
            event,
            selected: true,
            node,
            selectedNodes: [node],
        }
        setDefaultSelectedKeys([node.key])
        setDefaultSelectedNodeInfo(info)

        const ticketRecord = (node as any).ticket as ITicketDoc | undefined
        if (ticketRecord) {
            setSelectedTicket(ticketRecord)
            return
        }

        const ticketId = node.ticketId as string | null | undefined
        const record = ticketId
            ? tickets.find(t => String(t.ticketid).trim().toLowerCase() === String(ticketId).trim().toLowerCase()) ?? null
            : null
        setSelectedTicket(record)
    }

    const setTicketTree = (
        filter: ITicketFilterValues,
        targetTicketId?: string,
        sourceTickets?: ITicketDoc[]
    ) => {
        const currentTickets = sourceTickets ?? tickets
        // console.time("Y-setTicketTree")
        const nodes = FnBuildTicketTree(
            currentTickets,
            filter,
            featureTreeProps,
            myRequestsProps.featureId ?? 'ticket-explorer'
        )
        // console.timeEnd("Y-setTicketTree")
        setTreeData(nodes)

        const preferredId = targetTicketId ?? selectedTicketIdRef.current
        const targetLeaf =
            (preferredId ? findTicketLeafById(nodes, preferredId) : null) ??
            findFirstTicketLeaf(nodes)

        if (targetLeaf) {
            const ancestors = getAncestorKeys(nodes, targetLeaf.key)
            setDefaultExpandedKeys((prev) => Array.from(new Set([...prev, ...ancestors])))
            selectLeaf(targetLeaf, ancestors, nodes)
        } else {
            setDefaultExpandedKeys([])
            setDefaultSelectedKeys([])
            setDefaultSelectedNodeInfo(null)
            setSelectedTicket(null)
        }
    }

    useEffect(() => {
        if (!isTicketsLoaded || isTicketsLoading) {
            return
        }
        setTicketTree(appliedFilter, selectedTicketIdRef.current)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [tickets, isTicketsLoaded, isTicketsLoading, bid, cid])

    const handleSaveTicket = async (ticketId: string, updates: Partial<ITicketDoc>) => {
        if (!ticketId || !bid) return
        statusBarContext?.setIsLoading?.(true)
        const now = new Date().toISOString()
        const payload: Record<string, unknown> = {
            ...updates,
            lastupdated: now,
            monitorupdated: now,
        }

        try {
            const result = await updateTicket(ticketId, payload)
            if (result && result.success !== false) {
                FnHideShowSaveIconForForm('hide')

                // 1. Put activity log
                try {
                    const logCid = cid || mainAppContext.authSession?.cid || 'User'
                    await mainAppContext?.createActivityLog?.(
                        `${logCid} of ${bid} updated ticket ${ticketId} successfully.`
                    )
                } catch (logErr) {
                    console.error('MyRequests: createActivityLog failed', logErr)
                }

                // 2. Reload ticket and tree data using hook
                selectedTicketIdRef.current = ticketId
                let freshTickets: ITicketDoc[] = []
                if (reloadTickets) {
                    freshTickets = await reloadTickets()
                } else {
                    const filters = cid ? [{ field: 'cid', op: '==' as const, value: cid }] : undefined
                    const rows = await getTickets(filters)
                    freshTickets = Array.isArray(rows) ? rows.map((r) => FnNormalizeTicket(r)) : []
                    updateTickets(freshTickets)
                }

                // 3. Rebuild tree data with fresh tickets
                setTicketTree(appliedFilter, ticketId, freshTickets)
                const currentSelected = freshTickets.find(
                    (t) => String(t.ticketid).trim().toLowerCase() === String(ticketId).trim().toLowerCase()
                )
                if (currentSelected) {
                    setSelectedTicket(currentSelected)
                }
            } else {
                console.error('Failed to update ticket:', result?.error)
            }
        } catch (err) {
            console.error('Error updating ticket:', err)
        } finally {
            statusBarContext?.setIsLoading?.(false)
        }
    }

    const handleFilterClick = () => {
        if (isShowFilterForm) {
            if (isFilterChange) {
                setAppliedFilter(draftFilter)
                setTicketTree(draftFilter)
            }
            setIsFilterChange(false)
            setIsShowFilterForm(false)
            return
        }
        setDraftFilter(appliedFilter)
        setIsShowFilterForm(true)
    }

    const handleFilterActionClick = (
        event: React.MouseEvent<HTMLDivElement> | React.KeyboardEvent<HTMLDivElement>,
        actionCode?: string
    ) => {
        if (!event) return
        if (actionCode === 'close') {
            setDraftFilter(DEFAULT_FILTER)
            setAppliedFilter(DEFAULT_FILTER)
            setIsFilterChange(false)
            setIsShowFilterForm(false)
            setTicketTree(DEFAULT_FILTER)
            return
        }
        if (actionCode === 'apply') {
            setAppliedFilter(draftFilter)
            setTicketTree(draftFilter)
            setIsFilterChange(false)
            setIsShowFilterForm(false)
            return
        }
        handleFilterClick()
    }

    const handleDraftFilterChange = (values: ITicketFilterValues) => {
        setDraftFilter(values)
        setIsFilterChange(true)
    }

    const handleNodeSelect = (
        selectedKeys: Key[],
        info: ISelectedNodeInfo,
        expandedNodeKeys?: Key[]
    ) => {
        if (!info.selected) return;
        setDefaultSelectedKeys(selectedKeys)
        setDefaultSelectedNodeInfo(info)

        const isProdNo = info.node.NodeType?.toLowerCase() === 'prodno'
        const ticketRecord = (info.node as any).ticket as ITicketDoc | undefined
        const ticketId = info.node.ticketId as string | undefined

        if (isProdNo && (ticketRecord || ticketId)) {
            const record =
                ticketRecord ??
                (tickets.find(
                    t => String(t.ticketid).trim().toLowerCase() === String(ticketId).trim().toLowerCase()
                ) ?? null)
            setSelectedTicket(record)
        } else if (info.node.children?.length) {
            const firstLeaf = findFirstTicketLeaf([info.node as ITreeNode])
            if (firstLeaf) {
                const leafTicket = (firstLeaf as any).ticket as ITicketDoc | undefined
                const leafTicketId = firstLeaf.ticketId as string | undefined
                const record =
                    leafTicket ??
                    (leafTicketId
                        ? tickets.find(
                            t => String(t.ticketid).trim().toLowerCase() === String(leafTicketId).trim().toLowerCase()
                        ) ?? null
                        : null)
                if (record) {
                    setSelectedTicket(record)
                }
            }
        } else if (info.event === 'select') {
            setSelectedTicket(null)
        }

        if (expandedNodeKeys) {
            setDefaultExpandedKeys(expandedNodeKeys)
        }
    }

    const handleNodeExpand = (expandedNodeKeys: Key[]) => {
        setDefaultExpandedKeys(expandedNodeKeys)
    }

    const handleKeywordSearch = (value: string) => {
        if (!treeData.length) return
        const foundedNode = FnSearchKeywordInLocalTree(value, treeData, searchHistory)
        if (foundedNode?.foundNode) {
            const parentKeys = foundedNode.parentNodes?.map((node) => node.key) ?? []
            setDefaultExpandedKeys(parentKeys)
            if (foundedNode.foundNode.NodeType?.toLowerCase() === 'prodno') {
                selectLeaf(foundedNode.foundNode, parentKeys, treeData, 'found-select')
            } else {
                setDefaultSelectedKeys([foundedNode.foundNode.key])
                setDefaultSelectedNodeInfo({
                    event: 'found-select',
                    selected: true,
                    node: foundedNode.foundNode,
                    selectedNodes: [foundedNode.foundNode],
                })
                setSelectedTicket(null)
            }
            setSearchHistory((prev) => [...prev, value])
        }
    }

    const filterDirty = useMemo(
        () =>
            appliedFilter.showAll !== DEFAULT_FILTER.showAll ||
            appliedFilter.byMfg !== DEFAULT_FILTER.byMfg ||
            isFilterChange,
        [appliedFilter, isFilterChange]
    )

    return (
        <div
            key={myRequestsProps.uniqueName}
            className="nz-ticket-explorer-container nz-w-100 nz-h-100"
        >
            <div className='nz-sub-header'>
                <Label
                    uniqueName={`${myRequestsProps.uniqueName}-header`}
                    label={myRequestsProps.headerText}
                    fontWeight='bold' />
            </div>

            {loading ? (
                <div className="nz-ticket-explorer-loading-container nz-w-100 nz-h-100">
                    <Label
                        uniqueName={`${myRequestsProps.uniqueName}-loading`}
                        label="Loading tickets..."
                    />
                </div>
            ) : error ? (
                <div className="nz-ticket-explorer-error-container nz-w-100 nz-h-100">
                    <div className="nz-ticket-explorer-error">Error loading tickets: {error}</div>
                </div>
            ) : (
                <Splitter tabIndex={-1} className="nz-w-100 nz-h-100 nz-ticket-explorer-content">
                    <SplitterPanel
                        tabIndex={-1}
                        size={30}
                        minSize={15}
                        className="nz-d-flex-column nz-pane-1"
                    >
                        <div className="nz-dc-explorer-container">
                            {!isShowFilterForm ? (
                                <div className="nz-wh-100 nz-dce-search-tree-container">
                                    <div className="nz-dce-search-container">
                                        <SearchControl
                                            uniqueName={`${myRequestsProps.uniqueName}-search`}
                                            isShowFilterControl={true}
                                            lensDirty={searchText.length > 0}
                                            filterDirty={filterDirty}
                                            searchInputValue={searchText}
                                            hideSearchControl={false}
                                            hideRightMouseMenu={true}
                                            searchValueChange={(value: string) => {
                                                setSearchText(value)
                                                setSearchHistory([])
                                            }}
                                            handleFilterMouse={handleFilterClick}
                                            handleLensMouse={() => {
                                                if (searchText.length > 0) {
                                                    handleKeywordSearch(searchText)
                                                }
                                            }}
                                        />
                                    </div>
                                    <div className="nz-dce-tree-container">
                                        {treeData.length > 0 ? (
                                            <TreeControl
                                                uniqueName={`${myRequestsProps.uniqueName}-tree`}
                                                treeData={treeData}
                                                featureId={myRequestsProps.featureId}
                                                autoFocus={true}
                                                defaultExpandedKeys={defaultExpandedKeys}
                                                defaultSelectedKeys={defaultSelectedKeys}
                                                defaultCheckedKeys={[]}
                                                defaultSelectedNodeInfo={
                                                    defaultSelectedNodeInfo || undefined
                                                }
                                                allowCheckbox={false}
                                                allowIcon={true}
                                                allowInternalDrag={false}
                                                allowMultiple={false}
                                                className="nz-dce-tree-for-flat-data"
                                                handleNodeExpand={handleNodeExpand}
                                                handleNodeSelect={handleNodeSelect}
                                            />
                                        ) : null}
                                    </div>
                                </div>
                            ) : (
                                <TicketFilterForm
                                    uniqueName={`${myRequestsProps.uniqueName}-filter`}
                                    headerText="Filter Tickets"
                                    isFilterChange={isFilterChange}
                                    filterValues={draftFilter}
                                    handleFilterChange={handleDraftFilterChange}
                                    handleActionImageClick={handleFilterActionClick}
                                />
                            )}
                        </div>
                    </SplitterPanel>
                    <SplitterPanel
                        tabIndex={-1}
                        size={70}
                        minSize={30}
                        className="nz-d-flex-column nz-pane-2"
                    >
                        <TicketDetailPane
                            uniqueName={`${myRequestsProps.uniqueName}-detail`}
                            ticket={selectedTicket}
                            onSaveTicket={handleSaveTicket}
                        />
                    </SplitterPanel>
                </Splitter>
            )}
        </div>
    )
}

export default MyRequests
export type { IMyRequestsContainer }
