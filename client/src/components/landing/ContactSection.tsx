import { Facebook, Mail, MapPin } from "lucide-react";

type ContactLine = {
  text: string;
  href?: string;
  external?: boolean;
};

type ContactItem = {
  icon: typeof Mail;
  label: string;
  lines: ContactLine[];
};

const CONTACT_INFO: ContactItem[] = [
  {
    icon: Mail,
    label: "Email",
    lines: [
      {
        text: "phil.rollball.fed.021023@gmail.com",
        href: "mailto:phil.rollball.fed.021023@gmail.com",
      },
      {
        text: "rollball.pilipinas0525@gmail.com",
        href: "mailto:rollball.pilipinas0525@gmail.com",
      },
    ],
  },
  {
    icon: MapPin,
    label: "Location",
    lines: [{ text: "Metro Manila, Philippines" }],
  },
  {
    icon: Facebook,
    label: "Facebook",
    lines: [
      {
        text: "Philippine Roll Ball Association",
        href: "https://www.facebook.com/philippinerollballassociation",
        external: true,
      },
    ],
  },
];

const MAP_EMBED_URL =
  "https://www.google.com/maps?ll=14.702275,121.071471&z=13&t=m&hl=en-US&gl=US&mapclient=embed&cid=18412946883158036198&output=embed";

export function ContactSection() {
  return (
    <section id="contact" className="scroll-mt-16 md:scroll-mt-20 bg-background py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="text-center max-w-2xl mx-auto">
          <span className="text-primary font-medium text-sm uppercase tracking-widest mb-4 block">
            Get In Touch
          </span>
          <h2 className="font-display text-3xl font-extrabold text-foreground sm:text-4xl">
            Contact Us
          </h2>
          <p className="mt-4 text-lg text-muted-foreground">
            Reach out to PRBA for partnerships, events, or general inquiries.
          </p>
        </div>

        <div className="mt-16 grid lg:grid-cols-2 gap-8 items-stretch">
          {/* Left - Contact Details */}
          <div className="space-y-4">
            {CONTACT_INFO.map((item) => (
              <div
                key={item.label}
                className="bg-card border border-border rounded-2xl p-6 flex items-start gap-4 group hover:border-primary/30 transition-all duration-300"
              >
                <div className="w-12 h-12 shrink-0 rounded-full bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-colors">
                  <item.icon className="w-5 h-5 text-primary" aria-hidden="true" />
                </div>
                <div className="min-w-0 space-y-1">
                  <div className="text-foreground font-medium text-sm mb-1">{item.label}</div>
                  {item.lines.map((line) =>
                    line.href ? (
                      <p key={line.text} className="text-sm break-words leading-6">
                        <a
                          href={line.href}
                          target={line.external ? "_blank" : undefined}
                          rel={line.external ? "noopener noreferrer" : undefined}
                          className="inline-flex min-h-6 items-center text-primary hover:underline underline-offset-2"
                        >
                          {line.text}
                        </a>
                      </p>
                    ) : (
                      <p key={line.text} className="text-muted-foreground text-sm">
                        {line.text}
                      </p>
                    )
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Right - Google Map */}
          <div className="rounded-2xl overflow-hidden border border-border min-h-[320px] lg:min-h-0">
            <iframe
              src={MAP_EMBED_URL}
              title="PRBA Location Map"
              className="w-full h-full min-h-[320px]"
              style={{ border: 0 }}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
