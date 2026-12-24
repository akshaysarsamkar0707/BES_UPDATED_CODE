import styles from "./CriteriaClassificationPanel.module.scss";

// "marking" is the Technical tab: the AI marking against the tender's locked scheme.
// Pre-qualification is not shown here; it is reviewed on the PQ Scrutiny step.
export type CriteriaViewTab = "marking" | "commercial";

const tabs: Array<{ label: string; value: CriteriaViewTab }> = [
  { label: "Technical", value: "marking" },
  { label: "Commercial", value: "commercial" },
];

const CriteriaTabs = ({
  activeTab,
  onTabChange,
}: {
  activeTab: CriteriaViewTab;
  onTabChange: (tab: CriteriaViewTab) => void;
}) => (
  <div className={styles.criteriaTabs} role="tablist" aria-label="Criteria type">
    {tabs.map((tab) => (
      <button
        className={`${styles.criteriaTab} ${
          activeTab === tab.value ? styles.activeCriteriaTab : ""
        }`}
        type="button"
        role="tab"
        aria-selected={activeTab === tab.value}
        key={tab.value}
        onClick={() => onTabChange(tab.value)}
      >
        {tab.label}
      </button>
    ))}
  </div>
);

export default CriteriaTabs;
