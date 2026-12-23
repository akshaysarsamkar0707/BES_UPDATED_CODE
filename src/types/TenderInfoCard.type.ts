import type { ReactNode } from 'react';
export interface TenderInfoItem { id: string; label: string; value: ReactNode }
export interface TenderInfoCardProps { title: string; tenderCode: string; items: TenderInfoItem[]; biddersCount?: number | string; actionLabel?: string; icon?: ReactNode; className?: string; onBiddersClick?: () => void }
