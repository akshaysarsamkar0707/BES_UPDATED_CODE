export interface Summary { activeBidCount: number; inProgressBidCount: number; pendingBidCount: number; completedBidCount: number }
export interface UpcomingBid { tenderId: number; bidNumber: string; tenderTitle: string; bidOpeningDate: string }
export interface RecentBid { extractedDocumentId: number; tenderDocumentId: number; bidNumber: string; organisation: string; department: string; bidEndDate: string | null; vendorDocAIAnalysisCount: number; vendorCompletedPQSrutinyCount: number; vendorCount: number; status: string; upadatedDate: string | null }
export interface LatestActivity { tenderDocumentId: number; extractedDataId?: number | null; vendorDocumentId: number | null; bidderProcessingStage?: number | string | null; latestActivity: string; vendorPqScrutinyStatus: string; buyerOrganisation: string; buyerDepartment: string; bidNumber: string; aiStatus: string | null; totalBidderCount: number; lastUpdated: string }
export interface ApiResult<T> { data?: T; message?: string }
export interface SectionState<T> { data: T | null; loading: boolean; error: string; message: string }
export interface UploadEvent { status: string; progress: number; message: string }
export interface UploadResult { tenderDocumentId?: string | number; tender_document_id?: string | number; result?: unknown; data?: unknown; [key: string]: unknown }
export interface SummaryProps { state: SectionState<Summary> }
export interface UpcomingProps { state: SectionState<UpcomingBid[]> }
export interface RecentProps { state: SectionState<RecentBid[]> }
export interface WorkflowProps { state: SectionState<LatestActivity> }
