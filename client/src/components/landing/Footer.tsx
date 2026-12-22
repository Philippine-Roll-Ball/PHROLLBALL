import { Link } from "react-router-dom";
import logo from "../../assets/PRBALOGO.svg";
import { Facebook, Youtube, Mail } from "lucide-react";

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

const CONTACT_EMAIL = "phil.rollball.fed.021023@gmail.com";

export function Footer() {
  return (
    <footer className="gradient-dark text-primary-foreground">
      {/* Main Footer */}
      <div className="container mx-auto px-4 py-16">
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-12">
          {/* Brand Section */}
          <div className="lg:col-span-2">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-12 h-12 rounded-full flex items-center justify-center bg-primary-foreground/10">
                <img src={logo} alt="Philippine Roll Ball Association logo" className="w-12 h-12" />
              </div>
              <div>
                <h3 className="font-display text-2xl">Philippine Roll Ball Association</h3>
                <p className="text-primary-foreground/70 text-sm">Official Website</p>
              </div>
            </div>
            <p className="text-primary-foreground/80 mb-6 max-w-sm">
              Promoting and developing the sport of Roll Ball across the Philippines.
              Join us in building a community of athletes, coaches, and enthusiasts.
            </p>
            <div className="flex gap-4">
              <a
                href="https://www.facebook.com/philippinerollballassociation"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Philippine Roll Ball Association on Facebook (opens in a new tab)"
                className="w-10 h-10 rounded-full bg-primary-foreground/10 flex items-center justify-center hover:bg-primary-foreground/20 transition-colors"
              >
                <Facebook className="w-5 h-5" aria-hidden="true" />
              </a>
              <a
                href="https://www.youtube.com/@PhilippineRollball"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Philippine Roll Ball Association on YouTube (opens in a new tab)"
                className="w-10 h-10 rounded-full bg-primary-foreground/10 flex items-center justify-center hover:bg-primary-foreground/20 transition-colors"
              >
                <Youtube className="w-5 h-5" aria-hidden="true" />
              </a>
              <a
                href={`mailto:${CONTACT_EMAIL}`}
                aria-label={`Email the Philippine Roll Ball Association at ${CONTACT_EMAIL}`}
                className="w-10 h-10 rounded-full bg-primary-foreground/10 flex items-center justify-center hover:bg-primary-foreground/20 transition-colors"
              >
                <Mail className="w-5 h-5" aria-hidden="true" />
              </a>
            </div>
          </div>

          {/* Links Sections */}
          <div>
            <h4 className="font-display text-lg mb-4">Association</h4>
            <ul className="space-y-3">
              {footerLinks.association.map((link) => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    className="text-primary-foreground/80 hover:text-accent transition-colors text-sm"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="font-display text-lg mb-4">Explore</h4>
            <ul className="space-y-3">
              {footerLinks.explore.map((link) => (
                <li key={link.label}>
                  {link.href.startsWith("#") ? (
                    <a
                      href={link.href}
                      className="text-primary-foreground/80 hover:text-accent transition-colors text-sm"
                    >
                      {link.label}
                    </a>
                  ) : (
                    <Link
                      to={link.href}
                      className="text-primary-foreground/80 hover:text-accent transition-colors text-sm"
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

      {/* Bottom Bar */}
      <div className="border-t border-primary-foreground/10">
        <div className="container mx-auto px-4 py-6">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4 text-sm text-primary-foreground/75">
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
