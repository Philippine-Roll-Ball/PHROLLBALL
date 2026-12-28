import { Button } from "@/components/ui/button";
import { Play, ChevronRight, Pause } from "lucide-react";
import { useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import heroBg from "@/assets/events/roll_ball_clinic_robinson.png";
import heroBg1 from "@/assets/events/roll_ball_clinic_robinson_2.png";
import heroBg2 from "@/assets/events/roll_ball_clinic_robinson_3.png";
import heroBg3 from "@/assets/events/roll_ball_clinic_robinson_4.png";

const YOUTUBE_URL = "https://www.youtube.com/@PhilippineRollball";

const slides = [
  {
    title: "PHILIPPINE",
    subtitle: "ROLL BALL",
    tagline: "Association",
    description:
      "Experience the thrill of Roll Ball – where speed, skill, and teamwork meet on wheels. Join the fastest growing sport in the Philippines.",
    badge: "Association Est. 2018",
    image: heroBg,
  },
  {
    title: "JOIN THE",
    subtitle: "MOVEMENT",
    tagline: "TODAY",
    description:
      "Be part of over 500 active players across 17 regions. Train with the best coaches and compete in national tournaments.",
    badge: "50+ Events Yearly",
    image: heroBg1,
  },
  {
    title: "COMPETE",
    subtitle: "EXCEL",
    tagline: "CHAMPION",
    description:
      "From grassroots to elite level competition. Represent the Philippines in international Roll Ball championships.",
    badge: "International Recognition",
    image: heroBg2,
  },
  {
    title: "COMPETE",
    subtitle: "EXCEL",
    tagline: "CHAMPION",
    description:
      "From roll ball clinic to elite level competition. Represent the Philippines in international Roll Ball championships.",
    badge: "International Recognition",
    image: heroBg3,
  },
];

export function HeroSection() {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isAutoPlaying, setIsAutoPlaying] = useState(true);
  const [isInteractionPaused, setIsInteractionPaused] = useState(false);

  const nextSlide = useCallback(() => {
    setCurrentSlide((prev) => (prev + 1) % slides.length);
  }, []);

  const prevSlide = useCallback(() => {
    setCurrentSlide((prev) => (prev - 1 + slides.length) % slides.length);
  }, []);

  const goToSlide = (index: number) => {
    setCurrentSlide(index);
  };

  useEffect(() => {
    if (!isAutoPlaying || isInteractionPaused) return;
    const interval = window.setInterval(nextSlide, 5000);
    return () => window.clearInterval(interval);
  }, [isAutoPlaying, isInteractionPaused, nextSlide]);

  const slide = slides[currentSlide];

  return (
    <section
      id="home"
      aria-roledescription="carousel"
      aria-label="PRBA highlights"
      className="relative min-h-[80vh] pt-20 md:pt-21 flex items-center overflow-hidden scroll-mt-16 md:scroll-mt-20"
      onMouseEnter={() => setIsInteractionPaused(true)}
      onMouseLeave={() => setIsInteractionPaused(false)}
      onFocusCapture={() => setIsInteractionPaused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setIsInteractionPaused(false);
        }
      }}
    >
      {/* Background Images with Transition */}
      {slides.map((s, index) => (
        <div
          key={index}
          aria-hidden="true"
          className="absolute inset-0 bg-cover bg-center bg-no-repeat transition-all duration-1000"
          style={{
            backgroundImage: `url(${s.image})`,
            backgroundPosition: "center top",
            opacity: currentSlide === index ? 1 : 0,
          }}
        />
      ))}

      {/* Dark Overlay */}
      <div
        className="absolute inset-0 bg-gradient-to-r from-foreground/90 via-foreground/60 to-foreground/40"
        aria-hidden="true"
      />

      <div className="container mx-auto px-4 py-12 relative z-10">
        <div className="grid lg:grid-cols-2 gap-8 items-center">
          {/* Left Content */}
          <div className="space-y-5">
            {/* Badge */}
            <div
              key={`badge-${currentSlide}`}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-accent/10 backdrop-blur-md border border-accent/30 animate-fade-in"
            >
              <span className="w-2 h-2 bg-accent rounded-full animate-pulse" aria-hidden="true" />
              <span className="text-xs font-semibold tracking-wider uppercase text-accent">
                {slide.badge}
              </span>
            </div>

            {/* Main Heading */}
            <div key={`heading-${currentSlide}`} className="animate-fade-in" aria-live="polite">
              <h1 className="font-display leading-[0.9] tracking-tight">
                <span className="block text-4xl sm:text-5xl md:text-6xl text-primary-foreground">
                  {slide.title}
                </span>
                <span className="block text-4xl sm:text-5xl md:text-6xl text-gradient-gold">
                  {slide.subtitle}
                </span>
                <span className="block text-xl sm:text-2xl md:text-3xl text-primary-foreground/80 mt-2">
                  {slide.tagline}
                </span>
              </h1>
            </div>

            {/* Subtitle */}
            <p
              key={`desc-${currentSlide}`}
              className="text-sm md:text-base text-primary-foreground/85 max-w-md leading-relaxed animate-fade-in"
              style={{ animationDelay: "0.1s" }}
            >
              {slide.description}
            </p>

            {/* CTA Buttons */}
            <div
              className="flex flex-wrap items-center gap-3 animate-fade-in"
              style={{ animationDelay: "0.2s" }}
            >
              <Button
                asChild
                size="default"
                className="gradient-gold text-accent-foreground font-bold px-6 py-5 shadow-gold hover:opacity-90 transition-all hover:scale-105 rounded-full"
              >
                <Link to="/register">
                  Get Started
                  <ChevronRight className="ml-1 h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
              <Button
                asChild
                size="default"
                variant="outline"
                className="bg-transparent border-2 border-primary-foreground/40 text-primary-foreground hover:bg-primary-foreground/10 font-semibold px-6 py-5 rounded-full backdrop-blur-sm"
              >
                <a href={YOUTUBE_URL} target="_blank" rel="noopener noreferrer">
                  <Play className="mr-1 h-4 w-4" aria-hidden="true" />
                  Watch Video
                </a>
              </Button>
            </div>

            {/* Carousel Indicators & Navigation */}
            <div className="flex items-center justify-between pt-4">
              <div className="flex items-center gap-0.5">
                {slides.map((_, index) => (
                  <button
                    key={index}
                    type="button"
                    onClick={() => goToSlide(index)}
                    className="flex h-6 w-6 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                    aria-label={`Go to slide ${index + 1} of ${slides.length}`}
                    aria-current={currentSlide === index ? "true" : undefined}
                  >
                    <span
                      className={`block h-1.5 rounded-full transition-all duration-500 ${
                        currentSlide === index
                          ? "w-5 bg-accent"
                          : "w-2.5 bg-primary-foreground/50 hover:bg-primary-foreground/80"
                      }`}
                    />
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setIsAutoPlaying((prev) => !prev)}
                  className="ml-1 flex h-9 w-9 items-center justify-center rounded-full border border-primary-foreground/30 text-primary-foreground hover:bg-primary-foreground/10 transition-all"
                  aria-label={isAutoPlaying ? "Pause slideshow" : "Play slideshow"}
                  aria-pressed={!isAutoPlaying}
                >
                  {isAutoPlaying ? (
                    <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </button>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={prevSlide}
                  className="w-10 h-10 rounded-full border border-primary-foreground/30 flex items-center justify-center text-primary-foreground hover:bg-primary-foreground/10 transition-all"
                  aria-label="Previous slide"
                >
                  <ChevronRight className="h-4 w-4 rotate-180" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={nextSlide}
                  className="w-10 h-10 rounded-full border border-primary-foreground/30 flex items-center justify-center text-primary-foreground hover:bg-primary-foreground/10 transition-all"
                  aria-label="Next slide"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
