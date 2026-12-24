import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CalendarDays, Eye, MoreHorizontal, Search, Users } from "lucide-react";
import { useNavigate } from "react-router-dom";
import type { ColDef } from "ag-grid-community";
import { AgGridTable } from "@/components/common/ag-grid-table/AgGridTable";
import { Modal } from "@/components/common/modal/Modal";
import { Button } from "@/components/common/button/Button";
import { useToastStore } from "@/store/toastStore";
import { errorMessage } from "@/utils/errorParser";
import { scheduleRequest } from "@/utils/scheduleRequest";
import { getTenders, deleteTender } from "../../services/tender.service";
import type { TenderFilter, TenderRecord, TenderRow, TenderStage } from "../../types/tender.types";
import styles from "./TenderList.module.scss";

function field(item: TenderRecord, keys: string[]): string {
  for (const key of keys) {
    const value = item[key];
    if ((typeof value === "string" && value.trim()) || typeof value === "number") return String(value);
  }
  return "";
}
function mapTender(item: TenderRecord): TenderRow {
  const stageValue = Number(field(item, ["processStage", "bidderProcessingStage", "biddeerProcessingStage", "processingStage"]));
  const status = field(item, ["stage", "status", "closingStatus", "pqScrutinyStatus", "bidderAnalysisStatus", "bidAnalysisStatus"]).toLowerCase();
  let stage: TenderStage = "Bid Analysis";
  if (stageValue >= 4 || (!stageValue && /closed|complete/.test(status))) stage = "Closing";
  else if (stageValue === 3 || (!stageValue && /pq|scrutiny/.test(status))) stage = "PQ Scrutiny";
  else if (stageValue === 2 || (!stageValue && status.includes("bidder"))) stage = "Bidder Analysis";
  const id = field(item, ["tenderDocumentId"]);
  return { id, extractedId: field(item, ["exreactedDocumentId", "extractedDocumentId"]), name: field(item, ["bidName", "tenderTitle", "itemCategory", "buyerOrganisation", "organisation"]) || "-", number: field(item, ["bidNumber", "tenderNumber"]) || "-", bidders: Number(field(item, ["bidderCount", "vendorCount"])) || 0, opening: field(item, ["bidOpeningDate", "bidOpeningDateTime", "openingDate"]) || "-", stage, progress: ({ "Bid Analysis": 1, "Bidder Analysis": 2, "PQ Scrutiny": 3, Closing: 4 })[stage] };
}
function matches(row: TenderRow, filter: TenderFilter): boolean {
  if (filter === "all") return true;
  if (filter === "pending") return row.stage === "Bid Analysis";
  if (filter === "completed") return row.stage === "Closing";
  return row.stage === "Bidder Analysis" || row.stage === "PQ Scrutiny";
}
function TenderActions({ row, onView, onDelete }: { row: TenderRow; onView: (row: TenderRow) => void; onDelete: (row: TenderRow) => void }) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<{ left: number; top: number } | null>(null);
  useEffect(() => {
    if (!position) return;
    function close(event: MouseEvent) {
      if (event.target instanceof Node && !buttonRef.current?.contains(event.target) && !menuRef.current?.contains(event.target)) setPosition(null);
    }
    function keydown(event: KeyboardEvent) { if (event.key === 'Escape') setPosition(null); }
    function dismiss() { setPosition(null); }
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', keydown);
    window.addEventListener('resize', dismiss);
    window.addEventListener('scroll', dismiss, true);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', keydown); window.removeEventListener('resize', dismiss); window.removeEventListener('scroll', dismiss, true); };
  }, [position]);
  function toggleMenu() {
    if (position) { setPosition(null); return; }
    const rect = buttonRef.current?.getBoundingClientRect();
    if (rect) setPosition({ left: Math.min(window.innerWidth - 92, Math.max(8, rect.right - 84)), top: rect.bottom + 28 > window.innerHeight ? rect.top - 28 : rect.bottom + 4 });
  }
  function deleteRow() { setPosition(null); onDelete(row); }
  return <div className={styles["tender-list__actions"]}>
    <button type="button" aria-label="Open bid" title="View bid" onClick={() => onView(row)}><Eye size={14}/></button>
    <button ref={buttonRef} type="button" aria-label="More bid actions" aria-haspopup="menu" aria-expanded={!!position} onClick={toggleMenu}><MoreHorizontal size={16}/></button>
    {position && createPortal(<div ref={menuRef} className={styles["tender-list__menu"]} role="menu" style={position}><button type="button" role="menuitem" onClick={deleteRow}>Delete</button></div>, document.body)}
  </div>;
}
export function TenderList() {
  const [rows, setRows] = useState<TenderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<TenderFilter>("all");
  const [pending, setPending] = useState<TenderRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const navigate = useNavigate();
  const toast = useToastStore((state) => state.add);
  const load = useCallback(async (signal: AbortSignal) => {
    setLoading(true); setError("");
    try { const items = await getTenders(signal); if (!signal.aborted) setRows(items.map(mapTender)); }
    catch (caught) { if (!signal.aborted) setError(errorMessage(caught)); }
    finally { if (!signal.aborted) setLoading(false); }
  }, []);
  useEffect(() => { const controller = new AbortController(); scheduleRequest(controller.signal, () => { void load(controller.signal); }); return () => controller.abort(); }, [load]);
  const review = useCallback((row: TenderRow) => {
    const params = new URLSearchParams();
    if (row.id) params.set("tenderDocumentId", row.id);
    if (row.extractedId) params.set("extractedDocumentId", row.extractedId);
    navigate(`/bid-review?${params}`);
  }, [navigate]);
  const columns = useMemo<ColDef<TenderRow>[]>(() => [
    { headerName: "Sr No.", valueGetter: (params) => String((params.node?.rowIndex ?? 0) + 1).padStart(2, "0"), width: 72, minWidth: 72, flex: 0 },
    { headerName: "Tender Details", field: "name", minWidth: 260, flex: 1.4, getQuickFilterText: (params) => `${params.data?.name ?? ''} ${params.data?.number ?? ''}`, headerClass: styles["tender-list__left-header"], cellClass: styles["tender-list__left-cell"], cellRenderer: (params: { data?: TenderRow }) => params.data && <div className={styles["tender-list__details"]}><strong>{params.data.name}</strong><span>{params.data.number}</span></div> },
    { headerName: "No. Of Bids", field: "bidders", minWidth: 145, cellRenderer: (params: { data?: TenderRow }) => <span className={styles["tender-list__icon-text"]}><Users size={10}/>{params.data?.bidders}</span> },
    { headerName: "Opening Date", field: "opening", minWidth: 145, cellRenderer: (params: { data?: TenderRow }) => <span className={styles["tender-list__icon-text"]}><CalendarDays size={10}/>{params.data?.opening}</span> },
    { headerName: "Progress", field: "progress", minWidth: 130, cellRenderer: (params: { data?: TenderRow }) => <div className={styles["tender-list__dots"]} aria-label={`${params.data?.progress ?? 0} steps done`}>{[1, 2, 3, 4].map((step) => <span key={step} className={step <= (params.data?.progress ?? 0) ? styles["tender-list__dot--active"] : styles["tender-list__dot"]}/>)}</div> },
    { headerName: "Stage", field: "stage", minWidth: 135, cellRenderer: (params: { data?: TenderRow }) => params.data && <span className={`${styles["tender-list__stage"]} ${styles[`tender-list__stage--${params.data.progress}`]}`}>{params.data.stage}</span> },
    { headerName: "Action", width: 116, minWidth: 116, flex: 0, sortable: false, cellRenderer: (params: { data?: TenderRow }) => params.data && <button className={styles["tender-list__action"]} type="button" onClick={() => navigate(`/bidder-main?tenderDocumentId=${encodeURIComponent(params.data?.id ?? "")}`)}>Add Bid</button> },
    { headerName: "View", width: 112, minWidth: 112, flex: 0, sortable: false, cellRenderer: (params: { data?: TenderRow }) => params.data && <TenderActions row={params.data} onView={review} onDelete={setPending}/> },
  ], [navigate, review]);
  async function confirmDelete() {
    if (!pending?.id || deleting) return;
    setDeleting(true);
    try { await deleteTender(pending.id); setRows((current) => current.filter((row) => row.id !== pending.id)); setPending(null); toast("Tender deleted successfully.", "success"); }
    catch (caught) { toast(errorMessage(caught), "error"); }
    finally { setDeleting(false); }
  }
  const tabs: { label: string; value: TenderFilter }[] = [{ label: "Total Tenders", value: "all" }, { label: "In Progress Tenders", value: "inProgress" }, { label: "Pending Tenders", value: "pending" }, { label: "Completed Tenders", value: "completed" }];
  return <div className={styles["tender-list"]}><header><h1>Tender Overview</h1><p>Monitor Tender Evaluations, Review AI-Generated Document Mappings, And Compare Bid Submissions, All From One Workspace.</p></header><nav className={styles["tender-list__toolbar"]} aria-label="Tender status"><div className={styles["tender-list__tabs"]}>{tabs.map((tab) => <button key={tab.value} type="button" aria-pressed={filter === tab.value} className={filter === tab.value ? styles["tender-list--active"] : ""} onClick={() => setFilter(tab.value)}>{tab.label} <strong>{String(rows.filter((row) => matches(row, tab.value)).length).padStart(2, "0")}</strong></button>)}</div><div className={styles["tender-list__header-actions"]}><label className={styles["tender-list__search"]}><Search size={12}/><input type="search" placeholder="Search by tender no. or title" aria-label="Search tenders" value={search} onChange={(event) => setSearch(event.target.value)}/></label><Button className={styles["tender-list__new"]} type="button" onClick={() => navigate("/dashboard", { state: { openEvaluation: true } })}>+ New Tender</Button></div></nav>{error && <p role="alert">{error}</p>}<AgGridTable className={styles["tender-list__grid"]} rowHeight={40} headerHeight={38} suppressCellFocus defaultColDef={{ filter: false, resizable: false, sortable: true, suppressMovable: true }} rowData={rows.filter((row) => matches(row, filter))} columnDefs={columns} quickFilterText={search} loading={loading} height="min(65vh, 650px)" paginationPageSize={10} paginationPageSizeSelector={[10, 25, 50, 100]}/><Modal isOpen={!!pending} title="Delete tender?" onClose={() => { if (!deleting) setPending(null); }}><p>Delete tender "{pending?.number}" and all related bidders?</p><div className={styles["tender-list__confirm"]}><Button type="button" variant="secondary" disabled={deleting} onClick={() => setPending(null)}>No</Button><Button type="button" loading={deleting} onClick={() => { void confirmDelete(); }}>Yes, delete</Button></div></Modal></div>;
}
