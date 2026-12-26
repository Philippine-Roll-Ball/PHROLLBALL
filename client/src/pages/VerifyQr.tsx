import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { AlertTriangle, CheckCircle2, Loader2, RefreshCw, ShieldCheck, XCircle } from "lucide-react";
import { getQrEntityType } from "@/lib/qrContentSchema";
import { formatDateSafe, formatDateTimeValue } from "@/lib/contentDate";

const API_BASE_URL = import.meta.env.VITE_API_URL;

type VerifyRecord = {
  entityType: string;
  data: string;
  createdAt: string | null;
  contentVersion: number;
  content: Record<string, string> | null;
};

type VerifyResponse = {
  valid: boolean;
  message: string;
  record?: VerifyRecord | null;
};

export function VerifyQr() {
  const [searchParams] = useSearchParams();
  const entityType = searchParams.get("type");
  const id = searchParams.get("data");
  const token = searchParams.get("token");

  const [status, setStatus] = useState<"loading" | "valid" | "invalid" | "error">("loading");
  const [message, setMessage] = useState("Verifying document...");
  const [recordData, setRecordData] = useState<VerifyRecord | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;

    const verifyDocument = async () => {
      if (!entityType || !id || !token) {
        setStatus("invalid");
        setMessage("Missing verification parameters. This QR link is incomplete.");
        setRecordData(null);
        return;
      }

      setStatus("loading");
      setMessage("Verifying document...");
      setRecordData(null);

      try {
        const params = new URLSearchParams({ entityType, data: id, token });
        const response = await fetch(`${API_BASE_URL}/api/qr/verify?${params.toString()}`);
        let result: VerifyResponse | null = null;
        try {
          result = (await response.json()) as VerifyResponse;
        } catch {
          result = null;
        }

        if (cancelled) return;

        if (response.ok && result?.valid) {
          setStatus("valid");
          setMessage(result.message || "QR code is valid.");
          setRecordData(result.record ?? null);
        } else if (response.status >= 500) {
          setStatus("error");
          setMessage("The verification service is temporarily unavailable. Please try again.");
        } else {
          setStatus("invalid");
          setMessage(result?.message || "This QR code could not be verified.");
        }
      } catch {
        if (!cancelled) {
          setStatus("error");
          setMessage("Unable to connect to the verification server. Please try again later.");
        }
      }
    };

    void verifyDocument();
    return () => {
      cancelled = true;
    };
  }, [entityType, id, token, attempt]);

  const definition = recordData ? getQrEntityType(recordData.entityType) : null;
  const entityLabel = definition?.label ?? (recordData?.entityType ?? entityType ?? "Record");
  const contentEntries =
    definition && recordData?.content
      ? definition.fields
          .map((field) => ({ field, value: recordData.content?.[field.key] ?? "" }))
          .filter((entry) => entry.value.trim().length > 0)
      : [];
  const hasVerifiedContent = contentEntries.length > 0;

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/30 p-4">
      <div className="w-full max-w-lg animate-in rounded-2xl border border-border bg-card p-6 shadow-lg fade-in zoom-in-95 duration-300 sm:p-8">
        {status === "loading" && (
          <div className="flex flex-col items-center space-y-4 text-center" role="status" aria-live="polite">
            <Loader2 className="h-16 w-16 animate-spin text-primary" aria-hidden="true" />
            <h1 className="font-display text-2xl">Verifying...</h1>
            <p className="text-muted-foreground">Checking secure PRBA records</p>
          </div>
        )}

        {status === "valid" && (
          <div className="space-y-5">
            <div className="flex flex-col items-center space-y-3 text-center">
              <div className="flex h-20 w-20 items-center justify-center rounded-full bg-green-100">
                <CheckCircle2 className="h-12 w-12 text-green-600" aria-hidden="true" />
              </div>
              <h1 className="font-display text-2xl text-green-700">Verified Authentic</h1>
              <p className="text-muted-foreground">{message}</p>
            </div>

            <dl className="grid gap-3 rounded-xl border border-green-200 bg-green-50 p-4 text-left sm:grid-cols-2">
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-green-800/80">Type</dt>
                <dd className="mt-0.5 text-sm font-medium text-foreground">{entityLabel}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-green-800/80">Record ID</dt>
                <dd className="mt-0.5 break-words text-sm font-medium text-foreground">
                  {recordData?.data ?? id}
                </dd>
              </div>
              {recordData?.createdAt && (
                <div className="sm:col-span-2">
                  <dt className="text-xs font-medium uppercase tracking-wide text-green-800/80">Registered On</dt>
                  <dd className="mt-0.5 text-sm text-foreground">{formatDateTimeValue(recordData.createdAt)}</dd>
                </div>
              )}
            </dl>

            {hasVerifiedContent ? (
              <section aria-labelledby="verified-content-heading" className="rounded-xl border border-border p-4">
                <div className="mb-3 flex items-center gap-2">
                  <ShieldCheck className="h-5 w-5 text-primary" aria-hidden="true" />
                  <h2 id="verified-content-heading" className="font-display text-lg text-foreground">
                    Verified Content
                  </h2>
                </div>
                <dl className="space-y-3">
                  {contentEntries.map(({ field, value }) => (
                    <div key={field.key}>
                      <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        {field.label}
                      </dt>
                      <dd className="mt-0.5 whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground">
                        {field.type === "date"
                          ? formatDateSafe(value, { year: "numeric", month: "long", day: "numeric" })
                          : value}
                      </dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-4 border-t border-border pt-3 text-xs text-muted-foreground">
                  The content above matches PRBA&apos;s registered record for this QR code.
                </p>
              </section>
            ) : (
              <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">
                <p className="font-medium">No content details registered</p>
                <p className="mt-1 text-blue-900/80">
                  This QR code is authentic, but no additional verification content was registered for this record.
                </p>
              </div>
            )}
          </div>
        )}

        {status === "invalid" && (
          <div className="flex flex-col items-center space-y-4 text-center">
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-red-100">
              <XCircle className="h-12 w-12 text-red-600" aria-hidden="true" />
            </div>
            <h1 className="font-display text-2xl text-red-700">Verification Failed</h1>
            <p className="text-muted-foreground">{message}</p>
            <div className="w-full rounded-xl border border-red-200 bg-red-50 p-4 text-left">
              <p className="text-sm text-red-800">
                <strong>Warning:</strong> The scanned QR code does not match any valid PRBA record. This document or
                record may be invalid, altered, or revoked.
              </p>
            </div>
          </div>
        )}

        {status === "error" && (
          <div className="flex flex-col items-center space-y-4 text-center" role="alert">
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-amber-100">
              <AlertTriangle className="h-12 w-12 text-amber-600" aria-hidden="true" />
            </div>
            <h1 className="font-display text-2xl text-amber-700">System Error</h1>
            <p className="text-muted-foreground">{message}</p>
            <button
              type="button"
              onClick={() => setAttempt((prev) => prev + 1)}
              className="inline-flex items-center gap-2 rounded-full border border-border bg-background px-4 py-2 text-sm font-medium text-foreground hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Retry verification
            </button>
          </div>
        )}

        <div className="mt-8 border-t border-border pt-6 text-center">
          <p className="text-xs text-muted-foreground">
            Philippine Roll Ball Association Official Verification System
          </p>
        </div>
      </div>
    </div>
  );
}

export default VerifyQr;
