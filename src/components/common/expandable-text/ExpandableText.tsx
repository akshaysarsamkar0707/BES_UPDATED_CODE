import type { ExpandableTextProps } from '@/types/ExpandableText.type';
import { useId, useState } from 'react';
import styles from './ExpandableText.module.scss';
export function ExpandableText({ text, maxLength = 200 }: ExpandableTextProps) { const [expanded, setExpanded] = useState(false); const id = useId(); const needsToggle = text.length > maxLength; return <div><p id={id} className={styles["expandable-text"]}>{expanded || !needsToggle ? text : `${text.slice(0, maxLength).trimEnd()}...`}</p>{needsToggle && <button className={styles["expandable-text__toggle"]} type="button" aria-expanded={expanded} aria-controls={id} onClick={() => setExpanded(!expanded)}>{expanded ? 'View Less' : 'View More'}</button>}</div>; }
