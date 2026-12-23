import type { NoticeProps } from '@/types/Toast.type';
import { useEffect } from 'react';
import { X } from '@/constants/Icons';
import { useToastStore } from '@/store/toastStore';
import styles from './Toast.module.scss';
function Notice({ item }: NoticeProps) { const remove = useToastStore((s) => s.remove); useEffect(() => { if (item.duration <= 0) return; const timer = window.setTimeout(() => remove(item.id), item.duration); return () => window.clearTimeout(timer); }, [item, remove]); return <div className={`${styles["toast__notice"]} ${styles[`toast--${item.type}`]}`} role={item.type === 'error' ? 'alert' : 'status'}><span>{item.message}</span><button onClick={() => remove(item.id)} aria-label="Dismiss notification"><X size={17}/></button></div>; }
export function Toast() { const items = useToastStore((s) => s.items); return <div className={styles["toast"]} aria-live="polite" aria-label="Notifications">{items.map((item) => <Notice key={item.id} item={item}/>)}</div>; }
