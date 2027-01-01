import { useRef, useState } from "react";
import axios from "axios";
import {
  CheckCircle2,
  Download,
  Eye,
  FileSpreadsheet,
  Layers,
  Loader2,
  QrCode as QrIcon,
  Save,
  Trash2,
  X,
} from "lucide-react";
import JSZip from "jszip";
import { useAuth } from "@/hook/useAuth";
import { apiClient } from "@/services/apiClient";
import { getApiErrorMessage } from "@/lib/apiError";
import { readSpreadsheetTable } from "@/lib/spreadsheet";
import {
  CERTIFICATE_MAX_RECIPIENTS,
  buildCertificateRecipientTemplate,
  extractCertificateRecipients,
  type CertificateRecipientEntry,
} from "@/lib/certificateRecipients";
import {
  QR_ENTITY_TYPES,
  getQrEntityType,
  validateQrContent,
  type QrContentFieldDefinition,
  type QrContentValues,
  type QrFieldErrors,
} from "@/lib/qrContentSchema";

const PUBLIC_BASE_URL = import.meta.env.VITE_CLIENT_URL;

const generateSecureToken = () => window.crypto.randomUUID().replace(/-/g, "");

type QrItem = {
  id: string;
  token: string;
  qrUrl: string;
  content: QrContentValues;
  status: "pending" | "registering" | "registered" | "error";
  errorMsg?: string;
};

type QrBulkResult = {
  data: string;
  success: boolean;
  message: string;
  errors?: Record<string, string> | null;
};

function extractServerFieldErrors(error: unknown): QrFieldErrors {
  if (!axios.isAxiosError(error)) return {};
  const data: unknown = error.response?.data;
  if (!data || typeof data !== "object" || !("errors" in data)) return {};
  const rawErrors = (data as { errors?: unknown }).errors;
  if (!rawErrors || typeof rawErrors !== "object") return {};
  const result: QrFieldErrors = {};
  for (const [key, value] of Object.entries(rawErrors as Record<string, unknown>)) {
    if (typeof value === "string" && value.trim()) {
      result[key] = value;
    }
  }
  return result;
}

function buildVerificationUrl(entityType: string, data: string, token: string): string {
  const base = PUBLIC_BASE_URL || window.location.origin;
  const params = new URLSearchParams({ type: entityType, data, token });
  return `${base}/verify?${params.toString()}`;
}

function buildQrImageUrl(entityType: string, data: string, token: string): string {
  const verificationUrl = buildVerificationUrl(entityType, data, token);
  return `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(
    verificationUrl
  )}`;
}

function ContentFieldInputs({
  fields,
  values,
  errors,
  onChange,
  disabled = false,
  idPrefix,
}: {
  fields: QrContentFieldDefinition[];
  values: QrContentValues;
  errors: QrFieldErrors;
  onChange: (key: string, value: string) => void;
  disabled?: boolean;
  idPrefix: string;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {fields.map((field) => {
        const id = `${idPrefix}-${field.key}`;
        const error = errors[field.key];
        const errorId = `${id}-error`;
        const value = values[field.key] ?? "";
        const wide = field.key === "subject" || field.type === "text";

        return (
          <div key={field.key} className={wide ? "sm:col-span-2" : ""}>
            <label htmlFor={id} className="mb-1 block text-sm font-medium">
              {field.label}
              {field.required ? <span className="text-destructive"> *</span> : <span className="text-muted-foreground"> (optional)</span>}
            </label>
            {field.type === "select" ? (
              <select
                id={id}
                value={value}
                disabled={disabled}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? errorId : undefined}
                onChange={(event) => onChange(field.key, event.target.value)}
                className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
              >
                <option value="">Select {field.label.toLowerCase()}...</option>
                {(field.options ?? []).map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            ) : (
              <input
                id={id}
                type={field.type === "date" ? "date" : "text"}
                value={value}
                disabled={disabled}
                maxLength={field.type === "text" ? field.maxLength : undefined}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? errorId : undefined}
                onChange={(event) => onChange(field.key, event.target.value)}
                className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
              />
            )}
            {error && (
              <p id={errorId} role="alert" className="mt-1 text-xs text-red-600">
                {error}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function GenerateQR() {
  const { user } = useAuth();
  const createdByEmail = user?.email ?? "admin";
  const [mode, setMode] = useState<"single" | "bulk">("single");

  // ---------- SINGLE MODE STATE ----------
  const [selectedEntity, setSelectedEntity] = useState(QR_ENTITY_TYPES[0].id);
  const [inputValue, setInputValue] = useState("");
  const [content, setContent] = useState<QrContentValues>({});
  const [fieldErrors, setFieldErrors] = useState<QrFieldErrors>({});
  const [recordIdError, setRecordIdError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [securityToken, setSecurityToken] = useState("");
  const [isRegistered, setIsRegistered] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeEntity = getQrEntityType(selectedEntity) ?? QR_ENTITY_TYPES[0];

  // ---------- BULK MODE STATE ----------
  const [bulkEntity, setBulkEntity] = useState(QR_ENTITY_TYPES[0].id);
  const activeBulkEntity = getQrEntityType(bulkEntity) ?? QR_ENTITY_TYPES[0];

  const [pattern, setPattern] = useState(activeBulkEntity.bulkPattern);
  const [rangeStart, setRangeStart] = useState(1);
  const [rangeEnd, setRangeEnd] = useState(65);
  const [padLength, setPadLength] = useState(3);
  const [bulkContent, setBulkContent] = useState<QrContentValues>({});
  const [bulkFieldErrors, setBulkFieldErrors] = useState<QrFieldErrors>({});
  const [bulkItems, setBulkItems] = useState<QrItem[]>([]);
  const [bulkError, setBulkError] = useState<string | null>(null);
  const [isBulkRegistering, setIsBulkRegistering] = useState(false);
  const [isZipping, setIsZipping] = useState(false);

  // Certificate bulk spreadsheet import
  const spreadsheetInputRef = useRef<HTMLInputElement>(null);
  const [spreadsheetFileName, setSpreadsheetFileName] = useState<string | null>(null);
  const [spreadsheetEntries, setSpreadsheetEntries] = useState<CertificateRecipientEntry[]>([]);
  const [spreadsheetErrors, setSpreadsheetErrors] = useState<string[]>([]);
  const [isParsingSpreadsheet, setIsParsingSpreadsheet] = useState(false);

  const hasSpreadsheetRecipients = bulkEntity === "certificate" && spreadsheetEntries.length > 0;

  const generateBulkIds = (): string[] => {
    if (hasSpreadsheetRecipients) {
      return spreadsheetEntries.map(
        (entry, index) =>
          entry.recordId ??
          pattern.replace("{n}", String(rangeStart + index).padStart(padLength, "0"))
      );
    }

    const ids: string[] = [];
    for (let n = rangeStart; n <= rangeEnd; n++) {
      const padded = String(n).padStart(padLength, "0");
      ids.push(pattern.replace("{n}", padded));
    }
    return ids;
  };

  const resetSinglePreview = () => {
    setPreviewUrl(null);
    setIsRegistered(false);
    setSecurityToken("");
  };

  const resetSpreadsheetState = () => {
    setSpreadsheetFileName(null);
    setSpreadsheetEntries([]);
    setSpreadsheetErrors([]);
    if (spreadsheetInputRef.current) {
      spreadsheetInputRef.current.value = "";
    }
  };

  // ---------- SINGLE MODE HANDLERS ----------
  const handleEntityChange = (entityId: string) => {
    setSelectedEntity(entityId);
    setContent({});
    setFieldErrors({});
    setRecordIdError(null);
    setError(null);
    resetSinglePreview();
  };

  const handleSingleContentChange = (key: string, value: string) => {
    setContent((prev) => ({ ...prev, [key]: value }));
    setFieldErrors((prev) => {
      if (!(key in prev)) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
    resetSinglePreview();
  };

  const handleInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setInputValue(event.target.value);
    setRecordIdError(null);
    resetSinglePreview();
  };

  const handlePreview = (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setRecordIdError(null);

    const trimmedData = inputValue.trim();
    if (!trimmedData) {
      setRecordIdError("Record ID / Tracking Number is required.");
      return;
    }

    const validation = validateQrContent(selectedEntity, content);
    if (!validation.valid) {
      setFieldErrors(validation.errors);
      setError("Please correct the highlighted content fields before previewing.");
      return;
    }

    setFieldErrors({});
    const newToken = generateSecureToken();
    setSecurityToken(newToken);
    setPreviewUrl(buildQrImageUrl(selectedEntity, trimmedData, newToken));
    setIsRegistered(false);
  };

  const handleRegister = async () => {
    if (isLoading || isRegistered || !previewUrl) return;
    setError(null);

    const trimmedData = inputValue.trim();
    const validation = validateQrContent(selectedEntity, content);
    if (!trimmedData || !validation.valid) {
      setRecordIdError(trimmedData ? null : "Record ID / Tracking Number is required.");
      setFieldErrors(validation.errors);
      setError("Please correct the highlighted fields before registering.");
      return;
    }

    setIsLoading(true);
    try {
      await apiClient.post("api/qr/register", {
        entityType: selectedEntity,
        data: trimmedData,
        securityToken,
        createdByEmail,
        content: validation.normalized,
      });
      setIsRegistered(true);
    } catch (err) {
      const serverErrors = extractServerFieldErrors(err);
      if (Object.keys(serverErrors).length > 0) {
        setFieldErrors(serverErrors);
      }
      setError(getApiErrorMessage(err, "Something went wrong while registering the QR code."));
    } finally {
      setIsLoading(false);
    }
  };

  const handleDownload = async () => {
    if (!previewUrl || !isRegistered) return;
    try {
      const response = await fetch(previewUrl);
      if (!response.ok) throw new Error("QR image could not be downloaded.");
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `QR-${selectedEntity}-${inputValue.trim()}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch {
      setError("Unable to download the QR code image. Please try again.");
    }
  };

  // ---------- BULK MODE HANDLERS ----------
  const handleBulkEntityChange = (entityId: string) => {
    setBulkEntity(entityId);
    const entity = getQrEntityType(entityId);
    if (entity) setPattern(entity.bulkPattern);
    setBulkContent({});
    setBulkFieldErrors({});
    setBulkItems([]);
    setBulkError(null);
    resetSpreadsheetState();
  };

  const handleBulkContentChange = (key: string, value: string) => {
    setBulkContent((prev) => ({ ...prev, [key]: value }));
    setBulkFieldErrors((prev) => {
      if (!(key in prev)) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
    // Content is attached to every previewed item; force a fresh preview.
    setBulkItems([]);
    setBulkError(null);
  };

  const handleSpreadsheetUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setBulkError(null);
    setBulkFieldErrors({});
    setBulkItems([]);
    setSpreadsheetErrors([]);
    setSpreadsheetEntries([]);
    setSpreadsheetFileName(file.name);
    setIsParsingSpreadsheet(true);

    try {
      const table = await readSpreadsheetTable(file);
      const result = extractCertificateRecipients(table);
      if (!result.ok) {
        setSpreadsheetErrors(result.errors);
        setSpreadsheetEntries([]);
        return;
      }

      setSpreadsheetEntries(result.entries);
      setBulkContent((prev) => {
        if (!("recipient" in prev)) return prev;
        const next = { ...prev };
        delete next.recipient;
        return next;
      });
    } catch (error) {
      setSpreadsheetErrors([
        error instanceof Error ? error.message : "Unable to read the selected spreadsheet.",
      ]);
    } finally {
      setIsParsingSpreadsheet(false);
      if (spreadsheetInputRef.current) {
        spreadsheetInputRef.current.value = "";
      }
    }
  };

  const handleClearSpreadsheet = () => {
    resetSpreadsheetState();
    setBulkItems([]);
    setBulkError(null);
    setBulkFieldErrors({});
  };

  const handleDownloadTemplate = () => {
    const blob = buildCertificateRecipientTemplate();
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "certificate-recipient-template.csv";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
  };

  const handleBulkPreview = (event: React.FormEvent) => {
    event.preventDefault();
    setBulkError(null);
    setBulkFieldErrors({});

    if (hasSpreadsheetRecipients) {
      if (spreadsheetEntries.length > CERTIFICATE_MAX_RECIPIENTS) {
        setBulkError(
          `The spreadsheet contains ${spreadsheetEntries.length} recipients. The maximum is ${CERTIFICATE_MAX_RECIPIENTS} per batch.`
        );
        return;
      }

      const sharedValidation = validateQrContent("certificate", {
        ...bulkContent,
        recipient: "__spreadsheet_recipient__",
      });
      if (!sharedValidation.valid) {
        setBulkFieldErrors(sharedValidation.errors);
        setBulkError("Please correct the highlighted content fields before previewing the batch.");
        return;
      }

      const contentByRow: QrContentValues[] = [];
      for (const entry of spreadsheetEntries) {
        const validation = validateQrContent("certificate", {
          ...bulkContent,
          recipient: entry.recipient,
        });
        if (!validation.valid) {
          const message = Object.values(validation.errors)[0] ?? "Invalid recipient content.";
          setBulkError(`Row ${entry.rowNumber} (${entry.recipient || "empty"}): ${message}`);
          return;
        }
        contentByRow.push(validation.normalized);
      }

      const needsGeneratedId = spreadsheetEntries.some((entry) => !entry.recordId);
      if (needsGeneratedId && !pattern.includes("{n}")) {
        setBulkError("Pattern must include {n} as a placeholder, e.g. CERT-LRBFC-2026-{n}");
        return;
      }
      if (
        needsGeneratedId &&
        (!Number.isFinite(rangeStart) || !Number.isFinite(padLength) || padLength < 1)
      ) {
        setBulkError("Please enter a valid start number and zero-pad length for the record ID pattern.");
        return;
      }

      const ids = generateBulkIds().map((id) => id.trim());
      const seenIds = new Map<string, number>();
      for (let index = 0; index < ids.length; index++) {
        const id = ids[index];
        const rowNumber = spreadsheetEntries[index].rowNumber;
        if (!id) {
          setBulkError(`Row ${rowNumber}: the Record ID is empty.`);
          return;
        }
        if (id.length > 200) {
          setBulkError(`Row ${rowNumber}: the Record ID must be 200 characters or fewer.`);
          return;
        }
        const key = id.toLowerCase();
        const duplicateRow = seenIds.get(key);
        if (duplicateRow !== undefined) {
          setBulkError(`Duplicate Record ID "${id}" on rows ${duplicateRow} and ${rowNumber}.`);
          return;
        }
        seenIds.set(key, rowNumber);
      }

      const items: QrItem[] = ids.map((id, index) => {
        const token = generateSecureToken();
        return {
          id,
          token,
          qrUrl: buildQrImageUrl("certificate", id, token),
          content: contentByRow[index],
          status: "pending",
        };
      });

      setBulkItems(items);
      return;
    }

    if (!pattern.includes("{n}")) {
      setBulkError("Pattern must include {n} as a placeholder, e.g. CERT-LRBFC-2026-{n}");
      return;
    }
    if (rangeEnd < rangeStart) {
      setBulkError("Range end must be greater than or equal to range start.");
      return;
    }
    const count = rangeEnd - rangeStart + 1;
    if (count > 500) {
      setBulkError("That's a lot of QR codes in one go (>500). Consider splitting into smaller batches.");
      return;
    }

    const validation = validateQrContent(bulkEntity, bulkContent);
    if (!validation.valid) {
      setBulkFieldErrors(validation.errors);
      setBulkError("Please correct the highlighted content fields before previewing the batch.");
      return;
    }

    const ids = generateBulkIds();
    const items: QrItem[] = ids.map((id) => {
      const token = generateSecureToken();
      return {
        id,
        token,
        qrUrl: buildQrImageUrl(bulkEntity, id, token),
        content: { ...validation.normalized },
        status: "pending",
      };
    });

    setBulkItems(items);
  };

  const handleBulkRegisterAll = async () => {
    if (isBulkRegistering || bulkItems.length === 0) return;
    setIsBulkRegistering(true);
    setBulkError(null);

    setBulkItems((prev) => prev.map((item) => ({ ...item, status: "registering", errorMsg: undefined })));

    try {
      const response = await apiClient.post<{ message: string; results: QrBulkResult[] }>(
        "api/qr/register-bulk",
        {
          items: bulkItems.map((item) => ({
            entityType: bulkEntity,
            data: item.id,
            securityToken: item.token,
            createdByEmail,
            content: item.content,
          })),
        }
      );

      const resultMap = new Map<string, QrBulkResult>(
        (response.data.results ?? []).map((result) => [result.data, result])
      );

      setBulkItems((prev) =>
        prev.map((item) => {
          const match = resultMap.get(item.id);
          if (!match) {
            return { ...item, status: "error", errorMsg: "No result returned for this item" };
          }
          const errorMessage = match.success
            ? undefined
            : match.errors && Object.keys(match.errors).length > 0
            ? Object.values(match.errors)[0]
            : match.message;
          return {
            ...item,
            status: match.success ? "registered" : "error",
            errorMsg: errorMessage,
          };
        })
      );
    } catch (err) {
      setBulkError(getApiErrorMessage(err, "Something went wrong registering the batch."));
      setBulkItems((prev) =>
        prev.map((item) =>
          item.status === "registering" ? { ...item, status: "error", errorMsg: "Request failed" } : item
        )
      );
    } finally {
      setIsBulkRegistering(false);
    }
  };

  const handleBulkDownloadZip = async () => {
    const registeredItems = bulkItems.filter((item) => item.status === "registered");
    if (registeredItems.length === 0) return;

    setIsZipping(true);
    setBulkError(null);
    try {
      const zip = new JSZip();
      const folder = zip.folder(`QR-${bulkEntity}-batch`);

      const CONCURRENCY = 6;
      const queue = [...registeredItems.keys()];

      const fetchOne = async (index: number) => {
        const item = registeredItems[index];
        const response = await fetch(item.qrUrl);
        if (!response.ok) throw new Error("QR image download failed.");
        const blob = await response.blob();
        folder?.file(`QR-${bulkEntity}-${item.id}.png`, blob);
      };

      const workers = Array.from({ length: CONCURRENCY }, async () => {
        while (queue.length > 0) {
          const idx = queue.shift();
          if (idx === undefined) break;
          await fetchOne(idx);
        }
      });

      await Promise.all(workers);

      const zipBlob = await zip.generateAsync({ type: "blob" });
      const url = window.URL.createObjectURL(zipBlob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `QR-${bulkEntity}-batch-${rangeStart}-${rangeEnd}.zip`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch {
      setBulkError("Something went wrong while building the zip file.");
    } finally {
      setIsZipping(false);
    }
  };

  const clearBulk = () => {
    setBulkItems([]);
    setBulkError(null);
    setBulkFieldErrors({});
  };

  const registeredCount = bulkItems.filter((item) => item.status === "registered").length;
  const errorCount = bulkItems.filter((item) => item.status === "error").length;
  const allDone =
    bulkItems.length > 0 && bulkItems.every((item) => item.status === "registered" || item.status === "error");
  const previewContent = activeEntity.fields
    .map((field) => ({ field, value: (content[field.key] ?? "").trim() }))
    .filter((entry) => entry.value.length > 0);

  const bulkFields = hasSpreadsheetRecipients
    ? activeBulkEntity.fields.filter((field) => field.key !== "recipient")
    : activeBulkEntity.fields;
  const spreadsheetRangeEnd = Number.isFinite(rangeStart)
    ? rangeStart + Math.max(0, spreadsheetEntries.length - 1)
    : "";
  const bulkCount = hasSpreadsheetRecipients
    ? spreadsheetEntries.length
    : Math.max(0, rangeEnd - rangeStart + 1);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex w-fit gap-2 rounded-lg bg-muted p-1" role="group" aria-label="QR generation mode">
        <button
          type="button"
          onClick={() => setMode("single")}
          aria-pressed={mode === "single"}
          className={`rounded-md px-4 py-1.5 text-sm font-medium transition-colors ${
            mode === "single" ? "bg-card shadow-sm" : "text-muted-foreground"
          }`}
        >
          Single
        </button>
        <button
          type="button"
          onClick={() => setMode("bulk")}
          aria-pressed={mode === "bulk"}
          className={`flex items-center gap-1.5 rounded-md px-4 py-1.5 text-sm font-medium transition-colors ${
            mode === "bulk" ? "bg-card shadow-sm" : "text-muted-foreground"
          }`}
        >
          <Layers className="h-3.5 w-3.5" aria-hidden="true" />
          Bulk
        </button>
      </div>

      {mode === "single" ? (
        <>
          <div className="rounded-xl border bg-card p-6">
            <div className="mb-6">
              <h2 className="flex items-center gap-2 font-display text-xl">
                <QrIcon className="h-5 w-5 text-primary" aria-hidden="true" />
                Create Secure Verification QR
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Enter the record identifier and the content that will be shown when the QR is verified. Content is
                stored securely and is never included in the QR link.
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
              >
                {error}
              </div>
            )}

            <form onSubmit={handlePreview} className="space-y-5">
              <div>
                <label htmlFor="single-entity-type" className="mb-1 block text-sm font-medium">
                  Entity Type
                </label>
                <select
                  id="single-entity-type"
                  value={selectedEntity}
                  onChange={(event) => handleEntityChange(event.target.value)}
                  className="w-full rounded-lg border border-input bg-background px-4 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  disabled={isLoading}
                >
                  {QR_ENTITY_TYPES.map((entity) => (
                    <option key={entity.id} value={entity.id}>
                      {entity.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="single-record-id" className="mb-1 block text-sm font-medium">
                  Record ID / Tracking Number <span className="text-destructive">*</span>
                </label>
                <input
                  id="single-record-id"
                  type="text"
                  required
                  value={inputValue}
                  onChange={handleInputChange}
                  aria-invalid={Boolean(recordIdError)}
                  aria-describedby={recordIdError ? "single-record-id-error" : undefined}
                  className="w-full rounded-lg border border-input bg-background px-4 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  placeholder={activeEntity.placeholder}
                  disabled={isLoading}
                />
                {recordIdError && (
                  <p id="single-record-id-error" role="alert" className="mt-1 text-xs text-red-600">
                    {recordIdError}
                  </p>
                )}
              </div>

              <fieldset className="rounded-xl border border-border p-4">
                <legend className="px-1 text-sm font-semibold text-foreground">Verification Content</legend>
                <p className="mb-4 text-xs text-muted-foreground">
                  These details are validated and shown on the public verification page after a successful scan.
                </p>
                <ContentFieldInputs
                  fields={activeEntity.fields}
                  values={content}
                  errors={fieldErrors}
                  onChange={handleSingleContentChange}
                  disabled={isLoading}
                  idPrefix="single-content"
                />
              </fieldset>

              <button
                type="submit"
                disabled={!inputValue.trim() || isLoading}
                className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg bg-secondary py-2 font-medium text-secondary-foreground transition-colors hover:bg-secondary/80 disabled:opacity-50"
              >
                <Eye className="h-4 w-4" aria-hidden="true" />
                Preview QR Code
              </button>
            </form>
          </div>

          {previewUrl && (
            <div className="animate-in space-y-4 rounded-xl border bg-card p-6 text-center fade-in slide-in-from-bottom-4">
              <div>
                <h3 className="font-medium">{isRegistered ? "Secure QR Code Registered!" : "QR Code Preview"}</h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  {isRegistered
                    ? "This QR is registered and can be downloaded."
                    : "Unregistered preview — this QR is not valid until it is registered."}
                </p>
              </div>

              <p className="break-all rounded bg-muted p-2 text-xs text-muted-foreground">
                <strong>URL:</strong> {buildVerificationUrl(selectedEntity, inputValue.trim(), securityToken)}
              </p>

              <div
                className={`inline-block rounded-xl border p-4 shadow-sm transition-colors duration-300 ${
                  isRegistered ? "border-green-200 bg-green-50" : "border-border bg-white"
                }`}
              >
                <img
                  src={previewUrl}
                  alt="Generated QR Code"
                  className={`h-48 w-48 object-contain ${!isRegistered ? "opacity-80 grayscale-[30%]" : ""}`}
                />
              </div>

              {previewContent.length > 0 && (
                <div className="rounded-lg border border-border bg-muted/30 p-4 text-left">
                  <h4 className="text-sm font-semibold text-foreground">Registered content</h4>
                  <dl className="mt-2 grid gap-2 sm:grid-cols-2">
                    {previewContent.map(({ field, value }) => (
                      <div key={field.key}>
                        <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                          {field.label}
                        </dt>
                        <dd className="break-words text-sm text-foreground">{value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}

              <div className="flex flex-col justify-center gap-3 sm:flex-row">
                {!isRegistered ? (
                  <button
                    type="button"
                    onClick={() => void handleRegister()}
                    disabled={isLoading || isRegistered}
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-6 py-2 font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
                  >
                    {isLoading ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Save className="h-4 w-4" aria-hidden="true" />
                    )}
                    {isLoading ? "Saving..." : "Register to Database"}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleDownload()}
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-green-600 px-6 py-2 font-medium text-white transition-colors hover:bg-green-700"
                  >
                    <Download className="h-4 w-4" aria-hidden="true" />
                    Download Verified QR
                  </button>
                )}
              </div>
            </div>
          )}
        </>
      ) : (
        <>
          <div className="rounded-xl border bg-card p-6">
            <div className="mb-6">
              <h2 className="flex items-center gap-2 font-display text-xl">
                <Layers className="h-5 w-5 text-primary" aria-hidden="true" />
                Bulk Generate Verification QRs
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Generate a numbered range of QR codes at once. For certificates, upload a recipient spreadsheet to
                generate one QR code per awardee with their name in the verification content.
              </p>
            </div>

            {bulkError && (
              <div
                role="alert"
                className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
              >
                {bulkError}
              </div>
            )}

            <form onSubmit={handleBulkPreview} className="space-y-5">
              <div>
                <label htmlFor="bulk-entity-type" className="mb-1 block text-sm font-medium">
                  Entity Type
                </label>
                <select
                  id="bulk-entity-type"
                  value={bulkEntity}
                  onChange={(event) => handleBulkEntityChange(event.target.value)}
                  disabled={isBulkRegistering || isParsingSpreadsheet}
                  className="w-full rounded-lg border border-input bg-background px-4 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {QR_ENTITY_TYPES.map((entity) => (
                    <option key={entity.id} value={entity.id}>
                      {entity.label}
                    </option>
                  ))}
                </select>
              </div>

              {bulkEntity === "certificate" && (
                <div className="rounded-xl border border-dashed border-border bg-muted/20 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                        <FileSpreadsheet className="h-4 w-4 text-primary" aria-hidden="true" />
                        Recipient Spreadsheet
                        <span className="font-normal text-muted-foreground">(optional)</span>
                      </h3>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Upload an <code>.xlsx</code> or <code>.csv</code> file with a{" "}
                        <strong>Recipient / Awardee</strong> column to generate a separate QR code per row. An
                        optional <strong>Record ID</strong> column sets each QR&apos;s record ID; otherwise IDs are
                        generated from the pattern below.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleDownloadTemplate}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-primary/40"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      CSV Template
                    </button>
                  </div>

                  <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center">
                    <label htmlFor="certificate-recipient-spreadsheet" className="sr-only">
                      Recipient spreadsheet
                    </label>
                    <input
                      ref={spreadsheetInputRef}
                      id="certificate-recipient-spreadsheet"
                      type="file"
                      accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
                      onChange={(event) => void handleSpreadsheetUpload(event)}
                      disabled={isBulkRegistering || isParsingSpreadsheet}
                      className="block w-full cursor-pointer rounded-lg border border-input bg-background p-2 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-secondary file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-secondary-foreground hover:file:bg-secondary/80 disabled:opacity-60"
                    />
                    {(spreadsheetFileName || spreadsheetEntries.length > 0) && (
                      <button
                        type="button"
                        onClick={handleClearSpreadsheet}
                        disabled={isBulkRegistering || isParsingSpreadsheet}
                        className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Clear
                      </button>
                    )}
                  </div>

                  {isParsingSpreadsheet && (
                    <p className="mt-2 flex items-center gap-2 text-xs text-muted-foreground" role="status">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      Reading spreadsheet...
                    </p>
                  )}

                  {spreadsheetErrors.length > 0 && (
                    <div
                      role="alert"
                      className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700"
                    >
                      <p className="font-semibold">Could not import the spreadsheet:</p>
                      <ul className="mt-1 list-disc space-y-1 pl-4">
                        {spreadsheetErrors.map((message, index) => (
                          <li key={index}>{message}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {spreadsheetEntries.length > 0 && (
                    <div className="mt-3 rounded-lg border border-green-200 bg-green-50 p-3 text-xs text-green-800">
                      <p className="font-medium">
                        Loaded {spreadsheetEntries.length} recipient
                        {spreadsheetEntries.length === 1 ? "" : "s"} from {spreadsheetFileName ?? "spreadsheet"}.
                      </p>
                      <p className="mt-1 break-words text-green-700">
                        Sample: {spreadsheetEntries
                          .slice(0, 3)
                          .map((entry) => entry.recipient)
                          .join(", ")}
                        {spreadsheetEntries.length > 3
                          ? `, and ${spreadsheetEntries.length - 3} more`
                          : ""}
                      </p>
                    </div>
                  )}
                </div>
              )}

              <fieldset className="rounded-xl border border-border p-4">
                <legend className="px-1 text-sm font-semibold text-foreground">Shared Verification Content</legend>
                <p className="mb-4 text-xs text-muted-foreground">
                  {hasSpreadsheetRecipients
                    ? "Recipient / Awardee is provided by each spreadsheet row. Date Issued and Subject / Title below apply to every QR code in this batch."
                    : "These content details apply to every QR code in this batch. For unique recipients, upload a recipient spreadsheet above or use a separate batch per recipient."}
                </p>
                <ContentFieldInputs
                  fields={bulkFields}
                  values={bulkContent}
                  errors={bulkFieldErrors}
                  onChange={handleBulkContentChange}
                  disabled={isBulkRegistering}
                  idPrefix="bulk-content"
                />
              </fieldset>

              <div>
                <label htmlFor="bulk-id-pattern" className="mb-1 block text-sm font-medium">
                  {hasSpreadsheetRecipients ? "Record ID Pattern" : "ID Pattern"}
                </label>
                <input
                  id="bulk-id-pattern"
                  type="text"
                  required={
                    !hasSpreadsheetRecipients ||
                    spreadsheetEntries.some((entry) => !entry.recordId)
                  }
                  value={pattern}
                  onChange={(event) => {
                    setPattern(event.target.value);
                    setBulkItems([]);
                    setBulkError(null);
                  }}
                  className="w-full rounded-lg border border-input bg-background px-4 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  placeholder={`${activeBulkEntity.label.toUpperCase()}-{n}`}
                />
                <p className="mt-1 text-xs text-muted-foreground">
                  {hasSpreadsheetRecipients
                    ? "Used only for spreadsheet rows without a Record ID. "
                    : ""}
                  Use <code>{"{n}"}</code> as the placeholder for the running number.
                </p>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label htmlFor="bulk-range-start" className="mb-1 block text-sm font-medium">
                    Start
                  </label>
                  <input
                    id="bulk-range-start"
                    type="number"
                    value={rangeStart}
                    onChange={(event) => {
                      setRangeStart(Number(event.target.value));
                      setBulkItems([]);
                      setBulkError(null);
                    }}
                    className="w-full rounded-lg border border-input bg-background px-4 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                </div>
                <div>
                  <label htmlFor="bulk-range-end" className="mb-1 block text-sm font-medium">
                    End
                  </label>
                  <input
                    id="bulk-range-end"
                    type="number"
                    value={hasSpreadsheetRecipients ? spreadsheetRangeEnd : rangeEnd}
                    disabled={hasSpreadsheetRecipients}
                    onChange={(event) => {
                      setRangeEnd(Number(event.target.value));
                      setBulkItems([]);
                      setBulkError(null);
                    }}
                    className="w-full rounded-lg border border-input bg-background px-4 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
                  />
                </div>
                <div>
                  <label htmlFor="bulk-zero-pad" className="mb-1 block text-sm font-medium">
                    Zero-pad to
                  </label>
                  <input
                    id="bulk-zero-pad"
                    type="number"
                    min={1}
                    max={6}
                    value={padLength}
                    onChange={(event) => {
                      setPadLength(Number(event.target.value));
                      setBulkItems([]);
                      setBulkError(null);
                    }}
                    className="w-full rounded-lg border border-input bg-background px-4 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                </div>
              </div>

              <p className="text-xs text-muted-foreground">
                {hasSpreadsheetRecipients ? (
                  <>
                    Will generate <strong>{spreadsheetEntries.length}</strong> QR code
                    {spreadsheetEntries.length === 1 ? "" : "s"} from{" "}
                    <strong>{spreadsheetFileName ?? "the uploaded spreadsheet"}</strong>
                    {spreadsheetEntries.some((entry) => !entry.recordId) ? (
                      <>
                        , using the Record ID pattern starting at{" "}
                        <code>
                          {pattern.replace(
                            "{n}",
                            String(rangeStart).padStart(padLength, "0")
                          )}
                        </code>{" "}
                        for rows without a Record ID.
                      </>
                    ) : (
                      <> using the Record IDs from the spreadsheet.</>
                    )}
                  </>
                ) : (
                  <>
                    Will generate <strong>{bulkCount}</strong> QR codes, from{" "}
                    <code>{pattern.replace("{n}", String(rangeStart).padStart(padLength, "0"))}</code> to{" "}
                    <code>{pattern.replace("{n}", String(rangeEnd).padStart(padLength, "0"))}</code>.
                  </>
                )}
              </p>

              <button
                type="submit"
                disabled={isBulkRegistering}
                className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg bg-secondary py-2 font-medium text-secondary-foreground transition-colors hover:bg-secondary/80 disabled:opacity-50"
              >
                <Eye className="h-4 w-4" aria-hidden="true" />
                Preview Batch
              </button>
            </form>
          </div>

          {bulkItems.length > 0 && (
            <div className="space-y-4 rounded-xl border bg-card p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-medium">
                    {bulkItems.length} QR codes ready
                    {registeredCount > 0 && (
                      <span className="ml-2 text-sm font-normal text-green-700">
                        ({registeredCount} registered{errorCount > 0 ? `, ${errorCount} failed` : ""})
                      </span>
                    )}
                  </h3>
                  {isBulkRegistering && <p className="mt-1 text-xs text-muted-foreground">Registering batch...</p>}
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={clearBulk}
                    disabled={isBulkRegistering}
                    className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground disabled:opacity-50"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                    Clear
                  </button>
                  {!allDone && (
                    <button
                      type="button"
                      onClick={() => void handleBulkRegisterAll()}
                      disabled={isBulkRegistering}
                      className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-1.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
                    >
                      <Save className="h-3.5 w-3.5" aria-hidden="true" />
                      {isBulkRegistering ? "Registering..." : "Register All to Database"}
                    </button>
                  )}
                  {registeredCount > 0 && (
                    <button
                      type="button"
                      onClick={() => void handleBulkDownloadZip()}
                      disabled={isZipping}
                      className="inline-flex items-center gap-2 rounded-lg bg-green-600 px-4 py-1.5 text-sm font-medium text-white transition-colors hover:bg-green-700 disabled:opacity-50"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      {isZipping ? "Zipping..." : `Download ${registeredCount} as ZIP`}
                    </button>
                  )}
                </div>
              </div>

              <div className="grid max-h-[480px] grid-cols-2 gap-3 overflow-y-auto pr-1 sm:grid-cols-3 md:grid-cols-4">
                {bulkItems.map((item) => (
                  <div
                    key={item.id}
                    className={`relative rounded-lg border p-2 text-center ${
                      item.status === "registered"
                        ? "border-green-200 bg-green-50"
                        : item.status === "error"
                        ? "border-red-200 bg-red-50"
                        : "bg-background"
                    }`}
                  >
                    {item.status === "registered" && (
                      <CheckCircle2
                        className="absolute right-1.5 top-1.5 h-4 w-4 text-green-600"
                        aria-hidden="true"
                      />
                    )}
                    <img
                      src={item.qrUrl}
                      alt={item.id}
                      className={`mb-1 aspect-square w-full object-contain ${
                        item.status !== "registered" ? "opacity-80 grayscale-[30%]" : ""
                      }`}
                      loading="lazy"
                    />
                    {item.content.recipient && (
                      <p
                        className="break-words text-[10px] font-medium leading-tight text-foreground"
                        title={item.content.recipient}
                      >
                        {item.content.recipient}
                      </p>
                    )}
                    <p className="break-all text-[10px] leading-tight text-muted-foreground">{item.id}</p>
                    {item.status === "registering" && <p className="text-[10px] text-primary">Saving...</p>}
                    {item.status === "error" && (
                      <p className="text-[10px] text-red-600" title={item.errorMsg}>
                        Failed{item.errorMsg ? `: ${item.errorMsg}` : ""}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
