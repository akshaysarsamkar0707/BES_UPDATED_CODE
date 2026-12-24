import PdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?worker&inline";
import { pdfjs } from "react-pdf";

// Keep the worker inside the portal bundle so production hosts do not need to
// serve a separate .mjs asset with the correct JavaScript MIME type.
//
// One pdf.js worker serves every PDF on screen for the life of the page. Each
// <Document> must be given it through `options={pdfOptions}`: pdf.js never
// destroys a worker it was handed. Shared through GlobalWorkerOptions.workerPort
// instead, closing any PDF marks the worker "being destroyed" until the close
// finishes, and a PDF opened in that moment throws. Switching criteria tabs
// closes and opens many previews at once, and that error blanked the page.
export const pdfWorker = pdfjs.PDFWorker.create({ port: new PdfWorker() });

// One constant object: react-pdf reloads a document whenever `options` changes.
export const pdfOptions = { worker: pdfWorker };
