import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  Download,
  FileText,
  Loader2,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  APPLICATION_STATUSES,
  downloadApplicationDocument,
  getApplicationForReview,
  listApplicationsForReview,
  reviewApplication,
  triggerBlobDownload,
  type ApplicationDetail,
  type ApplicationDocument,
  type ApplicationStatus,
  type ReviewDecision,
} from "@/services/applicationService";
import {
  formatDateOnly,
  formatDateTime,
  formatFileSize,
  getApiErrorMessage,
} from "@/lib/apiError";

const PAGE_SIZE = 10;

const STATUS_BADGE_STYLES: Record<string, string> = {
  Draft: "bg-muted text-muted-foreground",
  Submitted: "bg-blue-100 text-blue-800",
  UnderReview: "bg-amber-100 text-amber-800",
  NeedsRevision: "bg-orange-100 text-orange-800",
  Approved: "bg-emerald-100 text-emerald-800",
  Rejected: "bg-rose-100 text-rose-800",
};

const STATUS_LABELS: Record<string, string> = {
  Draft: "Draft",
  Submitted: "Submitted",
  UnderReview: "Under Review",
  NeedsRevision: "Needs Revision",
  Approved: "Approved",
  Rejected: "Rejected",
};

function statusLabel(status: string): string {
  return STATUS_LABELS[status] ?? status;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function textValue(record: Record<string, unknown> | null | undefined, key: string): string {
  const value = record?.[key];
  if (typeof value === "string" && value.trim()) return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return "—";
}

function sportsValue(record: Record<string, unknown> | null | undefined, key = "otherSports"): string {
  const value = record?.[key];
  if (!Array.isArray(value)) return "—";
  const sports = value.filter((entry): entry is string => typeof entry === "string" && entry.trim() !== "");
  return sports.length > 0 ? sports.join(", ") : "—";
}

function DetailItem({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-sm text-foreground break-words">{value}</dd>
    </div>
  );
}

function DetailSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-border p-4">
      <h3 className="font-semibold text-foreground mb-3">{title}</h3>
      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-3">{children}</dl>
    </section>
  );
}

function PayloadDetails({ detail }: { detail: ApplicationDetail }) {
  const payload: Record<string, unknown> = isRecord(detail.payload)
    ? (detail.payload as Record<string, unknown>)
    : {};

  if (detail.type === "Organization") {
    const organization = isRecord(payload.organization) ? payload.organization : {};
    const representative = isRecord(payload.representative) ? payload.representative : {};

    return (
      <div className="space-y-4">
        <DetailSection title="Organization Details">
          <DetailItem label="Name" value={textValue(organization, "name")} />
          <DetailItem label="Acronym" value={textValue(organization, "acronym")} />
          <DetailItem label="Address" value={textValue(organization, "address")} />
          <DetailItem label="Contact Email" value={textValue(organization, "contactEmail")} />
          <DetailItem label="Contact Phone" value={textValue(organization, "contactPhone")} />
          <DetailItem label="Logo URL" value={textValue(organization, "logoUrl")} />
          <DetailItem
            label="Description"
            value={<span className="whitespace-pre-wrap">{textValue(organization, "description")}</span>}
          />
        </DetailSection>

        <DetailSection title="Representative Details">
          <DetailItem label="First Name" value={textValue(representative, "firstName")} />
          <DetailItem label="Middle Name" value={textValue(representative, "middleName")} />
          <DetailItem label="Last Name" value={textValue(representative, "lastName")} />
          <DetailItem label="Suffix" value={textValue(representative, "suffix")} />
          <DetailItem label="Contact Number" value={textValue(representative, "contactNumber")} />
          <DetailItem
            label="Birth Date"
            value={formatDateOnly(textValue(representative, "birthDate"))}
          />
          <DetailItem label="Address" value={textValue(representative, "address")} />
          <DetailItem label="Sex" value={textValue(representative, "sex")} />
          <DetailItem
            label="Educational Attainment"
            value={textValue(representative, "educationalAttainment")}
          />
          <DetailItem label="Nationality" value={textValue(representative, "nationality")} />
          <DetailItem label="Occupation" value={textValue(representative, "occupation")} />
          <DetailItem label="Other Sports" value={sportsValue(representative)} />
        </DetailSection>
      </div>
    );
  }

  return (
    <DetailSection title="Player Details">
      <DetailItem label="First Name" value={textValue(payload, "firstName")} />
      <DetailItem label="Middle Name" value={textValue(payload, "middleName")} />
      <DetailItem label="Last Name" value={textValue(payload, "lastName")} />
      <DetailItem label="Suffix" value={textValue(payload, "suffix")} />
      <DetailItem label="Contact Number" value={textValue(payload, "contactNumber")} />
      <DetailItem label="Birth Date" value={formatDateOnly(textValue(payload, "birthDate"))} />
      <DetailItem label="Address" value={textValue(payload, "address")} />
      <DetailItem label="Sex" value={textValue(payload, "sex")} />
      <DetailItem
        label="Educational Attainment"
        value={textValue(payload, "educationalAttainment")}
      />
      <DetailItem label="Nationality" value={textValue(payload, "nationality")} />
      <DetailItem label="Occupation" value={textValue(payload, "occupation")} />
      <DetailItem label="Other Sports" value={sportsValue(payload)} />
      <DetailItem label="Profile Image URL" value={textValue(payload, "profileImageUrl")} />
      <DetailItem
        label="Requested Organization ID"
        value={
          detail.organizationID !== null && detail.organizationID !== undefined
            ? String(detail.organizationID)
            : textValue(payload, "organizationID")
        }
      />
    </DetailSection>
  );
}

export default function Applications() {
  const queryClient = useQueryClient();

  const [typeFilter, setTypeFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [remarks, setRemarks] = useState("");
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [reviewSuccess, setReviewSuccess] = useState<string | null>(null);
  const [reviewingDecision, setReviewingDecision] = useState<ReviewDecision | null>(null);
  const [downloadingId, setDownloadingId] = useState<number | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const listQuery = useQuery({
    queryKey: ["applications", { typeFilter, statusFilter, appliedSearch, page }],
    queryFn: () =>
      listApplicationsForReview({
        type: typeFilter || undefined,
        status: statusFilter || undefined,
        search: appliedSearch || undefined,
        page,
        pageSize: PAGE_SIZE,
      }),
  });

  const detailQuery = useQuery({
    queryKey: ["application", selectedId],
    queryFn: () => getApplicationForReview(selectedId as number),
    enabled: selectedId !== null,
  });

  const reviewMutation = useMutation({
    mutationFn: ({
      id,
      decision,
      remarks: reviewRemarks,
    }: {
      id: number;
      decision: ReviewDecision;
      remarks: string;
    }) => reviewApplication(id, { decision, remarks: reviewRemarks }),
  });

  const applications = listQuery.data?.items ?? [];
  const total = listQuery.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const rangeStart = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(total, page * PAGE_SIZE);
  const hasActiveFilters = typeFilter !== "" || statusFilter !== "" || appliedSearch !== "";

  const detail = detailQuery.data;

  const resetReviewState = () => {
    setRemarks("");
    setReviewError(null);
    setReviewSuccess(null);
    setReviewingDecision(null);
    setDownloadError(null);
    setDownloadingId(null);
  };

  const openReview = (id: number) => {
    resetReviewState();
    setSelectedId(id);
  };

  const closeReview = () => {
    if (reviewingDecision) return;
    setSelectedId(null);
    resetReviewState();
  };

  const handleSearchSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setAppliedSearch(searchInput.trim());
    setPage(1);
  };

  const clearFilters = () => {
    setTypeFilter("");
    setStatusFilter("");
    setSearchInput("");
    setAppliedSearch("");
    setPage(1);
  };

  const handleDownload = async (applicationId: number, document: ApplicationDocument) => {
    setDownloadError(null);
    setDownloadingId(document.documentID);
    try {
      const blob = await downloadApplicationDocument(applicationId, document.documentID);
      triggerBlobDownload(blob, document.originalFileName || "application-document");
    } catch (error) {
      setDownloadError(getApiErrorMessage(error, "Unable to download the document."));
    } finally {
      setDownloadingId(null);
    }
  };

  const handleReview = async (decision: ReviewDecision) => {
    if (!detail) return;

    const trimmedRemarks = remarks.trim();
    const requiresRemarks = decision !== "UnderReview";
    if (requiresRemarks && !trimmedRemarks) {
      setReviewError("Remarks are required for approval, rejection, or revision requests.");
      return;
    }

    if (
      (decision === "Approved" || decision === "Rejected") &&
      !window.confirm(
        decision === "Approved"
          ? "Approve this application? This action cannot be undone."
          : "Reject this application? This action cannot be undone."
      )
    ) {
      return;
    }

    setReviewError(null);
    setReviewSuccess(null);
    setReviewingDecision(decision);

    try {
      const updated = await reviewMutation.mutateAsync({
        id: detail.applicationID,
        decision,
        remarks: decision === "UnderReview" ? "" : trimmedRemarks,
      });
      queryClient.setQueryData(["application", detail.applicationID], updated);
      setRemarks("");
      setReviewSuccess(
        decision === "UnderReview"
          ? "Application marked as under review."
          : `Application ${statusLabel(decision).toLowerCase()}.`
      );
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["applications"] }),
        queryClient.invalidateQueries({ queryKey: ["organizations"] }),
        queryClient.invalidateQueries({ queryKey: ["players"] }),
      ]);
    } catch (error) {
      setReviewError(getApiErrorMessage(error, "Unable to submit the review decision."));
    } finally {
      setReviewingDecision(null);
    }
  };

  const canReview = detail?.status === "Submitted" || detail?.status === "UnderReview";

  return (
    <div className="p-4 sm:p-6 space-y-6">
      {/* Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-card rounded-xl border border-border p-4">
          <p className="text-sm text-muted-foreground mb-2">Applications Matching Filters</p>
          <h2 className="text-3xl font-bold text-primary">{total}</h2>
        </div>
        <div className="bg-card rounded-xl border border-border p-4">
          <p className="text-sm text-muted-foreground mb-2">Showing</p>
          <h2 className="text-3xl font-bold text-foreground">
            {applications.length}
          </h2>
          <p className="text-xs text-muted-foreground mt-1">
            {total > 0 ? `Records ${rangeStart}–${rangeEnd} of ${total}` : "No records on this page"}
          </p>
        </div>
        <div className="bg-card rounded-xl border border-border p-4">
          <p className="text-sm text-muted-foreground mb-2">Current Page</p>
          <h2 className="text-3xl font-bold text-foreground">
            {page} <span className="text-lg font-normal text-muted-foreground">/ {totalPages}</span>
          </h2>
        </div>
      </div>

      {/* Filters */}
      <form
        onSubmit={handleSearchSubmit}
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end"
      >
        <div>
          <label htmlFor="application-search" className="block text-sm font-medium text-foreground mb-1">
            Search
          </label>
          <div className="relative">
            <Search
              className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              id="application-search"
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search email or applicant details"
              className="w-full pl-9 pr-3 py-2 border border-input rounded-lg bg-background text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
        </div>
        <div>
          <label htmlFor="application-type-filter" className="block text-sm font-medium text-foreground mb-1">
            Type
          </label>
          <select
            id="application-type-filter"
            value={typeFilter}
            onChange={(event) => {
              setTypeFilter(event.target.value);
              setPage(1);
            }}
            className="w-full border border-input rounded-lg px-3 py-2 bg-background text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="">All Types</option>
            <option value="Organization">Organization</option>
            <option value="Player">Player</option>
          </select>
        </div>
        <div>
          <label htmlFor="application-status-filter" className="block text-sm font-medium text-foreground mb-1">
            Status
          </label>
          <select
            id="application-status-filter"
            value={statusFilter}
            onChange={(event) => {
              setStatusFilter(event.target.value);
              setPage(1);
            }}
            className="w-full border border-input rounded-lg px-3 py-2 bg-background text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="">All Statuses</option>
            {APPLICATION_STATUSES.map((status: ApplicationStatus) => (
              <option key={status} value={status}>
                {statusLabel(status)}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" size="sm">
            <Search className="w-4 h-4" aria-hidden="true" />
            Apply search
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={clearFilters}
            disabled={!hasActiveFilters && searchInput === ""}
          >
            <X className="w-4 h-4" aria-hidden="true" />
            Clear
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => void listQuery.refetch()}
            disabled={listQuery.isFetching}
          >
            <RefreshCw
              className={`w-4 h-4 ${listQuery.isFetching ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            Refresh
          </Button>
        </div>
      </form>

      {/* List states */}
      {listQuery.isLoading ? (
        <div
          className="flex items-center justify-center gap-2 rounded-xl border border-border bg-card p-10 text-sm text-muted-foreground"
          role="status"
        >
          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          Loading applications...
        </div>
      ) : listQuery.isError ? (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-6 text-center text-sm text-red-700"
        >
          <AlertCircle className="w-5 h-5 mx-auto mb-2" aria-hidden="true" />
          <p>{getApiErrorMessage(listQuery.error, "Unable to load applications.")}</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-4"
            onClick={() => void listQuery.refetch()}
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            Try again
          </Button>
        </div>
      ) : applications.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center">
          <ClipboardList className="w-8 h-8 mx-auto text-muted-foreground mb-3" aria-hidden="true" />
          <p className="font-medium text-foreground">No applications found</p>
          <p className="text-sm text-muted-foreground mt-1">
            {hasActiveFilters
              ? "No applications match the current filters."
              : "Organization and player applications will appear here once submitted."}
          </p>
        </div>
      ) : (
        <>
          <div className="bg-card rounded-xl border border-border overflow-x-auto">
            <table className="w-full min-w-[960px] table-auto">
              <caption className="sr-only">Registration applications for review</caption>
              <thead>
                <tr className="bg-muted/50 text-left text-sm">
                  <th scope="col" className="px-4 py-3 font-medium">ID</th>
                  <th scope="col" className="px-4 py-3 font-medium">Type</th>
                  <th scope="col" className="px-4 py-3 font-medium">Applicant</th>
                  <th scope="col" className="px-4 py-3 font-medium">Status</th>
                  <th scope="col" className="px-4 py-3 font-medium">Submitted</th>
                  <th scope="col" className="px-4 py-3 font-medium">Documents</th>
                  <th scope="col" className="px-4 py-3 font-medium">Reviewed</th>
                  <th scope="col" className="px-4 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {applications.map((application) => (
                  <tr
                    key={application.applicationID}
                    className="border-t hover:bg-muted/40 transition-colors"
                  >
                    <td className="px-4 py-3 text-sm text-muted-foreground">
                      #{application.applicationID}
                    </td>
                    <td className="px-4 py-3 text-sm font-medium text-foreground">
                      {application.type}
                    </td>
                    <td className="px-4 py-3 text-sm text-foreground break-all">
                      {application.applicantEmail}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block px-2 py-1 text-xs font-medium rounded-full ${
                          STATUS_BADGE_STYLES[application.status] ?? "bg-muted text-muted-foreground"
                        }`}
                      >
                        {statusLabel(application.status)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm text-muted-foreground">
                      {formatDateTime(application.submittedAt)}
                    </td>
                    <td className="px-4 py-3 text-sm text-muted-foreground">
                      {application.documentCount}
                    </td>
                    <td className="px-4 py-3 text-sm text-muted-foreground">
                      {application.reviewedBy ? (
                        <>
                          <p className="text-foreground">{application.reviewedBy}</p>
                          <p className="text-xs">{formatDateTime(application.reviewedAt)}</p>
                        </>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => openReview(application.applicationID)}
                      >
                        Review
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground" role="status" aria-live="polite">
              Showing {rangeStart}–{rangeEnd} of {total} applications
            </p>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                disabled={page <= 1 || listQuery.isFetching}
              >
                Previous
              </Button>
              <span className="text-sm text-muted-foreground">
                Page {page} of {totalPages}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
                disabled={page >= totalPages || listQuery.isFetching}
              >
                Next
              </Button>
            </div>
          </div>
        </>
      )}

      {/* Review modal */}
      {selectedId !== null && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4 sm:p-6">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="application-review-title"
            className="w-full max-w-3xl rounded-xl border border-border bg-card shadow-xl my-4"
          >
            <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
              <div>
                <h2 id="application-review-title" className="text-lg font-semibold text-foreground">
                  Application #{selectedId}
                </h2>
                {detail && (
                  <p className="text-sm text-muted-foreground mt-0.5">
                    {detail.type} application · {detail.applicantEmail}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={closeReview}
                disabled={Boolean(reviewingDecision)}
                className="p-1.5 rounded-lg text-muted-foreground hover:bg-muted disabled:opacity-50"
                aria-label="Close application review"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="p-5 space-y-5">
              {detailQuery.isLoading ? (
                <div
                  className="flex items-center justify-center gap-2 rounded-xl border border-border bg-background p-10 text-sm text-muted-foreground"
                  role="status"
                >
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  Loading application details...
                </div>
              ) : detailQuery.isError ? (
                <div
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700"
                >
                  <p>{getApiErrorMessage(detailQuery.error, "Unable to load application details.")}</p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="mt-3"
                    onClick={() => void detailQuery.refetch()}
                  >
                    <RefreshCw className="w-4 h-4" aria-hidden="true" />
                    Try again
                  </Button>
                </div>
              ) : detail ? (
                <>
                  {/* Status and metadata */}
                  <div className="flex flex-wrap items-center gap-3">
                    <span
                      className={`inline-block px-2.5 py-1 text-xs font-medium rounded-full ${
                        STATUS_BADGE_STYLES[detail.status] ?? "bg-muted text-muted-foreground"
                      }`}
                    >
                      {statusLabel(detail.status)}
                    </span>
                    <span className="text-sm text-muted-foreground">
                      Submitted: {formatDateTime(detail.submittedAt)}
                    </span>
                    {detail.reviewedBy && (
                      <span className="text-sm text-muted-foreground">
                        Reviewed by {detail.reviewedBy} · {formatDateTime(detail.reviewedAt)}
                      </span>
                    )}
                  </div>

                  {detail.reviewRemarks && (
                    <div className="rounded-lg border border-border bg-muted/40 p-3 text-sm">
                      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        Review Remarks
                      </p>
                      <p className="mt-1 whitespace-pre-wrap text-foreground">
                        {detail.reviewRemarks}
                      </p>
                    </div>
                  )}

                  <PayloadDetails detail={detail} />

                  {/* Documents */}
                  <section className="rounded-lg border border-border p-4">
                    <h3 className="font-semibold text-foreground mb-3">
                      Documents ({detail.documents.length})
                    </h3>
                    {downloadError && (
                      <div
                        role="alert"
                        className="mb-3 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-2.5 text-sm text-red-700"
                      >
                        <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" aria-hidden="true" />
                        <span>{downloadError}</span>
                      </div>
                    )}
                    {detail.documents.length === 0 ? (
                      <p className="text-sm text-muted-foreground">No documents uploaded.</p>
                    ) : (
                      <ul className="space-y-2">
                        {detail.documents.map((document) => (
                          <li
                            key={document.documentID}
                            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-border bg-background p-3"
                          >
                            <div className="flex items-start gap-3 min-w-0">
                              <FileText
                                className="w-5 h-5 text-muted-foreground flex-shrink-0 mt-0.5"
                                aria-hidden="true"
                              />
                              <div className="min-w-0">
                                <p className="text-sm font-medium text-foreground break-all">
                                  {document.originalFileName}
                                </p>
                                <p className="text-xs text-muted-foreground mt-0.5">
                                  {document.documentType} · {formatFileSize(document.byteSize)} ·{" "}
                                  {formatDateTime(document.uploadedAt)}
                                </p>
                              </div>
                            </div>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => void handleDownload(detail.applicationID, document)}
                              disabled={downloadingId === document.documentID}
                            >
                              {downloadingId === document.documentID ? (
                                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                              ) : (
                                <Download className="w-4 h-4" aria-hidden="true" />
                              )}
                              Download
                            </Button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>

                  {/* Review panel */}
                  {canReview ? (
                    <section className="rounded-lg border border-border p-4 space-y-3">
                      <h3 className="font-semibold text-foreground">Review Decision</h3>
                      {reviewError && (
                        <div
                          role="alert"
                          className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-2.5 text-sm text-red-700"
                        >
                          <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" aria-hidden="true" />
                          <span>{reviewError}</span>
                        </div>
                      )}
                      {reviewSuccess && (
                        <div
                          role="status"
                          className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-2.5 text-sm text-emerald-800"
                        >
                          <CheckCircle2 className="w-4 h-4 mt-0.5 flex-shrink-0" aria-hidden="true" />
                          <span>{reviewSuccess}</span>
                        </div>
                      )}
                      <div>
                        <label htmlFor="review-remarks" className="block text-sm font-medium text-foreground mb-1">
                          Remarks
                        </label>
                        <textarea
                          id="review-remarks"
                          rows={3}
                          maxLength={1000}
                          value={remarks}
                          onChange={(event) => setRemarks(event.target.value)}
                          placeholder="Explain the decision. Required for approval, rejection, or revision requests."
                          className="w-full px-3 py-2 border border-input rounded-lg bg-background text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring resize-y"
                        />
                        <p className="text-xs text-muted-foreground mt-1">
                          Final decisions (Approved, Rejected, Needs Revision) require remarks.
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {detail.status === "Submitted" && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => void handleReview("UnderReview")}
                            disabled={Boolean(reviewingDecision)}
                          >
                            {reviewingDecision === "UnderReview" && (
                              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                            )}
                            Start Review
                          </Button>
                        )}
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => void handleReview("NeedsRevision")}
                          disabled={Boolean(reviewingDecision)}
                        >
                          {reviewingDecision === "NeedsRevision" && (
                            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                          )}
                          Request Revision
                        </Button>
                        <Button
                          type="button"
                          variant="destructive"
                          size="sm"
                          onClick={() => void handleReview("Rejected")}
                          disabled={Boolean(reviewingDecision)}
                        >
                          {reviewingDecision === "Rejected" && (
                            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                          )}
                          Reject
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => void handleReview("Approved")}
                          disabled={Boolean(reviewingDecision)}
                        >
                          {reviewingDecision === "Approved" && (
                            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                          )}
                          Approve
                        </Button>
                      </div>
                    </section>
                  ) : (
                    reviewSuccess && (
                      <div
                        role="status"
                        className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800"
                      >
                        <CheckCircle2 className="w-4 h-4 mt-0.5 flex-shrink-0" aria-hidden="true" />
                        <span>{reviewSuccess}</span>
                      </div>
                    )
                  )}
                </>
              ) : null}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
