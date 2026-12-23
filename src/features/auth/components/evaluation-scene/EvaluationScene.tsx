import type { CSSProperties } from "react";
import styles from "./EvaluationScene.module.scss";

const criteria = [
  {
    clause: "3.1",
    title: "GST registration",
    evidence: "Certificate, page 4",
    review: false,
    line: 112,
  },
  {
    clause: "3.2",
    title: "Average annual turnover",
    evidence: "Audited accounts, page 11",
    review: false,
    line: 166,
  },
  {
    clause: "3.4",
    title: "Similar work experience",
    evidence: "Completion letter, page 19",
    review: true,
    line: 232,
  },
  {
    clause: "4.1",
    title: "Bid security (EMD)",
    evidence: "Bank guarantee, page 2",
    review: false,
    line: 298,
  },
  {
    clause: "5.2",
    title: "Quality certification",
    evidence: "ISO 9001, page 27",
    review: false,
    line: 352,
  },
];

const textLines = [
  [78, 150],
  [94, 196],
  [130, 178],
  [148, 204],
  [184, 160],
  [202, 198],
  [214, 120],
  [250, 188],
  [268, 202],
  [280, 142],
  [316, 192],
  [334, 170],
  [370, 200],
  [388, 128],
];

const rowTop = (index: number) => 40 + index * 76;

const delay = (index: number) =>
  ({ "--delay": `${index * 0.9}s` }) as CSSProperties;

const EvaluationScene = () => (
  <svg
    className={styles["evaluation-scene"]}
    viewBox="0 0 760 430"
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="scan-beam" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#12945c" stopOpacity="0" />
        <stop offset="1" stopColor="#12945c" stopOpacity="0.2" />
      </linearGradient>
      <clipPath id="tender-page">
        <rect x="1" y="20" width="250" height="390" rx="6" />
      </clipPath>
      <linearGradient id="page-face" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#ffffff" />
        <stop offset="1" stopColor="#f6fbf8" />
      </linearGradient>
      <linearGradient id="ledger-face" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#ffffff" stopOpacity="0.96" />
        <stop offset="1" stopColor="#f7fcf9" stopOpacity="0.92" />
      </linearGradient>
    </defs>

    {/* The bid pages behind, the tender in front */}
    <rect
      className={styles["evaluation-scene__sheet"]}
      x="20"
      y="8"
      width="214"
      height="396"
      rx="6"
    />
    <rect
      className={styles["evaluation-scene__sheet"]}
      x="10"
      y="14"
      width="232"
      height="393"
      rx="6"
    />
    <rect
      className={styles["evaluation-scene__page"]}
      x="1"
      y="20"
      width="250"
      height="390"
      rx="6"
      fill="url(#page-face)"
    />
    <rect
      className={styles["evaluation-scene__ledger"]}
      x="350"
      y="20"
      width="409"
      height="390"
      rx="12"
      fill="url(#ledger-face)"
    />
    <text className={styles["evaluation-scene__caption"]} x="22" y="50">
      TENDER DOCUMENT
    </text>
    {textLines.map(([y, width]) => (
      <rect
        key={y}
        className={styles["evaluation-scene__text-line"]}
        x="22"
        y={y}
        width={width}
        height="5"
        rx="2.5"
      />
    ))}
    <g clipPath="url(#tender-page)">
      <rect
        className={styles["evaluation-scene__beam"]}
        x="1"
        y="-50"
        width="250"
        height="70"
        fill="url(#scan-beam)"
      />
    </g>

    {criteria.map((item, index) => {
      const top = rowTop(index);
      const tone = item.review
        ? styles["evaluation-scene--review"]
        : styles["evaluation-scene--met"];

      return (
        <g key={item.clause} className={tone} style={delay(index)}>
          {/* The clause as found in the tender, and its trace to the evidence */}
          <rect
            className={styles["evaluation-scene__mark"]}
            x="16"
            y={item.line - 8}
            width="220"
            height="21"
            rx="3"
          />
          <text
            className={styles["evaluation-scene__clause-on-page"]}
            x="22"
            y={item.line + 7}
          >
            Clause {item.clause}
          </text>
          <path
            className={styles["evaluation-scene__trace"]}
            pathLength="1"
            d={`M236 ${item.line + 2} C 310 ${item.line + 2}, 300 ${top + 28}, 372 ${top + 28}`}
          />
          {/* A point of light running along the trace */}
          <path
            className={styles["evaluation-scene__pulse"]}
            pathLength="1"
            d={`M236 ${item.line + 2} C 310 ${item.line + 2}, 300 ${top + 28}, 372 ${top + 28}`}
          />

          <g className={styles["evaluation-scene__result"]}>
            <line
              className={styles["evaluation-scene__rule"]}
              x1="390"
              x2="742"
              y1={top + 62}
              y2={top + 62}
            />
            <circle
              className={styles["evaluation-scene__node"]}
              cx="372"
              cy={top + 28}
              r="4"
            />
            <text
              className={styles["evaluation-scene__title"]}
              x="390"
              y={top + 24}
            >
              {item.title}
            </text>
            <text
              className={styles["evaluation-scene__evidence"]}
              x="390"
              y={top + 45}
            >
              {item.evidence}
            </text>
            <rect
              className={styles["evaluation-scene__verdict-box"]}
              x="636"
              y={top + 14}
              width="106"
              height="26"
              rx="13"
            />
            <text
              className={styles["evaluation-scene__verdict"]}
              x="689"
              y={top + 31}
            >
              {item.review ? "Your review" : "Met"}
            </text>
          </g>
        </g>
      );
    })}
  </svg>
);

export default EvaluationScene;
