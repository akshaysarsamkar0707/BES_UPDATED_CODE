export type TenderRecord = Record<string, unknown>;
export type TenderStage = "Bid Analysis" | "Bidder Analysis" | "PQ Scrutiny" | "Closing";
export type TenderFilter = "all" | "inProgress" | "pending" | "completed";
export interface TenderRow { id: string; extractedId: string; name: string; number: string; bidders: number; opening: string; stage: TenderStage; progress: number }
export interface DeleteResponse { status?: boolean; message?: string }
