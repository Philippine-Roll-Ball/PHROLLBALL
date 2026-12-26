import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import logo from "../../assets/PRBALOGO.svg";
import { Facebook, Youtube, Mail, Globe } from "lucide-react";
import { listPublicContactChannels } from "@/services/publicSiteService";

const footerLinks = {
  association: [
    { label: "About Roll Ball", href: "#about" },
    { label: "Our Officers", href: "#officers" },
    { label: "Events", href: "#events" },
    { label: "Gallery", href: "#gallery" },
  ],
  explore: [
    { label: "Latest News", href: "#news" },
    { label: "Contact Us", href: "#contact" },
    { label: "Become a Member", href: "/register" },
    { label: "Admin Login", href: "/login" },
  ],
};

const SOCIAL_ICONS = {
  facebook: Facebook,
  youtube: Youtube,
  mail: Mail,
  globe: Globe,
} as const;

export function Footer() {
  const channelsQuery = useQuery({
    queryKey: ["public-contact-channels"],
    queryFn: () => listPublicContactChannels(),
  });

  const socialChannels = (channelsQuery.data ?? []).filter(
    (channel) => channel.icon && channel.link && channel.icon in SOCIAL_ICONS
  );

  return (
    <footer className="gradient-dark text-primary-foreground">
      <div className="container mx-auto px-4 py-16">
        <div className="grid gap-12 md:grid-cols-2 lg:grid-cols-4">
          <div className="lg:col-span-2">
            <div className="mb-6 flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary-foreground/10">
                <img src={logo} alt="Philippine Roll Ball Association logo" className="h-12 w-12" />
              </div>
              <div>
                <h3 className="font-display text-2xl">Philippine Roll Ball Association</h3>
                <p className="text-sm text-primary-foreground/70">Official Website</p>
              </div>
            </div>
            <p className="mb-6 max-w-sm text-primary-foreground/80">
              Promoting and developing the sport of Roll Ball across the Philippines. Join us in
              building a community of athletes, coaches, and enthusiasts.
            </p>
            {socialChannels.length > 0 && (
              <div className="flex gap-4">
                {socialChannels.map((channel) => {
                  const Icon = SOCIAL_ICONS[channel.icon as keyof typeof SOCIAL_ICONS];
                  const isExternal = /^https?:\/\//i.test(channel.link ?? "");
                  return (
                    <a
                      key={channel.channelID}
                      href={channel.link ?? "#"}
                      target={isExternal ? "_blank" : undefined}
                      rel={isExternal ? "noopener noreferrer" : undefined}
                      aria-label={`${channel.label}: ${channel.value}${isExternal ? " (opens in a new tab)" : ""}`}
                      className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-foreground/10 transition-colors hover:bg-primary-foreground/20"
                    >
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </a>
                  );
                })}
              </div>
            )}
          </div>

          <div>
            <h4 className="mb-4 font-display text-lg">Association</h4>
            <ul className="space-y-3">
              {footerLinks.association.map((link) => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    className="text-sm text-primary-foreground/80 transition-colors hover:text-accent"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="mb-4 font-display text-lg">Explore</h4>
            <ul className="space-y-3">
              {footerLinks.explore.map((link) => (
                <li key={link.label}>
                  {link.href.startsWith("#") ? (
                    <a
                      href={link.href}
                      className="text-sm text-primary-foreground/80 transition-colors hover:text-accent"
                    >
                      {link.label}
                    </a>
                  ) : (
                    <Link
                      to={link.href}
                      className="text-sm text-primary-foreground/80 transition-colors hover:text-accent"
                    >
                      {link.label}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      <div className="border-t border-primary-foreground/10">
        <div className="container mx-auto px-4 py-6">
          <div className="flex flex-col items-center justify-between gap-4 text-sm text-primary-foreground/75 md:flex-row">
            <p>© 2026 Philippine Roll Ball Association. All rights reserved.</p>
            <p className="text-primary-foreground/70">
              Official website of the Philippine Roll Ball Association (PRBA)
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
