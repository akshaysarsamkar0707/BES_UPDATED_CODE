import type { DocumentsListProps } from '@/types/DocumentsList.type';
import styles from './DocumentsList.module.scss';
export function DocumentsList({ documents }: DocumentsListProps) { if (!documents.length) return <p>No documents available</p>; return <ul className={styles["documents-list"]}>{documents.map((item, index) => <li key={`${item.url}-${index}`}><span>{item.name}</span><div><a href={item.url} target="_blank" rel="noopener noreferrer">View Document</a><a href={item.url} download={item.name || 'document'} aria-label={`Download ${item.name}`}>Download</a></div></li>)}</ul>; }

export type { DocumentLink } from '@/types/DocumentsList.type';
