import { useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";

import styles from "./ExpandableText.module.scss";

const getTextPreview = (text: string) => {
  if (!text.trim()) return text;

  const preview = text.match(/^.{0,200}/su)?.[0] ?? "";
  const lines = preview.split("\n", 4);

  if (preview === text && lines.length <= 3) return text;

  return `${lines.slice(0, 3).join("\n").trimEnd()}…`;
};

const ExpandToggle = ({ contentId, expanded, onToggle }: {
  contentId: string;
  expanded: boolean;
  onToggle: () => void;
}) => (
  <button
    type="button"
    className={styles.toggle}
    aria-expanded={expanded}
    aria-controls={contentId}
    onClick={onToggle}
  >
    {expanded ? "View Less" : "View More"}
  </button>
);

export const ExpandableContent = ({ children }: { children: ReactNode }) => {
  const [expanded, setExpanded] = useState(false);
  const [canExpand, setCanExpand] = useState(false);
  const content = useRef<HTMLDivElement>(null);
  const contentId = useId();

  useLayoutEffect(() => {
    const element = content.current;
    if (!element || expanded) return;

    const checkOverflow = () => {
      setCanExpand(element.scrollHeight > element.clientHeight);
    };

    checkOverflow();
    const observer = new ResizeObserver(checkOverflow);
    observer.observe(element);
    return () => observer.disconnect();
  }, [children, expanded]);

  return (
    <>
      <div ref={content} id={contentId} className={expanded ? undefined : styles.preview}>
        {children}
      </div>
      {canExpand && (
        <ExpandToggle
          contentId={contentId}
          expanded={expanded}
          onToggle={() => setExpanded((current) => !current)}
        />
      )}
    </>
  );
};

const ExpandableText = ({ text }: { text: string }) => {
  const [expanded, setExpanded] = useState(false);
  const contentId = useId();
  const preview = getTextPreview(text);
  const canExpand = preview !== text;

  return (
    <>
      <p className={styles.text} id={canExpand ? contentId : undefined}>
        {expanded ? text : preview}
      </p>
      {canExpand && (
        <ExpandToggle
          contentId={contentId}
          expanded={expanded}
          onToggle={() => setExpanded((current) => !current)}
        />
      )}
    </>
  );
};

export default ExpandableText;
