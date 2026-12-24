import { API_ENDPOINTS } from '@/services/api/apiEndpoints';
import { create } from "zustand";
import { http } from '@/services/api/http.service';
import { useBidderHistoryStore } from "./bidderHistoryStore";

const bidderUploadFormats = [
  {
    label: "ZIP",
    extension: ".zip",
    mimeTypes: ["application/zip", "application/x-zip-compressed", "multipart/x-zip"],
  },
  {
    label: "PDF",
    extension: ".pdf",
    // Windows reports a .pdf by what its registered reader (e.g. Adobe Acrobat) says.
    mimeTypes: [
      "application/pdf",
      "application/x-pdf",
      "application/acrobat",
      "application/vnd.pdf",
      "applications/vnd.pdf",
      "text/pdf",
      "text/x-pdf",
    ],
  },
];

export const bidderUploadAccept = bidderUploadFormats
  .flatMap(({ extension, mimeTypes }) => [extension, ...mimeTypes])
  .join(",");

export const bidderUploadFormatError = "Only PDF and ZIP files are allowed.";

export const getBidderUploadFileType = (file: File) => {
  const fileName = file.name.trim().toLowerCase();
  const mimeType = file.type.trim().toLowerCase();

  return bidderUploadFormats.find(
    (format) => fileName.endsWith(format.extension) || format.mimeTypes.includes(mimeType)
  )?.label;
};

export interface ExtractingBidder {
  id: string;
  tenderId?: string;
  vendorDocumentId?: string;
  vendorExtractedDataId?: string;
  fileName: string;
  tenderNumber: string;
  stage: string;
  activity: string;
  messages: string[];
  stageActivities: Record<string, string[]>;
  completedStages?: string[];
  stageSummaries?: Record<string, string>;
  stageElapsedByStage?: Record<string, string>;
  totalElapsed?: string;
  completed: boolean;
}

interface UploadBidderState {
  loading: boolean;
  error: string | null;
  uploadResponse: unknown;
  extractingBidders: ExtractingBidder[];
  uploadBidder: (
    files: File[],
    tenderId: string | number,
    token?: string | null,
    tenderNumber?: string
  ) => Promise<void>;
}

// Progress cards live only as long as the page: after a reload there is no stream
// behind them, so the server's bidder list (vendorUploadStatus) is what shows
// work that is still running.
if (typeof window !== "undefined") {
  window.sessionStorage.removeItem("bidder_extracting_cards");
}

// Warn before leaving only while a file is still being sent to the server. Once
// the server has the file, closing or refreshing the page does not affect it.
let filesInTransfer = 0;

const warnBeforeUnload = (event: BeforeUnloadEvent) => {
  event.preventDefault();
  event.returnValue = "";
};

const trackTransfer = (change: 1 | -1) => {
  filesInTransfer += change;

  if (filesInTransfer > 0) {
    window.addEventListener("beforeunload", warnBeforeUnload);
  } else {
    window.removeEventListener("beforeunload", warnBeforeUnload);
  }
};

// What the finished stream says about the file(s) that were sent.
const getStreamOutcome = (result: unknown) => {
  const text = typeof result === "string" ? result : "";

  return {
    completed: /^event:\s*fileCompleted\s*$/m.test(text),
    failed: /^event:\s*fileFailed\s*$/m.test(text),
    // A ZIP that could not be opened reports only a plain "error" event.
    rejected: /^event:\s*error\s*$/m.test(text),
    reason: text.match(/"error":"((?:[^"\\]|\\.)*)"/)?.[1],
  };
};

let nextUploadId = 0;
let activeUploadBatches = 0;

const normalizeProgressText = (value: string) =>
  value.toLowerCase().replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();

interface StreamProgress {
  stage: string | null;
  activity: string | null;
  completed: boolean;
  stageCompleted: boolean;
  stageElapsed?: string | null;
  totalElapsed?: string | null;
  stageTimes?: Record<string, string> | null;
  vendorDocumentId?: string | null;
  vendorExtractedDataId?: string | null;
  uploadFinished?: "COMPLETED" | "FAILED";
}

const parseProgressPayload = (data: string, eventName = ""): StreamProgress | null => {
  const payload = data.trim();

  if (!payload) return null;

  const event = normalizeProgressText(eventName);
  const getIdProgress = () => {
    if (event === "vendordocumentid") {
      return {
        stage: null,
        activity: null,
        completed: false,
        stageCompleted: false,
        vendorDocumentId: payload,
        vendorExtractedDataId: null,
      };
    }

    if (event === "vendorextracteddataid") {
      return {
        stage: null,
        activity: null,
        completed: false,
        stageCompleted: false,
        vendorDocumentId: null,
        vendorExtractedDataId: payload,
      };
    }

    return null;
  };

  try {
    const parsedValue = JSON.parse(payload) as unknown;

    if (
      !parsedValue ||
      typeof parsedValue !== "object" ||
      Array.isArray(parsedValue)
    ) {
      return getIdProgress();
    }

    const parsedData = parsedValue as {
      stage?: unknown;
      activity?: unknown;
      message?: unknown;
      status?: unknown;
      stage_elapsed?: unknown;
      total_elapsed?: unknown;
      stage_times?: unknown;
      vendorDocumentId?: unknown;
      vendorExtractedDataId?: unknown;
    };
    const stage =
      typeof parsedData.stage === "string" && parsedData.stage.trim()
        ? parsedData.stage
        : null;
    const activity =
      typeof parsedData.activity === "string" && parsedData.activity.trim()
        ? parsedData.activity
        : typeof parsedData.message === "string" && parsedData.message.trim()
          ? parsedData.message
        : null;
    const status =
      typeof parsedData.status === "string"
        ? normalizeProgressText(parsedData.status)
        : "";
    const uploadFinished = event === "upload finished"
      ? status === "completed" ? "COMPLETED" : status === "failed" ? "FAILED" : undefined
      : undefined;
    const stageCompleted =
      event === "stage completed" || status === "stage completed";
    const stageElapsed =
      typeof parsedData.stage_elapsed === "string"
        ? parsedData.stage_elapsed
        : null;
    const totalElapsed =
      typeof parsedData.total_elapsed === "string"
        ? parsedData.total_elapsed
        : null;
    const stageTimes =
      parsedData.stage_times &&
      typeof parsedData.stage_times === "object" &&
      !Array.isArray(parsedData.stage_times)
        ? Object.fromEntries(
            Object.entries(parsedData.stage_times).filter(
              (entry): entry is [string, string] => typeof entry[1] === "string"
            )
          )
        : null;
    const completed =
      !stageCompleted &&
      (event === "complete" ||
        event === "completed" ||
        status === "complete" ||
        status === "completed" ||
        status === "success");

    const vendorDocumentId =
      typeof parsedData.vendorDocumentId === "string" ||
      typeof parsedData.vendorDocumentId === "number"
        ? String(parsedData.vendorDocumentId)
        : null;
    const vendorExtractedDataId =
      typeof parsedData.vendorExtractedDataId === "string" ||
      typeof parsedData.vendorExtractedDataId === "number"
        ? String(parsedData.vendorExtractedDataId)
        : null;

    return stage || activity || completed || stageCompleted || stageElapsed || totalElapsed || stageTimes || vendorDocumentId || vendorExtractedDataId || uploadFinished
      ? { stage, activity, completed, stageCompleted, stageElapsed, totalElapsed, stageTimes, vendorDocumentId, vendorExtractedDataId, uploadFinished }
      : null;
  } catch {
    return getIdProgress();
  }
};

const getEventProgress = (eventText: string) => {
  const lines = eventText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const dataPayloads = lines
    .filter((line) => line.startsWith("data:"))
    .map((line) => line.replace(/^data:\s*/, ""));
  const eventName =
    lines
      .find((line) => line.startsWith("event:"))
      ?.replace(/^event:\s*/, "") ?? "";
  const payloads = dataPayloads.length
    ? dataPayloads
    : lines.filter((line) => line.startsWith("{") && line.endsWith("}"));

  for (let index = payloads.length - 1; index >= 0; index -= 1) {
    const progress = parseProgressPayload(payloads[index], eventName);

    if (progress) return progress;
  }

  return null;
};

export const readEventStream = async (
  response: Response,
  onProgressChange: (progress: StreamProgress) => void,
  collectResult = true
) => {
  const reader = response.body?.getReader();

  if (!reader) {
    return response.text();
  }

  const decoder = new TextDecoder();
  let buffer = "";
  let streamText = "";
  let latestStage: string | null = null;

  const emitProgress = (progress: StreamProgress) => {
    if (progress.stage) {
      latestStage = progress.stage;
    }

    onProgressChange({
      ...progress,
      stage: progress.stage ?? latestStage,
    });
  };

  while (true) {
    const { value, done } = await reader.read();

    if (done) break;

    const chunk = decoder.decode(value, { stream: true });
    buffer += chunk;
    if (collectResult) streamText += chunk;

    const events = buffer.split(/\r?\n\r?\n/);
    buffer = events.pop() ?? "";

    events.forEach((eventText) => {
      const progress = getEventProgress(eventText);

      if (progress) {
        emitProgress(progress);
      }
    });
  }

  if (buffer) {
    const progress = getEventProgress(buffer);

    if (progress) {
      emitProgress(progress);
    }
  }

  return streamText;
};

const readUploadResult = async (
  response: Response,
  onProgressChange: (progress: StreamProgress) => void
) => {
  const contentType = response.headers.get("content-type") ?? "";

  if (contentType.includes("application/json")) {
    return response.json();
  }

  if (contentType.includes("text/event-stream")) {
    return readEventStream(response, onProgressChange);
  }

  return response.text();
};

export const useUploadBidderStore = create<UploadBidderState>((set) => ({
  loading: false,
  error: null,
  uploadResponse: null,
  extractingBidders: [],

  uploadBidder: async (files, tenderId, token, tenderNumber = "NA") => {
    if (!files.length) return;

    if (files.some((file) => !getBidderUploadFileType(file))) {
      set({ error: bidderUploadFormatError });
      throw new Error(bidderUploadFormatError);
    }

    const newExtractingBidders = files.map((file) => ({
      id: String(++nextUploadId),
      tenderId: String(tenderId),
      fileName: file.name,
      tenderNumber,
      stage: "Reading Submitted Documents",
      activity: "Starting document processing...",
      messages: ["Starting document processing..."],
      stageActivities: {
        "Reading Submitted Documents": ["Starting document processing..."],
      },
      completedStages: [],
      stageSummaries: {},
      stageElapsedByStage: {},
      totalElapsed: "00:00.00",
      completed: false,
    }));

    activeUploadBatches += 1;
    set((state) => {
      const extractingBidders = [
        ...newExtractingBidders,
        ...state.extractingBidders,
      ];

      return {
        loading: true,
        error: null,
        extractingBidders,
      };
    });

    const failedFiles: File[] = [];
    let errorMessage = "";

    const removeCard = (uploadId: string) =>
      set((state) => ({
        extractingBidders: state.extractingBidders.filter(
          (bidder) => bidder.id !== uploadId
        ),
      }));

    const refreshBidders = () => {
      const history = useBidderHistoryStore.getState();
      if (
        history.lastFetchedTenderDocumentId === null ||
        history.lastFetchedTenderDocumentId === String(tenderId)
      ) {
        void history.fetchUploadedBiddersSummary(tenderId, token, true);
      }
    };

    // Each file is handled on its own, so one failure never affects the others.
    const results = await Promise.all(
      files.map(async (file, index) => {
        const uploadId = newExtractingBidders[index].id;
        let accepted = false;
        let inTransfer = false;

        try {
          const formData = new FormData();
          formData.append("vendorPdf", file);

          trackTransfer(1);
          inTransfer = true;

          const response = await http.postStream<Response>(
            API_ENDPOINTS.bidders.uploadBidder, formData,
            async (uploadResponse) => uploadResponse,
            { query: { tenderId: String(tenderId) }, skipGlobalLoader: true },
          );

          trackTransfer(-1);
          inTransfer = false;

          if (!response.ok) {
            throw new Error(`Bid upload failed (HTTP ${response.status}).`);
          }

          // From here on the server has the file and processes it by itself.
          accepted = true;

          const result = await readUploadResult(response, (progress) => {
            set((state) => {
              const extractingBidders = state.extractingBidders.map((bidder) => {
                if (bidder.id !== uploadId) {
                  return bidder;
                }

                const nextStage = progress.stage ?? bidder.stage;
                const nextActivity = progress.activity ?? bidder.activity;
                const latestMessage = nextActivity || nextStage;
                const currentStageActivities =
                  bidder.stageActivities[nextStage] ?? [];
                const shouldTrackActivity =
                  Boolean(latestMessage) &&
                  !progress.stageCompleted &&
                  (!progress.completed || Boolean(progress.activity));
                const currentCompletedStages = bidder.completedStages ?? [];
                const currentStageSummaries = bidder.stageSummaries ?? {};
                const nextCompletedStages =
                  progress.stageCompleted && nextStage
                    ? [
                        ...currentCompletedStages.filter(
                          (stage) => stage !== nextStage
                        ),
                        nextStage,
                      ]
                    : currentCompletedStages;
                const nextStageSummaries =
                  progress.stageCompleted && latestMessage
                    ? {
                        ...currentStageSummaries,
                        [nextStage]: latestMessage,
                      }
                    : currentStageSummaries;
                const nextStageElapsedByStage = {
                  ...(bidder.stageElapsedByStage ?? {}),
                  ...(progress.stageElapsed && nextStage
                    ? { [nextStage]: progress.stageElapsed }
                    : {}),
                  ...(progress.stageTimes ?? {}),
                };
                const nextMessages = shouldTrackActivity
                  ? [
                      latestMessage,
                      ...bidder.messages.filter(
                        (message) => message && message !== latestMessage
                      ),
                    ].filter(Boolean).slice(0, 2)
                  : bidder.messages;
                const nextStageMessages = shouldTrackActivity
                  ? [
                      ...currentStageActivities.filter(
                        (message) => message !== latestMessage
                      ),
                      latestMessage,
                    ]
                  : currentStageActivities;

                return {
                  ...bidder,
                  vendorDocumentId:
                    progress.vendorDocumentId ?? bidder.vendorDocumentId,
                  vendorExtractedDataId:
                    progress.vendorExtractedDataId ?? bidder.vendorExtractedDataId,
                  stage: nextStage,
                  activity: nextActivity,
                  completed: progress.completed || bidder.completed,
                  messages: nextMessages,
                  completedStages: nextCompletedStages,
                  stageSummaries: nextStageSummaries,
                  stageElapsedByStage: nextStageElapsedByStage,
                  totalElapsed: progress.totalElapsed ?? bidder.totalElapsed,
                  stageActivities: {
                    ...bidder.stageActivities,
                    [nextStage]: nextStageMessages,
                  },
                };
              });

              return { extractingBidders };
            });
          });

          const outcome = getStreamOutcome(result);

          if (outcome.failed || (outcome.rejected && !outcome.completed)) {
            errorMessage = outcome.reason ?? `Processing failed for ${file.name}`;
            removeCard(uploadId);

            // Offer the file again only if nothing in it was saved.
            if (!outcome.completed) failedFiles.push(file);
          } else if (!outcome.completed && typeof result === "string") {
            // The stream ended without a result; the server list has the truth.
            removeCard(uploadId);
          } else {
            set((state) => ({
              extractingBidders: state.extractingBidders.map((bidder) =>
                bidder.id === uploadId
                  ? { ...bidder, completed: true }
                  : bidder
              ),
            }));
          }

          return result;
        } catch (error) {
          if (inTransfer) trackTransfer(-1);

          removeCard(uploadId);

          // A lost connection after acceptance is not a failure: do not offer
          // the file again, or it would be processed twice.
          if (!accepted) {
            errorMessage =
              error instanceof Error ? error.message : "Failed to upload bidder";
            failedFiles.push(file);
          }

          return null;
        } finally {
          refreshBidders();
        }
      })
    );

    activeUploadBatches -= 1;
    set({
      loading: activeUploadBatches > 0,
      uploadResponse: results,
      error: errorMessage || null,
    });

    if (errorMessage) {
      throw Object.assign(new Error(errorMessage), { failedFiles });
    }
  },
}));
