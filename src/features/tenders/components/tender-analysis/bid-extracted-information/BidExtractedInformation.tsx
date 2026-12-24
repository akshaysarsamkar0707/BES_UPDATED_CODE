import { isValidElement, type ReactNode } from "react";
import { useEffect, useMemo, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { scheduleRequest } from '@/utils/scheduleRequest';
import { validDocumentId } from '@/features/dashboard/utils/dashboard.utils';

import AppButton from "../../shared/appbutton/AppButton";
import CustomSkeleton from "../../shared/appbutton/skeleton/CustomSkeleton";
import ReusableCard from "../../shared/card/ReusableCard";
import ExpandableText, { ExpandableContent } from "../../shared/expandable-text/ExpandableText";
import Modal from "../../shared/modal/Modal";
import ItemCategoriesModal, {
  type ItemCategoryItem,
} from "../../shared/modal/ItemCategoriesModal";
import DocumentsModal from "../../shared/modal/DocumentsModal";
import { useTokenStore } from '@/store/tokenStore';
import DocumentViewerPanel from "../../mapping-criteria/document-viewer-panel/DocumentViewerPanel";
import { useBidExtractedInfoStore } from "../../../services/tender/bidExtractedInfoStore";
import { useHighLightPdfStore } from "../../../services/tender/highLightPdfStore";
import { useTenderInfoStore } from "../../../services/tender/tenderInfoStore";
import { useTenderUpdateStore } from "../../../services/tender/tenderUpdateStore";
import { showSonnerToastMassage } from "../../shared/sonner-toast-massage/toastMassageService";
import type {
  BidExtractedInfo,
  BidCriteriaItem,
  BidCriteriaSummary,
} from "../../../services/tender/bidExtractedInfoStore";
import handHiIcon from "@/assets/images/svg/hand-hi.svg";

import styles from "./BidExtractedInformation.module.scss";
import TechnicalCriteria from "../../scorecard/TechnicalCriteria";
import { useScoring } from "../../scorecard/useScoring";

type AnalysisTab =
  | "overview"
  | "prequalification"
  | "technical"
  | "commercial"
  | "additional";

interface InfoItem {
  label: string;
  value: ReactNode;
  field?: EditableBidInfoField;
  editValue?: unknown;
  timeField?: "bid_opening_datetime_string" | "bid_end_datetime_string";
  timeValue?: unknown;
  multiline?: boolean;
  onEdit?: (value: string) => void;
}

type EditableBidInfoField =
  | "work"
  | "bid_number"
  | "item_category"
  | "buyer_department"
  | "buyer_office"
  | "buyer_organisation"
  | "bid_type"
  | "issue_date"
  | "start_date"
  | "bid_opening_datetime"
  | "bid_opening_datetime_string"
  | "bid_end_datetime"
  | "bid_end_datetime_string"
  | "bid_offer_validity_days"
  | "estimated_cost"
  | "emd_required"
  | "epbg_percentage"
  | "inspection_required"
  | "inspection_type"
  | "reverse_auction_enabled"
  | "product_count"
  | "tech_spec"
  | "delivery_locations"
  | "total_quantity";

const criteriaSummaryKeys = {
  prequalification_criteria: "prequalification_summary",
  technical_criteria: "technical_summary",
  commercial_criteria: "commercial_summary",
  additional_criteria: "additional_summary",
} as const;

type CriteriaSection = keyof typeof criteriaSummaryKeys;
type SummaryKey = (typeof criteriaSummaryKeys)[CriteriaSection];
// The counts an officer can edit; total_marks and sections are computed.
type SummaryField = keyof Pick<
  BidCriteriaSummary,
  "criteria" | "supported_document" | "required_document" | "optional_document"
>;
type CriteriaField = "clause_no" | "title" | "requirement" | "page_no";
type TechnicalSpecEntry = [string, Record<string, unknown>];
type TechnicalSpecSectionKey = "technical_specifications" | "technical_catalogue";

const emptyValueLabel = "NA";

const renderValue = (value: ReactNode, loading: boolean) => {
  if (loading) {
    return <CustomSkeleton className={styles.valueSkeleton} />;
  }

  if (
    value === null ||
    value === undefined ||
    (typeof value === "string" && !value.trim()) ||
    (Array.isArray(value) && value.length === 0)
  ) {
    return emptyValueLabel;
  }

  return value;
};

const technicalSpecNameFields = new Set([
  "name",
  "item",
  "item_name",
  "product",
  "product_name",
  "category",
  "item_category",
]);

const cloneBidInfo = (info: BidExtractedInfo | null) =>
  info ? (JSON.parse(JSON.stringify(info)) as BidExtractedInfo) : null;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);

const formatEditableValue = (value: unknown) => {
  if (value === null || value === undefined) return "";
  if (isValidElement(value)) return "";
  if (Array.isArray(value)) return value.join(", ");
  if (typeof value === "object") {
    try {
      return JSON.stringify(value);
    } catch {
      return "";
    }
  }

  return String(value);
};

const formatMultilineEditableValue = (value: unknown) => {
  if (value === null || value === undefined) return "";
  if (isValidElement(value)) return "";
  if (Array.isArray(value)) {
    return value.map((item) => formatSpecificationValue(item)).join("\n");
  }
  if (isRecord(value)) return formatSpecificationValue(value);

  return String(value);
};

const BidTextarea = ({ className, value, onChange }: {
  className: string;
  value: unknown;
  onChange: (value: string) => void;
}) => {
  const [typedValue, setTypedValue] = useState<string | null>(null);

  return (
    <textarea
      className={className}
      value={typedValue ?? formatMultilineEditableValue(value)}
      onChange={(event) => {
        setTypedValue(event.target.value);
        onChange(event.target.value);
      }}
      onBlur={() => setTypedValue(null)}
    />
  );
};

const formatSpecificationLabel = (value: string) =>
  value.replace(/_/g, " ").replace(/\s+/g, " ").trim();

const formatSpecificationValue = (value: unknown): string => {
  if (value === null || value === undefined) return "";

  if (Array.isArray(value)) {
    return value
      .map((item) => formatSpecificationValue(item))
      .filter(Boolean)
      .join("\n");
  }

  if (isRecord(value)) {
    return Object.entries(value)
      .map(([key, item]) => {
        const formattedValue = formatSpecificationValue(item);

        return formattedValue
          ? `${formatSpecificationLabel(key)}: ${formattedValue}`
          : "";
      })
      .filter(Boolean)
      .join("\n");
  }

  return String(value);
};

const normalizeTechnicalSpecification = (value: unknown) => {
  if (isRecord(value)) return value;
  if (Array.isArray(value) || (value !== null && value !== undefined)) {
    return { Specification: value };
  }

  return {};
};

const getTechnicalSpecEntries = (specifications: unknown): TechnicalSpecEntry[] => {
  if (Array.isArray(specifications)) {
    return specifications.map((specification, index) => [
      `Item_${index + 1}`,
      normalizeTechnicalSpecification(specification),
    ]);
  }

  if (isRecord(specifications)) {
    return Object.entries(specifications).map(([key, specification]) => [
      key,
      normalizeTechnicalSpecification(specification),
    ]);
  }

  return [];
};

const getTechnicalSpecTitle = (
  specKey: string,
  spec: Record<string, unknown>
) => {
  const itemLabel = formatSpecificationLabel(specKey);
  const specName = formatSpecificationValue(spec.name);

  return specName || itemLabel;
};

const isTechnicalSpecNameField = (field: string) =>
  technicalSpecNameFields.has(field.trim().toLowerCase());

const devanagariDigits = "०१२३४५६७८९";

const formatDateForInput = (value: unknown) => {
  const date = String(value ?? "")
    .trim()
    .replace(/[०-९]/g, (digit) => String(devanagariDigits.indexOf(digit)));
  const isoDate = date.match(/^\d{4}-\d{2}-\d{2}(?=$|[T\s])/)?.[0];
  if (isoDate) return isoDate;

  const match = date.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})(?=$|[T\s])/);
  if (!match) return "";

  const [, day, month, year] = match;
  return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
};

const formatDateTimeForDisplay = (
  date: string | null | undefined,
  time: string | null | undefined
) => [date?.trim(), time?.trim()].filter(Boolean).join(" ");

const formatDateOnlyForStorage = (value: string, originalValue: unknown) => {
  if (!value) return "";

  const [year, month, day] = value.split("-");
  if (!year || !month || !day) return value;

  const date = `${day}/${month}/${year}`;
  return /[०-९]/.test(String(originalValue ?? ""))
    ? date.replace(/\d/g, (digit) => devanagariDigits[Number(digit)])
    : date;
};

const splitLines = (value: string) =>
  value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

const RequirementValue = ({ value, loading }: {
  value: BidCriteriaItem["requirement"];
  loading: boolean;
}) =>
  !loading && typeof value === "string" && value.trim()
    ? <ExpandableText text={value} />
    : renderValue(value, loading);

const splitProductCategoryText = (value: string, productCount = 0) => {
  const categories = value
    .replace(/(ONGC(?:\s*\(Q\d+\))?)(?=[A-Z])/g, "$1|")
    .split(/[,;\n|]+/)
    .map((category) => category.trim())
    .filter(Boolean);

  if (productCount > 1 && categories.length === 1) {
    return value
      .split(/(?=[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*\s+-\s+ONGC)/)
      .map((category) => category.trim())
      .filter(Boolean);
  }

  return categories;
};

const getProductCategories = (
  value: BidExtractedInfo["item_category"],
  productCount = 0
) => {
  if (Array.isArray(value)) return value.filter(Boolean).map(String);
  if (!value) return [];

  return splitProductCategoryText(String(value), productCount);
};

const normalizeProductCategoryName = (value: string) =>
  value
    .replace(/\(q\d+\)/gi, "")
    .replace(/\s*-\s*/g, " - ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

const getItemWiseEntries = (
  value: BidExtractedInfo["item_wise_quantity"] | BidExtractedInfo["item_wise_value"]
) => {
  if (!isRecord(value)) return [];

  const entries: Array<[string, string | number]> = [];

  Object.entries(value).forEach(([name, itemValue]) => {
    if (
      name.trim() &&
      (typeof itemValue === "string" || typeof itemValue === "number")
    ) {
      entries.push([name, itemValue]);
    }
  });

  return entries;
};

const getProductCategoryItems = (
  info: BidExtractedInfo | null | undefined
): ItemCategoryItem[] => {
  const categories = getProductCategories(
    info?.item_category,
    getProductCount(info?.product_count)
  );
  const quantityEntries = getItemWiseEntries(info?.item_wise_quantity);
  const valueEntries = getItemWiseEntries(info?.item_wise_value);
  const itemNamesByNormalizedName = new Map<string, string>();

  [...quantityEntries, ...valueEntries].forEach(([name]) => {
    const normalizedName = normalizeProductCategoryName(name);

    if (normalizedName && !itemNamesByNormalizedName.has(normalizedName)) {
      itemNamesByNormalizedName.set(normalizedName, name);
    }
  });

  if (!itemNamesByNormalizedName.size) {
    return categories.map((name) => ({ name }));
  }

  const findEntryValue = (
    entries: Array<[string, string | number]>,
    normalizedName: string
  ) =>
    entries.find(
      ([entryName]) => normalizeProductCategoryName(entryName) === normalizedName
    )?.[1];

  return Array.from(itemNamesByNormalizedName.entries()).map(
    ([normalizedName, name]) => {
    const displayName =
      categories.find(
        (category) => normalizeProductCategoryName(category) === normalizedName
      ) ?? name;

      return {
        name: displayName,
        quantity: findEntryValue(quantityEntries, normalizedName),
        value: findEntryValue(valueEntries, normalizedName),
      };
    }
  );
};

const getProductCount = (value: BidExtractedInfo["product_count"]) => {
  const count = Number(value);

  return Number.isFinite(count) && count > 0 ? count : 0;
};

const BidExtractedInformation = () => {
  const [activeTab, setActiveTab] = useState<AnalysisTab>("overview");
  const [activeSpecIndex, setActiveSpecIndex] = useState(0);
  const [showCategoriesModal, setShowCategoriesModal] = useState(false);
  const [showDocumentsModal, setShowDocumentsModal] = useState(false);
  const [showTenderPdfModal, setShowTenderPdfModal] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [showMarkingScheme, setShowMarkingScheme] = useState(false);
  const [schemeEditing, setSchemeEditing] = useState(false);
  const [draftInfo, setDraftInfo] = useState<BidExtractedInfo | null>(null);
  const [showReviewPrompt, setShowReviewPrompt] = useState(true);
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const accessToken = useTokenStore((state) => state.accessToken);
  const tenderHeader = useTenderInfoStore((state) => state.tenderHeader);
  const {
    bidExtractedInfo,
    loading,
    error,
    fetchBidExtractedInfo,
    setBidExtractedInfo,
    resetBidExtractedInfo,
  } =
    useBidExtractedInfoStore();
  const tenderPdfUrl = useHighLightPdfStore((state) => state.documentUrl);
  const tenderPdfContentType = useHighLightPdfStore((state) => state.contentType);
  const tenderPdfLoading = useHighLightPdfStore((state) => state.loading);
  const tenderPdfError = useHighLightPdfStore((state) => state.error);
  const fetchHighLightPdf = useHighLightPdfStore(
    (state) => state.fetchHighLightPdf
  );
  const clearHighLightPdf = useHighLightPdfStore(
    (state) => state.clearHighLightPdf
  );
  const tenderDocumentId =
    searchParams.get("tenderDocumentId") ?? tenderHeader?.tenderDocumentId;
  const scoring = useScoring(
    activeTab === "technical" && showMarkingScheme && tenderDocumentId ? String(tenderDocumentId) : null
  );
  const headerMatchesTender = !tenderDocumentId || String(tenderHeader?.tenderDocumentId) === String(tenderDocumentId);
  const extractedDocumentId =
    validDocumentId(searchParams.get("extractedDataId")) ?? validDocumentId(searchParams.get("extractedDocumentId")) ?? (headerMatchesTender ? validDocumentId(tenderHeader?.extractedDataId) : null);
  const navigationState: unknown = location.state;
  const uploadedData = navigationState && typeof navigationState === 'object' && 'uploadedAnalysis' in navigationState
    ? navigationState.uploadedAnalysis : null;
  const uploadedInfo = uploadedData && typeof uploadedData === 'object' && !Array.isArray(uploadedData)
    ? uploadedData as BidExtractedInfo : null;

  useEffect(() => {
    resetBidExtractedInfo();
    if (!extractedDocumentId) {
      if (uploadedInfo) setBidExtractedInfo(uploadedInfo);
      return () => resetBidExtractedInfo();
    }

    const controller = new AbortController();
    scheduleRequest(controller.signal, () => { void fetchBidExtractedInfo(extractedDocumentId, accessToken); });
    return () => { controller.abort(); resetBidExtractedInfo(); };
  }, [accessToken, extractedDocumentId, fetchBidExtractedInfo, resetBidExtractedInfo, setBidExtractedInfo, uploadedInfo]);

  useEffect(() => {
    if (!isEditing) {
      setDraftInfo(cloneBidInfo(bidExtractedInfo));
    }
  }, [bidExtractedInfo, isEditing]);

  useEffect(() => {
    return () => {
      clearHighLightPdf();
    };
  }, [clearHighLightPdf]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setShowReviewPrompt(false);
    }, 3000);

    return () => window.clearTimeout(timer);
  }, []);

  const displayedInfo = isEditing ? draftInfo : bidExtractedInfo;

  const extractedCriteria = displayedInfo?.criteria;
  // Older extractions stored eligibility under technical_criteria.
  const hasSeparateTechnicalCriteria = Boolean(
    displayedInfo?.evaluation_scheme ||
    (extractedCriteria && "prequalification_criteria" in extractedCriteria) ||
    extractedCriteria?.technical_criteria?.some((row) => row.max_marks != null || row.marks_breakdown?.length)
  );
  const prequalificationSection = hasSeparateTechnicalCriteria ? "prequalification_criteria" : "technical_criteria";

  const analysisTabs: Array<{ id: AnalysisTab; label: string }> = [
    { id: "overview", label: "Tender Overview" },
    { id: "prequalification", label: "Pre-qualification Criteria" },
    { id: "technical", label: "Technical Criteria" },
    { id: "commercial", label: "Commercial Criteria" },
    { id: "additional", label: "Additional Criteria" },
  ];

  const getSummaryItems = (summary?: BidCriteriaSummary | null) => [
    { label: "Criteria", value: summary?.criteria ?? "", field: "criteria" },
    {
      label: "Supported Document",
      value: summary?.supported_document ?? "",
      field: "supported_document",
    },
    {
      label: "Required Document",
      value: summary?.required_document ?? "",
      field: "required_document",
    },
    {
      label: "Optional Document",
      value: summary?.optional_document ?? "",
      field: "optional_document",
    },
  ];

  const ClickableCount = ({
    count,
    onClick,
  }: {
    count: number | string;
    onClick: () => void;
  }) => (
    <button
      type="button"
      className={styles.clickableCount}
      onClick={onClick}
      aria-label={`Show details for ${count}`}
    >
      {count}
      <i className="pi pi-arrow-right" aria-hidden="true" />
    </button>
  );

  const specEntries = useMemo(() => {
    return getTechnicalSpecEntries(displayedInfo?.technical_specifications).filter(
      ([, specification]) =>
        Object.entries(specification).some(
          ([label, value]) =>
            !isTechnicalSpecNameField(label) &&
            Boolean(formatSpecificationValue(value).trim())
        )
    );
  }, [displayedInfo?.technical_specifications]);

  const catalogueEntries = useMemo(() => {
    return getTechnicalSpecEntries(displayedInfo?.technical_catalogue).filter(
      ([, specification]) =>
        Object.entries(specification).some(
          ([label, value]) =>
            !isTechnicalSpecNameField(label) &&
            Boolean(formatSpecificationValue(value).trim())
        )
    );
  }, [displayedInfo?.technical_catalogue]);

  const technicalSpecSections: Array<{
    id: TechnicalSpecSectionKey;
    label: string;
    entries: TechnicalSpecEntry[];
  }> = [
    {
      id: "technical_specifications",
      label: "Technical Specifications",
      entries: specEntries,
    },
    {
      id: "technical_catalogue",
      label: "Technical Catalogue",
      entries: catalogueEntries,
    },
  ];
  const [activeSpecSection, setActiveSpecSection] =
    useState<TechnicalSpecSectionKey>("technical_specifications");
  const availableTechnicalSpecSections = technicalSpecSections.filter(
    (section) => section.entries.length > 0
  );
  const activeSpecSectionData =
    availableTechnicalSpecSections.find(
      (section) => section.id === activeSpecSection
    ) ?? availableTechnicalSpecSections[0];
  const activeSpecEntries = activeSpecSectionData?.entries ?? [];

  useEffect(() => {
    if (!activeSpecEntries.length) {
      setActiveSpecIndex(0);
      return;
    }

    if (activeSpecIndex > activeSpecEntries.length - 1) {
      setActiveSpecIndex(activeSpecEntries.length - 1);
    }
  }, [activeSpecEntries.length, activeSpecIndex]);
  const activeSpec = activeSpecEntries[activeSpecIndex];
  const activeSpecRows = Object.entries(activeSpec?.[1] ?? {}).filter(
    ([label, value]) =>
      !isTechnicalSpecNameField(label) &&
      Boolean(formatSpecificationValue(value).trim())
  );
  const productCategories = getProductCategoryItems(displayedInfo);
  const productCount =
    productCategories.length || getProductCount(displayedInfo?.product_count);

  const updateDraftField = (field: EditableBidInfoField, value: string) => {
    setDraftInfo((previous) => {
      if (!previous) return previous;

      return {
        ...previous,
        [field]:
          field === "item_category"
            ? value
                .split(",")
                .map((category) => category.trim())
                .filter(Boolean)
            : value,
      };
    });
  };

  const updateDraftAdditionalDocumentCount = (value: string) => {
    setDraftInfo((previous) => {
      if (!previous) return previous;

      return {
        ...previous,
        additional_specification_documents: {
          ...(previous.additional_specification_documents ?? {}),
          count: value,
        },
      };
    });
  };

  const updateDraftTechnicalSpec = (
    sectionKey: TechnicalSpecSectionKey,
    specKey: string,
    field: string,
    value: string,
    currentValue?: unknown
  ) => {
    setDraftInfo((previous) => {
      if (!previous) return previous;

      const previousSpecifications = isRecord(previous[sectionKey])
        ? previous[sectionKey]
        : {};
      const previousSpecification = normalizeTechnicalSpecification(
        previousSpecifications[specKey]
      );

      return {
        ...previous,
        [sectionKey]: {
          ...previousSpecifications,
          [specKey]: {
            ...previousSpecification,
            [field]: Array.isArray(currentValue) ? splitLines(value) : value,
          },
        },
      };
    });
  };

  const updateDraftSummary = (
    summaryKey: SummaryKey,
    field: SummaryField,
    value: string
  ) => {
    setDraftInfo((previous) => {
      if (!previous) return previous;

      const criteria = previous.criteria ?? {};
      const nextSummary = {
        ...(previous[summaryKey] ?? criteria[summaryKey] ?? {}),
        [field]: value,
      };

      return {
        ...previous,
        [summaryKey]: nextSummary,
        criteria: {
          ...criteria,
          [summaryKey]: nextSummary,
        },
      };
    });
  };

  const updateDraftCriteriaField = (
    section: CriteriaSection,
    index: number,
    field: CriteriaField,
    value: string
  ) => {
    setDraftInfo((previous) => {
      if (!previous) return previous;

      const criteria = previous.criteria ?? {};
      const rows = [...(criteria[section] ?? [])];
      rows[index] = { ...(rows[index] ?? {}), [field]: value };

      return {
        ...previous,
        criteria: {
          ...criteria,
          [section]: rows,
        },
      };
    });
  };

  const updateDraftCriteriaDocuments = (
    section: CriteriaSection,
    index: number,
    value: string
  ) => {
    setDraftInfo((previous) => {
      if (!previous) return previous;

      const criteria = previous.criteria ?? {};
      const rows = [...(criteria[section] ?? [])];
      const row = rows[index] ?? {};
      const existingDocuments = row.Documents ?? [];
      const nextDocuments = splitLines(value).map((documentName, documentIndex) => ({
        ...(existingDocuments[documentIndex] ?? {}),
        document_name: documentName,
      }));

      rows[index] = { ...row, Documents: nextDocuments };

      return {
        ...previous,
        criteria: {
          ...criteria,
          [section]: rows,
        },
      };
    });
  };

  const updateDraftCriteriaAlternates = (
    section: CriteriaSection,
    index: number,
    value: string
  ) => {
    setDraftInfo((previous) => {
      if (!previous) return previous;

      const criteria = previous.criteria ?? {};
      const rows = [...(criteria[section] ?? [])];
      const row = rows[index] ?? {};
      const documents = [...(row.Documents ?? [{}])];

      documents[0] = {
        ...(documents[0] ?? {}),
        alternate_documents: splitLines(value),
      };
      rows[index] = { ...row, Documents: documents };

      return {
        ...previous,
        criteria: {
          ...criteria,
          [section]: rows,
        },
      };
    });
  };

  const addCriteriaRow = (section: CriteriaSection) => {
    setDraftInfo((previous) => {
      if (!previous) return previous;

      const criteria = previous.criteria ?? {};
      const rows = [...(criteria[section] ?? [])];
      const summaryKey = criteriaSummaryKeys[section];
      const nextRows: BidCriteriaItem[] = [
        ...rows,
        {
          clause_no: String(rows.length + 1),
          title: "",
          requirement: "",
          Documents: [
            {
              document_name: "",
              alternate_documents: [],
            },
          ],
          page_no: "",
        },
      ];
      const nextSummary = {
        ...(previous[summaryKey] ?? criteria[summaryKey] ?? {}),
        criteria: nextRows.length,
      };

      return {
        ...previous,
        [summaryKey]: nextSummary,
        criteria: {
          ...criteria,
          [section]: nextRows,
          [summaryKey]: nextSummary,
        },
      };
    });
  };

  const removeCriteriaRow = (section: CriteriaSection, index: number) => {
    const removeFromInfo = (info: BidExtractedInfo | null) => {
      if (!info) return info;

      const criteria = info.criteria ?? {};
      const rows = [...(criteria[section] ?? [])];
      rows.splice(index, 1);

      const summaryKey = criteriaSummaryKeys[section];
      const nextSummary = {
        ...(info[summaryKey] ?? criteria[summaryKey] ?? {}),
        criteria: rows.length,
      };

      return {
        ...info,
        [summaryKey]: nextSummary,
        criteria: {
          ...criteria,
          [section]: rows,
          [summaryKey]: nextSummary,
        },
      };
    };

    if (isEditing) {
      setDraftInfo((previous) => removeFromInfo(previous));
      return;
    }

    const updatedInfo = removeFromInfo(bidExtractedInfo);

    setBidExtractedInfo(updatedInfo);
    void persistExtractedInfo(updatedInfo);
  };

  // Review edits are stored on the server straight away, so a refresh or a
  // closed tab does not lose them.
  const persistExtractedInfo = async (info: BidExtractedInfo | null) => {
    const extractedDataId =
      searchParams.get("extractedDataId") ?? extractedDocumentId;

    if (!info || !tenderDocumentId || !extractedDataId) return false;

    try {
      await useTenderUpdateStore.getState().updateExtractedData(
        {
          extractedDataId,
          tendorDocumentId: tenderDocumentId,
          extractedFile: info,
        },
        accessToken
      );

      return true;
    } catch (error) {
      showSonnerToastMassage(
        "error",
        error instanceof Error ? error.message : "Failed to save changes"
      );

      return false;
    }
  };

  const handleSaveClick = async () => {
    if (draftInfo) {
      // Stay in edit mode if the save fails, so nothing typed is lost.
      if (!(await persistExtractedInfo(draftInfo))) return;

      setBidExtractedInfo(draftInfo);
    }

    setIsEditing(false);
  };

  const handleCancelClick = () => {
    setDraftInfo(cloneBidInfo(bidExtractedInfo));
    setIsEditing(false);
  };

  const handleOpenTenderPdf = () => {
    if (!tenderDocumentId) return;

    setShowTenderPdfModal(true);
    fetchHighLightPdf(tenderDocumentId, accessToken);
  };

  const handleCloseTenderPdf = () => {
    setShowTenderPdfModal(false);
    clearHighLightPdf();
  };

  const renderEditControl = (
    value: unknown,
    onChange: (value: string) => void,
    multiline = false,
    compact = false,
    inputType: "text" | "date" = "text"
  ) => {
    const className = compact
      ? styles.compactFieldInput
      : multiline
        ? styles.fieldTextarea
        : inputType === "date"
          ? styles.dateFieldInput
          : styles.fieldInput;

    if (multiline) {
      return <BidTextarea className={className} value={value} onChange={onChange} />;
    }

    const normalizedValue =
      inputType === "date"
        ? formatDateForInput(value)
        : formatEditableValue(value);

    return (
      <input
        type={inputType}
        className={className}
        value={normalizedValue}
        onChange={(event) => {
          const nextValue =
            inputType === "date"
              ? formatDateOnlyForStorage(event.target.value, value)
              : event.target.value;

          onChange(nextValue);
        }}
      />
    );
  };

  const renderEditableInfoValue = (item: InfoItem) => {
    if (!isEditing || (!item.field && !item.onEdit)) {
      return renderValue(item.value, loading);
    }

    const { timeField } = item;
    if (timeField) {
      return (
        <div className={styles.dateTimeEditor}>
          <label className={styles.dateTimeControl}>
            <span>Date</span>
            {renderEditControl(
              item.editValue ?? item.value,
              (value) => {
                if (item.field) updateDraftField(item.field, value);
              },
              false,
              false,
              "date"
            )}
          </label>
          <label className={styles.dateTimeControl}>
            <span>Time</span>
            <input
              type="text"
              className={styles.fieldInput}
              aria-label={`${item.label} time`}
              placeholder="HH:MM:SS"
              value={formatEditableValue(item.timeValue)}
              onChange={(event) => updateDraftField(timeField, event.target.value)}
            />
          </label>
        </div>
      );
    }

    const isDateOnlyField =
      item.field === "issue_date" || item.field === "start_date";

    return renderEditControl(
      item.editValue ?? item.value,
      (value) => {
        if (item.onEdit) {
          item.onEdit(value);
          return;
        }

        if (item.field) {
          updateDraftField(item.field, value);
        }
      },
      item.multiline,
      false,
      isDateOnlyField ? "date" : "text"
    );
  };

  const tenderItems: InfoItem[] = [
    {
      label: "Work",
      value: displayedInfo?.work,
      field: "work",
      multiline: true,
    },
    {
      label: "Tender Number",
      value: displayedInfo?.bid_number,
      field: "bid_number",
    },
    
    {
      label: "Department",
      value: displayedInfo?.buyer_department,
      field: "buyer_department",
    },
    {
      label: "Office Name",
      value: displayedInfo?.buyer_office,
      field: "buyer_office",
    },
    { label: "Tender Type", value: displayedInfo?.bid_type, field: "bid_type" },
    
  ];
  const importantDates: InfoItem[] = [
    {
      label: "Tender Issue Date",
      value: displayedInfo?.issue_date,
      field: "issue_date",
    },
    {
      label: "Tender Start Date",
      value: displayedInfo?.start_date,
      field: "start_date",
    },
    {
      label: "Tender End Date",
      value: formatDateTimeForDisplay(
        displayedInfo?.bid_end_datetime,
        displayedInfo?.bid_end_datetime_string
      ),
      field: "bid_end_datetime",
      editValue: displayedInfo?.bid_end_datetime,
      timeField: "bid_end_datetime_string",
      timeValue: displayedInfo?.bid_end_datetime_string,
    },
    {
      label: "Tender Opening Date",
      value: formatDateTimeForDisplay(
        displayedInfo?.bid_opening_datetime,
        displayedInfo?.bid_opening_datetime_string
      ),
      field: "bid_opening_datetime",
      editValue: displayedInfo?.bid_opening_datetime,
      timeField: "bid_opening_datetime_string",
      timeValue: displayedInfo?.bid_opening_datetime_string,
    },
    {
      label: "Tender Offer Validity (Days)",
      value: displayedInfo?.bid_offer_validity_days,
      field: "bid_offer_validity_days",
    },
  ];
  const financialSummary: InfoItem[] = [
    {
      label: "Estimated Value",
      value: displayedInfo?.estimated_cost,
      field: "estimated_cost",
    },
    {
      label: "EMD % / Amount ",
      value: displayedInfo?.emd_amount_inr,
      field: "emd_required",
    },
    {
      label: "EPBG % ",
      value: displayedInfo?.epbg_percentage,
      field: "epbg_percentage",
    },
    {
      label: "Type of Inspection",
      value: displayedInfo?.inspection_type,
      field: "inspection_type",
    },
    {
      label: "Reverse Auction",
      value: displayedInfo?.reverse_auction_enabled,
      field: "reverse_auction_enabled",
    },
  ];
  const technicalSummary: InfoItem[] = [
    {
      label: "Products",
      value: productCount ? (
        <ClickableCount
          count={productCount}
          onClick={() => setShowCategoriesModal(true)}
        />
      ) : (
        displayedInfo?.product_count
      ),
      field: "product_count",
      editValue: productCount,
    },
    {
      label: "Technical Specifications",
      value: displayedInfo?.tech_spec,
      field: "tech_spec",
      multiline: true,
    },
    {
      label: "Additional Specification Documents",
      value: displayedInfo?.additional_specification_documents?.count ? (
        <ClickableCount
          count={displayedInfo.additional_specification_documents.count}
          onClick={() => setShowDocumentsModal(true)}
        />
      ) : (
        displayedInfo?.additional_specification_documents?.count
      ),
      editValue: displayedInfo?.additional_specification_documents?.count,
      onEdit: updateDraftAdditionalDocumentCount,
    },
    {
      label: "Delivery Locations",
      value: displayedInfo?.delivery_locations,
      field: "delivery_locations",
    },
    {
      label: "Total Quantity",
      value: displayedInfo?.total_quantity,
      field: "total_quantity",
    },
  ];

  const renderInfoGrid = (items: InfoItem[], className = "") => (
    <div className={`${styles.infoGrid} ${className}`}>
      {items.map((item) => (
        <div className={styles.infoItem} key={item.label}>
          <span>{item.label}</span>
          <strong className={isEditing && item.field ? styles.editableValue : ""}>
            {renderEditableInfoValue(item)}
          </strong>
        </div>
      ))}
    </div>
  );

  const renderCriteriaTable = (
    section: CriteriaSection,
    title: string,
    description: string | null,
    info = displayedInfo
  ) => {
    const rows = info?.criteria?.[section] ?? [];
    const summaryKey = criteriaSummaryKeys[section];
    const summary = info?.[summaryKey] ?? info?.criteria?.[summaryKey];
    const isTechnical = activeTab === "technical";
    const evaluation = isTechnical ? info?.evaluation_scheme : null;
    const showMarks = rows.some((row) => row.max_marks != null || row.marks_breakdown?.length);
    const showMaxMarks = showMarks && section !== "commercial_criteria";
    const evaluationFields = [
      { key: "selection_method", label: "Method of selection", value: evaluation?.selection_method },
      { key: "minimum_technical_score", label: "Qualifying score", value: evaluation?.minimum_technical_score },
      { key: "total_technical_marks", label: "Total marks", value: evaluation?.total_technical_marks },
      { key: "technical_weightage", label: "Technical weightage", value: evaluation?.technical_weightage },
      { key: "financial_weightage", label: "Financial weightage", value: evaluation?.financial_weightage },
    ].filter(({ value }) => value != null && value !== "");
    const criteriaColumnCount = 6 + Number(showMarks) + Number(showMaxMarks);
    const editable = isEditing && !isTechnical;
    const responsive = isTechnical || activeTab === "commercial";
    const tableClassName = [styles.criteriaTable, showMarks && styles.criteriaTableWithMarks,
      responsive && styles.responsiveCriteriaTable].filter(Boolean).join(" ");
    const renderCriteriaValue = (value: string | null | undefined) =>
      isTechnical && !loading && typeof value === "string" && value.trim()
        ? <ExpandableContent>{value}</ExpandableContent>
        : renderValue(value, loading);

    return (
      <section className={responsive ? `${styles.criteriaPanel} ${styles.responsiveCriteriaPanel}` : styles.criteriaPanel}>
        {isTechnical && <h3 className={styles.technicalCriteriaTitle}>Technical Criteria</h3>}
        <div className={isTechnical ? `${styles.criteriaHeader} ${styles.technicalCriteriaHeader}` : styles.criteriaHeader}>
          {isTechnical ? (
            evaluationFields.length > 0 && (
              <section className={styles.evaluationCard} aria-label="Evaluation scheme">
                <dl>
                  {evaluationFields.map(({ key, label, value }) => (
                    <div key={key} className={key === "selection_method" ? styles.evaluationMethod : styles.evaluationMetric}>
                      <dt>{label}</dt>
                      <dd>{value}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            )
          ) : (
            <div className={styles.criteriaTitleBlock}>
              {description && (
                <>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </>
              )}
              {summary?.total_marks != null && showMarks && <p>Total marks · {summary.total_marks}</p>}
            </div>
          )}

          <div className={styles.summaryBox} role="group" aria-label="Criteria and document counts">
            {getSummaryItems(summary).map((item) => (
              <div key={item.label}>
                <strong>
                  {editable
                    ? renderEditControl(
                        item.value,
                        (value) => updateDraftSummary(
                          summaryKey,
                          item.field as SummaryField,
                          value
                        ),
                        false,
                        true
                      )
                    : renderValue(item.value, loading)}
                </strong>
                <span>{item.label}</span>
              </div>
            ))}
          </div>
        </div>

        <div className={responsive ? `${styles.tableWrap} ${styles.responsiveCriteriaWrap}` : styles.tableWrap}>
          <table
            className={tableClassName}
            aria-label={title}
            role="table"
          >
            <thead role="rowgroup">
              <tr role="row">
                <th scope="col" role="columnheader">Clause</th>
                <th scope="col" role="columnheader">{title}</th>
                <th scope="col" role="columnheader">Requirement</th>
                {showMarks && <th scope="col" role="columnheader">Marking rules</th>}
                {showMaxMarks && <th scope="col" role="columnheader" className={styles.maxMarksColumn}>Max marks</th>}
                <th scope="col" role="columnheader">Required Document</th>
                <th scope="col" role="columnheader">Optional</th>
                <th scope="col" role="columnheader">Page No.</th>
              </tr>
            </thead>
            <tbody role="rowgroup">
              {rows.length ? (
                rows.map((row, index) => {
                  const bands = row.marks_breakdown ?? [];
                  const requiredDocuments = row.Documents?.map((document) => document.document_name).filter(Boolean).join("\n");
                  const optionalDocuments = row.Documents?.flatMap((document) => document.alternate_documents ?? []).filter(Boolean).join("\n");
                  const markingRules = bands.map((band, bandIndex) => (
                    <div key={bandIndex}>
                      {band.group && band.group !== bands[bandIndex - 1]?.group && (
                        <div><strong>{band.group}</strong></div>
                      )}
                      {band.condition}{band.marks != null && `${band.condition ? " → " : ""}${band.marks}`}
                    </div>
                  ));

                  return (
                    <tr key={`${section}-${index}`} role="row">
                      <td data-label="Clause" role="cell">
                        {editable
                          ? renderEditControl(row.clause_no, (value) =>
                              updateDraftCriteriaField(
                                section,
                                index,
                                "clause_no",
                                value
                              )
                            )
                          : renderValue(row.clause_no, loading)}
                      </td>
                      <td data-label="Criterion" role="cell">
                        <div className={styles.criterionTitle}>
                          {editable
                            ? renderEditControl(row.title, (value) =>
                                updateDraftCriteriaField(
                                  section,
                                  index,
                                  "title",
                                  value
                                )
                              )
                            : renderCriteriaValue(row.title)}
                        </div>
                        {/* Hidden for now: section name and marks under the criterion, e.g. "TE1 Financial Evaluation · 20 marks".
                        {row.section && (
                          <span className={styles.criteriaSection}>
                            {row.section}
                            {row.section_max_marks != null && ` · ${row.section_max_marks} marks`}
                            {row.section_weightage != null && ` · ${row.section_weightage}%`}
                          </span>
                        )}
                        */}
                      </td>
                      <td data-label="Requirement" role="cell">
                        {editable
                          ? renderEditControl(
                              row.requirement,
                              (value) =>
                                updateDraftCriteriaField(
                                  section,
                                  index,
                                  "requirement",
                                  value
                                ),
                              true
                            )
                          : isTechnical
                            ? renderCriteriaValue(row.requirement)
                            : <RequirementValue value={row.requirement} loading={loading} />}
                      </td>
                      {showMarks && (
                        <td data-label="Marking rules" role="cell">
                          {bands.length === 0
                            ? renderValue(null, loading)
                            : isTechnical || section === "commercial_criteria"
                              ? <ExpandableContent>{markingRules}</ExpandableContent>
                              : markingRules}
                        </td>
                      )}
                      {showMaxMarks && <td data-label="Max marks" role="cell">{renderValue(row.max_marks, loading)}</td>}
                      <td data-label="Required Document" role="cell">
                        {editable
                          ? renderEditControl(requiredDocuments, (value) =>
                              updateDraftCriteriaDocuments(section, index, value), true)
                          : renderCriteriaValue(requiredDocuments)}
                      </td>
                      <td data-label="Optional" role="cell">
                        {editable
                          ? renderEditControl(optionalDocuments, (value) =>
                              updateDraftCriteriaAlternates(section, index, value), true)
                          : renderCriteriaValue(optionalDocuments)}
                      </td>
                      <td data-label="Page No." role="cell">
                        <div className={styles.pageCellActions}>
                          {editable
                            ? renderEditControl(row.page_no, (value) =>
                                updateDraftCriteriaField(
                                  section,
                                  index,
                                  "page_no",
                                  value
                                )
                              )
                            : renderValue(
                                row.page_no ? <span>P.{row.page_no}</span> : null,
                                loading
                              )}
                          {editable && (
                            <button
                              type="button"
                              className={styles.deleteCriteriaButton}
                              aria-label={`Delete ${row.title ?? "criteria"} row`}
                              onClick={() => removeCriteriaRow(section, index)}
                            >
                              <i className="pi pi-trash" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr role="row">
                  <td colSpan={criteriaColumnCount} className={styles.emptyCell} role="cell">
                    {renderValue(null, loading)}
                  </td>
                </tr>
              )}
              {editable && (
                <tr role="row">
                  <td colSpan={criteriaColumnCount} className={styles.addCriteriaCell} role="cell">
                    <button
                      type="button"
                      className={styles.addCriteriaButton}
                      onClick={() => addCriteriaRow(section)}
                    >
                      <i className="pi pi-plus" aria-hidden="true" />
                      <span>Add Criteria</span>
                    </button>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    );
  };

  return (
    <section className={styles.bidExtractedInfo} aria-labelledby="bid-analysis-title">
      <div className={styles.headerRow}>
        <h2 id="bid-analysis-title">Tender Analysis</h2>
      </div>

      {showReviewPrompt && (
        <div className={styles.reviewPrompt} aria-live="polite">
          <span>Please Review Your Tender Analysis !</span>
          <img src={handHiIcon} alt="" aria-hidden="true" />
        </div>
      )}

      <div className={styles.tabs} role="tablist" aria-label="Tender analysis tabs">
        <div className={styles.tabList}>
          {analysisTabs.map((tab) => (
            <button
              className={`${styles.tabButton} ${
                activeTab === tab.id ? styles.activeTab : ""
              }`}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              key={tab.id}
              onClick={() => {
                setSchemeEditing(false);
                setShowMarkingScheme(false);
                setActiveTab(tab.id);
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className={styles.headerActions}>
          <AppButton
            type="button"
            className={styles.textButton}
            label="Open document"
            disabled={!tenderDocumentId || tenderPdfLoading}
            loading={tenderPdfLoading}
            onClick={handleOpenTenderPdf}
          />
          {/* Bidders are marked only once the marking scheme is checked and locked here. */}
          {activeTab !== "technical" && isEditing && (
            <>
              <AppButton
                type="button"
                className={`${styles.iconButton} ${styles.saveButton}`}
                ariaLabel="Save bid analysis edits"
                icon={<i className="pi pi-check" aria-hidden="true" />}
                onClick={handleSaveClick}
              />
              <AppButton
                type="button"
                className={`${styles.iconButton} ${styles.cancelButton}`}
                ariaLabel="Cancel bid analysis edits"
                icon={<i className="pi pi-times" aria-hidden="true" />}
                onClick={handleCancelClick}
              />
            </>
          )}
        </div>
      </div>

      <div className={styles.tabContent}>
      {error && <p className={styles.errorText}>{error}</p>}

      {activeTab === "overview" && (
        <div className={styles.overviewPanel}>
          <ReusableCard className={styles.tenderSummaryCard}>
            {renderInfoGrid(tenderItems, styles.tenderGrid)}
          </ReusableCard>

          <ReusableCard className={styles.summaryCard}>
            <div className={styles.summarySection}>
              <h3>Important Dates</h3>
              {renderInfoGrid(importantDates, styles.importantDatesGrid)}
            </div>

            <div className={styles.summarySection}>
              <h3>Financial Summary</h3>
              {renderInfoGrid(financialSummary, styles.financialSummaryGrid)}
            </div>

            <div className={styles.summarySection}>
              <h3>Technical Summary</h3>
              {renderInfoGrid(technicalSummary, styles.technicalSummaryGrid)}
            </div>
          </ReusableCard>

          {availableTechnicalSpecSections.length > 0 && (
            <section className={styles.specSection}>
              <div
                className={styles.specGroupTabs}
                role="tablist"
                aria-label="Technical specification sources"
              >
                {availableTechnicalSpecSections.map((section) => (
                  <button
                    className={`${styles.specGroupButton} ${
                      activeSpecSectionData?.id === section.id
                        ? styles.activeSpecGroupButton
                        : ""
                    }`}
                    type="button"
                    role="tab"
                    aria-selected={activeSpecSectionData?.id === section.id}
                    key={section.id}
                    onClick={() => {
                      setActiveSpecSection(section.id);
                      setActiveSpecIndex(0);
                    }}
                  >
                    <span>{section.label}</span>
                    <small>{section.entries.length.toString().padStart(2, "0")}</small>
                  </button>
                ))}
              </div>

              {activeSpecEntries.length > 0 && (
                <div className={styles.specTabs}>
                  {activeSpecEntries.map(([key, spec], index) => (
                    <button
                      className={`${styles.specTabButton} ${
                        activeSpecIndex === index ? styles.activeSpecTab : ""
                      }`}
                      type="button"
                      key={key}
                      onClick={() => setActiveSpecIndex(index)}
                    >
                      {getTechnicalSpecTitle(key, spec)}
                    </button>
                  ))}
                </div>
              )}

              <div className={styles.specTable}>
                {activeSpecRows.map(([label, value]) => (
                  <div className={styles.specRow} key={label}>
                    <strong>{formatSpecificationLabel(label)}</strong>
                    <span>
                      {isEditing && activeSpec
                        ? renderEditControl(value, (nextValue) =>
                            updateDraftTechnicalSpec(
                              activeSpecSectionData?.id ?? activeSpecSection,
                              activeSpec[0],
                              label,
                              nextValue,
                              value
                            ), true
                          )
                        : renderValue(formatSpecificationValue(value), loading)}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {activeTab === "prequalification" &&
        renderCriteriaTable(
          prequalificationSection,
          "Pre-qualification Criteria",
          "AI-extracted pre-qualification (eligibility) criteria from the bid document."
        )}

      {activeTab === "technical" && (showMarkingScheme && tenderDocumentId ? (
        <section className={styles.criteriaPanel}>
          <div className={styles.criteriaActions}>
            <button type="button" className={styles.addCriteriaButton} onClick={() => {
              setSchemeEditing(false);
              setShowMarkingScheme(false);
            }}>
              View extracted criteria
            </button>
          </div>
          <TechnicalCriteria
            tenderDocumentId={String(tenderDocumentId)}
            scoring={scoring}
            editing={schemeEditing}
            onEditingChange={setSchemeEditing}
          />
        </section>
      ) : renderCriteriaTable(
        "technical_criteria",
        "Technical Criteria",
        null,
        hasSeparateTechnicalCriteria ? displayedInfo : null
      ))}

      {activeTab === "commercial" &&
        renderCriteriaTable(
          "commercial_criteria",
          "Commercial Criteria",
          "AI-extracted commercial evaluation criteria from the bid document."
        )}

      {activeTab === "additional" &&
        renderCriteriaTable(
          "additional_criteria",
          "Additional Criteria",
          "AI-extracted additional criteria from the bid document."
        )}
      </div>

      <Modal
        isOpen={showCategoriesModal}
        title="Product Categories"
        onClose={() => setShowCategoriesModal(false)}
      >
        <ItemCategoriesModal
          categories={productCategories}
        />
      </Modal>

      <Modal
        isOpen={showDocumentsModal}
        title="Additional Specification Documents"
        onClose={() => setShowDocumentsModal(false)}
      >
        <DocumentsModal
          documents={displayedInfo?.additional_specification_documents?.links ?? []}
        />
      </Modal>

      <Modal
        isOpen={showTenderPdfModal}
        title="Uploaded Tender Document"
        className={styles.pdfModal}
        bodyClassName={styles.pdfModalBody}
        onClose={handleCloseTenderPdf}
      >
        <DocumentViewerPanel
          documentUrl={tenderPdfUrl ?? ""}
          documentName={String(tenderHeader?.bidNumber ?? "Uploaded Tender")}
          contentType={tenderPdfContentType}
          loading={tenderPdfLoading}
          error={tenderPdfError}
          showFitDocumentButton={false}
        />
      </Modal>
    </section>
  );
};

export default BidExtractedInformation;
