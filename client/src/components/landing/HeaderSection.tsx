import Logo from "@/assets/PRBALOGO.svg";
import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";

const navLinks = [
  { label: "Home", href: "#home" },
  { label: "About", href: "#about" },
  { label: "Officers", href: "#officers" },
  { label: "Events", href: "#events" },
  { label: "Gallery", href: "#gallery" },
  { label: "News", href: "#news" },
  { label: "Contact", href: "#contact" },
];

// Height of the fixed header (h-16 = 64px mobile, md:h-20 = 80px desktop)
// used to offset the scroll so the target section isn't hidden underneath it.
const HEADER_OFFSET = {
  mobile: 64,
  desktop: 80,
};

export function HeaderSection() {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  const scrollToSection = (href: string) => {
    const targetId = href.replace("#", "");
    const target = document.getElementById(targetId);
    if (!target) return;

    const isDesktop = window.matchMedia("(min-width: 768px)").matches;
    const offset = isDesktop ? HEADER_OFFSET.desktop : HEADER_OFFSET.mobile;

    const targetPosition = target.getBoundingClientRect().top + window.scrollY - offset;

    window.scrollTo({
      top: targetPosition,
      behavior: "auto",
    });
  };

  const handleNavClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    e.preventDefault();
    setIsOpen(false);
    scrollToSection(href);
    // Keep the URL hash in sync without triggering the browser's
    // default (instant) jump-to-anchor behavior.
    window.history.pushState(null, "", href);
  };

  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-background/80 backdrop-blur-md border-b border-border">
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between gap-4 h-16 md:h-20">
          {/* Logo */}
          <a
            href="#home"
            className="flex items-center gap-2 min-w-0"
            onClick={(e) => handleNavClick(e, "#home")}
          >
            <div className="w-10 h-10 shrink-0 rounded-full gradient-hero flex items-center justify-center">
              <img src={Logo} alt="PRBA Logo" className="w-10 h-10" />
            </div>
            <span className="font-display text-xl xl:text-2xl text-foreground hidden sm:block leading-none">
              Philippine <span className="text-primary">Roll Ball Association</span>
            </span>
          </a>

          {/* Desktop Navigation (shown from lg to avoid tablet crowding) */}
          <nav className="hidden lg:flex items-center gap-5 xl:gap-8" aria-label="Main navigation">
            {navLinks.map((link) => (
              <a
                key={link.label}
                href={link.href}
                onClick={(e) => handleNavClick(e, link.href)}
                className="text-sm font-medium text-muted-foreground hover:text-primary transition-colors whitespace-nowrap"
              >
                {link.label}
              </a>
            ))}
          </nav>

          {/* CTA Button */}
          <div className="hidden lg:block shrink-0">
            <Link to="/login">
              <Button className="gradient-gold text-accent-foreground font-semibold shadow-gold hover:opacity-90 transition-opacity">
                Login
              </Button>
            </Link>
          </div>

          {/* Mobile / tablet menu toggle */}
          <button
            type="button"
            className="lg:hidden p-2 text-foreground rounded-lg hover:bg-muted transition-colors"
            onClick={() => setIsOpen((prev) => !prev)}
            aria-label={isOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={isOpen}
            aria-controls="mobile-navigation"
          >
            {isOpen ? <X size={24} aria-hidden="true" /> : <Menu size={24} aria-hidden="true" />}
          </button>
        </div>

        {/* Mobile Navigation */}
        {isOpen && (
          <nav
            id="mobile-navigation"
            aria-label="Mobile navigation"
            className="lg:hidden py-4 border-t border-border animate-fade-in max-h-[calc(100vh-4rem)] overflow-y-auto"
          >
            <div className="flex flex-col gap-4">
              {navLinks.map((link) => (
                <a
                  key={link.label}
                  href={link.href}
                  className="text-lg font-medium text-foreground hover:text-primary transition-colors"
                  onClick={(e) => handleNavClick(e, link.href)}
                >
                  {link.label}
                </a>
              ))}
              <Link to="/login" onClick={() => setIsOpen(false)}>
                <Button className="gradient-gold text-accent-foreground font-semibold shadow-gold w-full mt-2">
                  Login
                </Button>
              </Link>
            </div>
          </nav>
        )}
      </div>
    </header>
  );
}
