import { useQuery } from "@tanstack/react-query";
import { AlertCircle, Building2, Mail, MapPin, Phone, RefreshCw } from "lucide-react";
import { listPublicOrganizations } from "@/services/publicSiteService";
import { getApiErrorMessage } from "@/lib/apiError";

export function OrganizationsSection() {
  const organizationsQuery = useQuery({
    queryKey: ["public-organizations"],
    queryFn: () => listPublicOrganizations(),
  });

  const organizations = organizationsQuery.data ?? [];

  return (
    <section id="organizations" className="scroll-mt-16 bg-muted/40 py-20 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <span className="mb-3 block text-sm font-medium uppercase tracking-widest text-primary">
            Affiliates
          </span>
          <h2 className="font-display text-3xl font-extrabold text-foreground sm:text-4xl">
            PRBA Organizations
          </h2>
          <p className="mt-3 text-base text-muted-foreground">
            Approved Roll Ball organizations across the Philippines.
          </p>
        </div>

        {organizationsQuery.isLoading ? (
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" role="status" aria-live="polite">
            {[0, 1, 2].map((item) => (
              <div key={item} className="h-48 animate-pulse rounded-2xl border border-border bg-card/60" />
            ))}
            <span className="sr-only">Loading organizations...</span>
          </div>
        ) : organizationsQuery.isError ? (
          <div
            role="alert"
            className="mx-auto mt-10 max-w-xl rounded-2xl border border-destructive/30 bg-destructive/5 p-6 text-center"
          >
            <AlertCircle className="mx-auto mb-2 h-6 w-6 text-destructive" aria-hidden="true" />
            <p className="text-sm text-muted-foreground">
              {getApiErrorMessage(organizationsQuery.error, "Organizations could not be loaded.")}
            </p>
            <button
              type="button"
              onClick={() => void organizationsQuery.refetch()}
              className="mt-3 inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-sm font-medium text-foreground hover:border-primary/40"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Retry
            </button>
          </div>
        ) : organizations.length === 0 ? (
          <div className="mx-auto mt-10 max-w-xl rounded-2xl border border-dashed border-border bg-card p-10 text-center">
            <Building2 className="mx-auto mb-3 h-8 w-8 text-muted-foreground" aria-hidden="true" />
            <p className="font-medium text-foreground">No approved organizations yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Approved PRBA organizations will be listed here.
            </p>
          </div>
        ) : (
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {organizations.map((org) => (
              <article key={org.organizationID} className="rounded-2xl border border-border bg-card p-6">
                <div className="flex items-start gap-3">
                  {org.logoUrl ? (
                    <img
                      src={org.logoUrl}
                      alt={`${org.name} logo`}
                      className="h-12 w-12 rounded-full border border-border object-cover"
                      loading="lazy"
                    />
                  ) : (
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                      <Building2 className="h-5 w-5" aria-hidden="true" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <h3 className="font-display text-lg font-bold text-foreground">{org.name}</h3>
                    {org.acronym && <p className="text-xs font-medium text-muted-foreground">{org.acronym}</p>}
                  </div>
                </div>

                {org.description && (
                  <p className="mt-4 text-sm leading-relaxed text-muted-foreground">{org.description}</p>
                )}

                <div className="mt-4 space-y-1.5 text-sm text-muted-foreground">
                  <div className="flex items-start gap-2">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{org.address}</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <Mail className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <a href={`mailto:${org.contactEmail}`} className="break-all text-primary hover:underline">
                      {org.contactEmail}
                    </a>
                  </div>
                  <div className="flex items-start gap-2">
                    <Phone className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{org.contactPhone}</span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
