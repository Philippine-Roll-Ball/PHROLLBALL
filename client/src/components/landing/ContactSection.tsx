import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertCircle, CheckCircle2, Loader2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  listPublicContactChannels,
  submitContactInquiry,
  type PublicContactChannel,
} from "@/services/publicSiteService";
import { ContentIcon } from "@/lib/contentIcons";
import { getApiErrorMessage } from "@/lib/apiError";

const EMPTY_FORM = {
  name: "",
  email: "",
  phone: "",
  subject: "",
  message: "",
  website: "",
};

function ChannelCard({ channel }: { channel: PublicContactChannel }) {
  const isExternal = Boolean(channel.link && /^https?:\/\//i.test(channel.link));

  return (
    <div className="flex items-start gap-4 rounded-2xl border border-border bg-card p-6 transition-all duration-300 hover:border-primary/30">
      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary/10 transition-colors group-hover:bg-primary/20">
        <ContentIcon name={channel.icon} className="h-5 w-5 text-primary" />
      </div>
      <div className="min-w-0 space-y-1">
        <div className="mb-1 text-sm font-medium text-foreground">{channel.label}</div>
        {channel.link ? (
          <p className="break-words text-sm leading-6">
            <a
              href={channel.link}
              target={isExternal ? "_blank" : undefined}
              rel={isExternal ? "noopener noreferrer" : undefined}
              className="inline-flex min-h-6 items-center text-primary underline-offset-2 hover:underline"
            >
              {channel.value}
            </a>
          </p>
        ) : (
          <p className="break-words text-sm text-muted-foreground">{channel.value}</p>
        )}
      </div>
    </div>
  );
}

export function ContactSection() {
  const [form, setForm] = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const channelsQuery = useQuery({
    queryKey: ["public-contact-channels"],
    queryFn: () => listPublicContactChannels(),
  });

  const channels = channelsQuery.data ?? [];
  const cardChannels = channels.filter((channel) => channel.displayType !== "Map");
  const mapChannel = channels.find(
    (channel) => channel.displayType === "Map" && Boolean(channel.link)
  );

  const updateField = (field: keyof typeof EMPTY_FORM, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    setSuccessMessage(null);

    const name = form.name.trim();
    const email = form.email.trim();
    const subject = form.subject.trim();
    const message = form.message.trim();

    if (!name || !email || !subject || !message) {
      setFormError("Please fill in your name, email, subject, and message.");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setFormError("Please enter a valid email address.");
      return;
    }

    setSubmitting(true);
    try {
      const result = await submitContactInquiry({
        name,
        email,
        phone: form.phone.trim() || undefined,
        subject,
        message,
        website: form.website,
      });
      setSuccessMessage(result.message || "Thank you! Your inquiry has been submitted.");
      setForm({ ...EMPTY_FORM });
    } catch (error) {
      setFormError(getApiErrorMessage(error, "Unable to submit your inquiry right now."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section id="contact" className="scroll-mt-16 md:scroll-mt-20 bg-background py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <span className="mb-4 block text-sm font-medium uppercase tracking-widest text-primary">
            Get In Touch
          </span>
          <h2 className="font-display text-3xl font-extrabold text-foreground sm:text-4xl">
            Contact Us
          </h2>
          <p className="mt-4 text-lg text-muted-foreground">
            Reach out to PRBA for partnerships, events, or general inquiries.
          </p>
        </div>

        {channelsQuery.isLoading ? (
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" role="status" aria-live="polite">
            {[0, 1, 2].map((item) => (
              <div key={item} className="h-28 animate-pulse rounded-2xl border border-border bg-card/60" />
            ))}
            <span className="sr-only">Loading contact details...</span>
          </div>
        ) : channelsQuery.isError ? (
          <div
            role="alert"
            className="mx-auto mt-12 flex max-w-2xl items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Contact details could not be loaded right now. You can still send us a message using the
              form below.
            </span>
          </div>
        ) : cardChannels.length > 0 ? (
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {cardChannels.map((channel) => (
              <ChannelCard key={channel.channelID} channel={channel} />
            ))}
          </div>
        ) : null}

        <div className={`mt-12 grid items-stretch gap-8 ${mapChannel ? "lg:grid-cols-2" : ""}`}>
          <div className={mapChannel ? "" : "mx-auto w-full max-w-2xl"}>
            <div className="rounded-2xl border border-border bg-card p-6 sm:p-8">
              <h3 className="font-display text-xl font-bold text-foreground">Send us a message</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Fill out the form and the PRBA team will get back to you.
              </p>

              {successMessage && (
                <div
                  role="status"
                  className="mt-4 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{successMessage}</span>
                </div>
              )}

              {formError && (
                <div
                  role="alert"
                  className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{formError}</span>
                </div>
              )}

              <form onSubmit={(event) => void handleSubmit(event)} className="mt-5 space-y-4" noValidate>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="contact-name" className="mb-1 block text-sm font-medium text-foreground">
                      Name <span className="text-destructive">*</span>
                    </label>
                    <input
                      id="contact-name"
                      name="name"
                      type="text"
                      autoComplete="name"
                      required
                      maxLength={100}
                      value={form.name}
                      onChange={(event) => updateField("name", event.target.value)}
                      className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    />
                  </div>
                  <div>
                    <label htmlFor="contact-email" className="mb-1 block text-sm font-medium text-foreground">
                      Email <span className="text-destructive">*</span>
                    </label>
                    <input
                      id="contact-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      required
                      maxLength={100}
                      value={form.email}
                      onChange={(event) => updateField("email", event.target.value)}
                      className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="contact-phone" className="mb-1 block text-sm font-medium text-foreground">
                      Phone <span className="text-muted-foreground">(optional)</span>
                    </label>
                    <input
                      id="contact-phone"
                      name="phone"
                      type="tel"
                      autoComplete="tel"
                      maxLength={20}
                      value={form.phone}
                      onChange={(event) => updateField("phone", event.target.value)}
                      className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    />
                  </div>
                  <div>
                    <label htmlFor="contact-subject" className="mb-1 block text-sm font-medium text-foreground">
                      Subject <span className="text-destructive">*</span>
                    </label>
                    <input
                      id="contact-subject"
                      name="subject"
                      type="text"
                      required
                      maxLength={150}
                      value={form.subject}
                      onChange={(event) => updateField("subject", event.target.value)}
                      className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="contact-message" className="mb-1 block text-sm font-medium text-foreground">
                    Message <span className="text-destructive">*</span>
                  </label>
                  <textarea
                    id="contact-message"
                    name="message"
                    required
                    rows={5}
                    maxLength={4000}
                    value={form.message}
                    onChange={(event) => updateField("message", event.target.value)}
                    className="w-full resize-y rounded-lg border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                </div>

                {/* Honeypot field for bots; hidden from real visitors. */}
                <div className="hidden" aria-hidden="true">
                  <label htmlFor="contact-website">Website</label>
                  <input
                    id="contact-website"
                    name="website"
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={form.website}
                    onChange={(event) => updateField("website", event.target.value)}
                  />
                </div>

                <Button type="submit" disabled={submitting} className="w-full sm:w-auto">
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Send className="h-4 w-4" aria-hidden="true" />
                  )}
                  {submitting ? "Sending..." : "Send message"}
                </Button>
              </form>
            </div>
          </div>

          {mapChannel && (
            <div className="min-h-[320px] overflow-hidden rounded-2xl border border-border">
              <iframe
                src={mapChannel.link ?? ""}
                title={mapChannel.value || "PRBA Location Map"}
                className="h-full min-h-[320px] w-full"
                style={{ border: 0 }}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
