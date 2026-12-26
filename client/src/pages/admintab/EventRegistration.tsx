import { useState } from "react";
import { Navigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Calendar, CheckCircle2, Loader2, MapPin, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hook/useAuth";
import { isSuperAdmin } from "@/lib/jwt";
import { listPublicEvents } from "@/services/publicSiteService";
import {
  createEventRegistration,
  deleteEventRegistration,
  listEventRegistrations,
  type EventRegistration,
} from "@/services/contentService";
import { listPlayers } from "@/services/playerService";
import { formatDateTimeValue, formatEventDateRange } from "@/lib/contentDate";
import { getApiErrorMessage } from "@/lib/apiError";
import { ErrorPanel, InlineAlert, LoadingPanel, Modal, StatusBadge, inputClass, labelClass } from "./content/shared";

export default function EventRegistrationPage() {
  const { role } = useAuth();
  const queryClient = useQueryClient();
  const [selectedEventId, setSelectedEventId] = useState<number | null>(null);
  const [selectedPlayers, setSelectedPlayers] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const eventsQuery = useQuery({
    queryKey: ["public-events"],
    queryFn: () => listPublicEvents(),
    enabled: !isSuperAdmin(role),
  });
  const registrationsQuery = useQuery({
    queryKey: ["event-registrations", "own"],
    queryFn: () => listEventRegistrations(),
    enabled: !isSuperAdmin(role),
  });
  const playersQuery = useQuery({
    queryKey: ["players", "org-event-registration"],
    queryFn: () => listPlayers({ page: 1, pageSize: 100 }),
    enabled: !isSuperAdmin(role),
  });

  const createMutation = useMutation({
    mutationFn: ({ eventId, playerIds, eventNotes }: { eventId: number; playerIds: string[]; eventNotes: string | null }) =>
      createEventRegistration(eventId, { playerUserIDs: playerIds, notes: eventNotes }),
  });
  const deleteMutation = useMutation({ mutationFn: (registrationId: number) => deleteEventRegistration(registrationId) });

  if (isSuperAdmin(role)) {
    return <Navigate to="/admin/content?tab=registrations" replace />;
  }

  const events = eventsQuery.data ?? [];
  const registrations = registrationsQuery.data ?? [];
  const players = playersQuery.data?.items ?? [];
  const selectedEvent = events.find((event) => event.eventID === selectedEventId) ?? null;
  const registrationByEvent = new Map<number, EventRegistration>(
    registrations.map((registration) => [registration.eventID, registration])
  );

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["event-registrations"] });

  const openRegistration = (eventId: number) => {
    setSelectedEventId(eventId);
    setSelectedPlayers([]);
    setNotes("");
    setModalError(null);
  };

  const togglePlayer = (userId: string) => {
    setSelectedPlayers((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedEvent) return;
    setSubmitting(true);
    setModalError(null);
    try {
      await createMutation.mutateAsync({
        eventId: selectedEvent.eventID,
        playerIds: selectedPlayers,
        eventNotes: notes.trim() || null,
      });
      setSelectedEventId(null);
      setSuccessMessage(`Your organization is registered for "${selectedEvent.title}".`);
      await refresh();
    } catch (error) {
      setModalError(getApiErrorMessage(error, "Unable to register for this event."));
    } finally {
      setSubmitting(false);
    }
  };

  const handleWithdraw = async (registration: EventRegistration) => {
    if (!window.confirm(`Withdraw ${registration.organizationName} from "${registration.eventTitle}"?`)) return;
    setActionError(null);
    try {
      await deleteMutation.mutateAsync(registration.registrationID);
      setSuccessMessage("Event registration withdrawn.");
      await refresh();
    } catch (error) {
      setActionError(getApiErrorMessage(error, "Unable to withdraw the registration."));
    }
  };

  const isLoading = eventsQuery.isLoading || registrationsQuery.isLoading;
  const isError = eventsQuery.isError || registrationsQuery.isError;
  const loadError = eventsQuery.error ?? registrationsQuery.error;

  return (
    <div className="space-y-6 p-4 sm:p-6">
      {successMessage && <InlineAlert type="success">{successMessage}</InlineAlert>}
      {actionError && <InlineAlert type="error">{actionError}</InlineAlert>}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold text-foreground">Event Registration</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Register your organization and its players for published PRBA events.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            void eventsQuery.refetch();
            void registrationsQuery.refetch();
            void playersQuery.refetch();
          }}
          disabled={eventsQuery.isFetching || registrationsQuery.isFetching}
        >
          <RefreshCw className={`h-4 w-4 ${eventsQuery.isFetching || registrationsQuery.isFetching ? "animate-spin" : ""}`} aria-hidden="true" />
          Refresh
        </Button>
      </div>

      {isLoading ? (
        <LoadingPanel label="Loading events..." />
      ) : isError ? (
        <ErrorPanel
          message={getApiErrorMessage(loadError, "Unable to load events and registrations.")}
          onRetry={() => {
            void eventsQuery.refetch();
            void registrationsQuery.refetch();
          }}
        />
      ) : (
        <>
          <section className="space-y-4">
            <h3 className="font-display text-xl text-foreground">Published Events</h3>
            {events.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center">
                <Calendar className="mx-auto mb-3 h-8 w-8 text-muted-foreground" aria-hidden="true" />
                <p className="font-medium text-foreground">No published events yet</p>
                <p className="mt-1 text-sm text-muted-foreground">Check back when PRBA announces new events.</p>
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {events.map((event) => {
                  const registration = registrationByEvent.get(event.eventID);
                  const deadlinePassed =
                    event.registrationDeadline != null &&
                    new Date(event.registrationDeadline).getTime() < Date.now();
                  const canRegister =
                    event.registrationEnabled && !deadlinePassed && !registration;

                  return (
                    <article key={event.eventID} className="flex flex-col overflow-hidden rounded-xl border border-border bg-card">
                      <div className="h-36 bg-muted">
                        {event.imageUrl ? (
                          <img src={event.imageUrl} alt={event.title} className="h-full w-full object-cover" loading="lazy" />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-primary/20 to-secondary/20">
                            <Calendar className="h-8 w-8 text-primary/60" aria-hidden="true" />
                          </div>
                        )}
                      </div>
                      <div className="flex flex-1 flex-col p-4">
                        <div className="flex flex-wrap items-center gap-2">
                          {event.categoryName && (
                            <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                              {event.categoryName}
                            </span>
                          )}
                          <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                            {event.isUpcoming ? "Upcoming" : "Past"}
                          </span>
                        </div>
                        <h4 className="mt-2 font-display text-lg font-bold text-foreground">{event.title}</h4>
                        <p className="mt-1 text-xs font-medium text-flag-red">
                          {formatEventDateRange(event.startDate, event.endDate)}
                        </p>
                        {event.location && (
                          <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
                            <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" /> {event.location}
                          </p>
                        )}
                        {event.description && (
                          <p className="mt-2 line-clamp-3 text-sm text-muted-foreground">{event.description}</p>
                        )}

                        <div className="mt-auto pt-4">
                          {registration ? (
                            <div className="space-y-2">
                              <p className="flex items-center gap-2 text-sm font-medium text-emerald-800">
                                <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Registered
                              </p>
                              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                Status: <StatusBadge status={registration.statusName} />
                              </div>
                              {registration.reviewRemarks && (
                                <p className="text-xs text-muted-foreground">{registration.reviewRemarks}</p>
                              )}
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => void handleWithdraw(registration)}
                              >
                                Withdraw registration
                              </Button>
                            </div>
                          ) : canRegister ? (
                            <Button type="button" size="sm" onClick={() => openRegistration(event.eventID)}>
                              Register organization
                            </Button>
                          ) : (
                            <p className="text-sm text-muted-foreground">
                              {deadlinePassed
                                ? "Registration deadline passed"
                                : "Registration is closed for this event"}
                            </p>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          <section className="space-y-4">
            <h3 className="font-display text-xl text-foreground">My Organization&apos;s Registrations</h3>
            {registrations.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">
                Your organization has not registered for any events yet.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-border bg-card">
                <table className="w-full min-w-[800px] table-auto">
                  <caption className="sr-only">Your organization&apos;s event registrations</caption>
                  <thead>
                    <tr className="bg-muted/50 text-left text-sm">
                      <th scope="col" className="px-4 py-3 font-medium">Event</th>
                      <th scope="col" className="px-4 py-3 font-medium">Players</th>
                      <th scope="col" className="px-4 py-3 font-medium">Status</th>
                      <th scope="col" className="px-4 py-3 font-medium">Registered</th>
                      <th scope="col" className="px-4 py-3 text-right font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {registrations.map((registration) => (
                      <tr key={registration.registrationID} className="border-t">
                        <td className="px-4 py-3 align-top">
                          <p className="font-medium text-foreground">{registration.eventTitle}</p>
                          {registration.notes && <p className="mt-0.5 text-xs text-muted-foreground">{registration.notes}</p>}
                        </td>
                        <td className="max-w-xs px-4 py-3 align-top text-sm text-muted-foreground">
                          {registration.players.length > 0
                            ? registration.players.map((player) => player.fullName).join(", ")
                            : "No players selected"}
                        </td>
                        <td className="px-4 py-3 align-top">
                          <StatusBadge status={registration.statusName} />
                        </td>
                        <td className="px-4 py-3 align-top text-sm text-muted-foreground">
                          {formatDateTimeValue(registration.registeredAt)}
                        </td>
                        <td className="px-4 py-3 align-top text-right">
                          <Button type="button" variant="outline" size="sm" onClick={() => void handleWithdraw(registration)}>
                            Withdraw
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      {selectedEvent && (
        <Modal title={`Register for ${selectedEvent.title}`} onClose={() => !submitting && setSelectedEventId(null)}>
          <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4">
            {modalError && <InlineAlert type="error">{modalError}</InlineAlert>}
            <div className="rounded-lg border border-border p-4 text-sm">
              <p className="font-medium text-foreground">{selectedEvent.title}</p>
              <p className="mt-1 text-muted-foreground">
                {formatEventDateRange(selectedEvent.startDate, selectedEvent.endDate)}
                {selectedEvent.location ? ` · ${selectedEvent.location}` : ""}
              </p>
            </div>

            <div>
              <p className={labelClass}>Select players from your organization (optional)</p>
              {players.length === 0 ? (
                <p className="text-sm text-muted-foreground">No players are linked to your organization yet.</p>
              ) : (
                <div className="max-h-60 space-y-2 overflow-y-auto rounded-lg border border-border p-3">
                  {players.map((player) => (
                    <label key={player.userID} className="flex items-start gap-2 text-sm text-foreground">
                      <input
                        type="checkbox"
                        checked={selectedPlayers.includes(player.userID)}
                        onChange={() => togglePlayer(player.userID)}
                        className="mt-0.5 h-4 w-4"
                      />
                      <span>
                        {player.fullName}
                        {player.playerNumber ? ` · ${player.playerNumber}` : ""}
                      </span>
                    </label>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label htmlFor="registration-notes" className={labelClass}>Notes for PRBA (optional)</label>
              <textarea
                id="registration-notes"
                rows={3}
                maxLength={1000}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                className={`${inputClass} resize-y`}
              />
            </div>

            <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
              <Button type="button" variant="outline" onClick={() => setSelectedEventId(null)} disabled={submitting}>Cancel</Button>
              <Button type="submit" disabled={submitting}>
                {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                Submit registration
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
