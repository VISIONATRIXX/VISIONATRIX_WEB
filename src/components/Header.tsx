"use client";

import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Image from "next/image";

interface HeaderProps {
  activeSection: string;
  onNavClick: (sectionId: string) => void;
}

export default function Header({ activeSection, onNavClick }: HeaderProps) {
  const [scrolled, setScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const progressBarRef = useRef<HTMLDivElement>(null);

  // Disable body scroll when mobile menu is open & close on Escape
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isMobileMenuOpen) {
        setIsMobileMenuOpen(false);
      }
    };

    if (isMobileMenuOpen) {
      document.body.style.overflow = "hidden";
      window.addEventListener("keydown", handleKeyDown);
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isMobileMenuOpen]);

  useEffect(() => {
    const docHeightRef = { current: 1 };

    const updateDocHeight = () => {
      docHeightRef.current = (document.documentElement.scrollHeight - window.innerHeight) || 1;
    };

    const handleScroll = () => {
      const scrollTop = window.scrollY;

      if (scrollTop > 20) {
        setScrolled(true);
      } else {
        setScrolled(false);
      }

      // Calculate scroll progress percentage utilizing cached docHeight
      const progress = Math.max(0, Math.min(100, (scrollTop / docHeightRef.current) * 100));

      if (progressBarRef.current) {
        progressBarRef.current.style.width = `${progress}%`;
      }
    };

    updateDocHeight();
    handleScroll();

    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("resize", updateDocHeight, { passive: true });

    return () => {
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", updateDocHeight);
    };
  }, []);

  const navItems = [
    { label: "HOME", id: "home" },
    { label: "STUDIO", id: "studio" },
    { label: "SERVICES", id: "services" },
    { label: "SHOWCASE", id: "works" },
    { label: "PROCESS", id: "process" },
    { label: "FAQ", id: "faq" },
    { label: "CONTACT", id: "contact" },
  ];

  // Helper to check if item is active
  const isItemActive = (item: typeof navItems[0]) => {
    if (item.id === activeSection) return true;
    // Map process sub-sections (process, engine-stack, feedback) to PROCESS
    if (item.id === "process" && ["process", "engine-stack", "feedback"].includes(activeSection)) return true;
    return false;
  };

  return (
    <>
      <motion.header
        className={`fixed top-0 left-0 right-0 z-[9995] transition-all duration-300 ${scrolled
          ? "bg-[#0b0b0f]/85 border-b border-[#c5a880]/15 py-[18px] shadow-lg shadow-black/10"
          : "bg-[#0b0b0f]/35 border-b border-transparent py-[26px]"
          }`}
        style={{
          backdropFilter: scrolled ? "blur(12px)" : "blur(4px)",
          WebkitBackdropFilter: scrolled ? "blur(12px)" : "blur(4px)",
        }}
        initial={{ y: -100, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.6, ease: "easeOut" as const }}
      >
        {/* Top Gold Gradient Border (Background Line) */}
        <div className="absolute top-0 left-0 right-0 h-[1.5px] bg-gradient-to-r from-[#7c5f35] via-[#e2cbb0] via-[#7c5f35] via-[#e2cbb0] to-[#7c5f35] opacity-25 z-40" />

        {/* Top Scroll Progress Bar */}
        <div
          ref={progressBarRef}
          className="absolute top-0 left-0 h-[2px] bg-gradient-to-r from-[#7c5f35] via-[#e2cbb0] via-[#7c5f35] via-[#e2cbb0] to-[#7c5f35] shadow-[0_0_8px_rgba(197,168,128,0.6)] z-50 will-change-[width]"
          style={{ width: "0%" }}
        />

        <div className="max-w-[1440px] mx-auto px-6 md:px-12 flex items-center justify-between">
          {/* Logo and Brand Name */}
          <button
            type="button"
            className="flex items-center gap-3.5 cursor-pointer group focus:outline-none focus-visible:ring-1 focus-visible:ring-[#c5a880] rounded-sm"
            onClick={() => onNavClick("home")}
            data-cursor="home"
            aria-label="Visionatrix Home"
          >
            {/* Actual LOGO.png */}
            <div className="relative w-10 h-10 transition-transform duration-300 group-hover:scale-110">
              <Image
                src="/LOGO.png"
                alt="Visionatrix Logo"
                fill
                sizes="40px"
                priority
                className="object-contain"
              />
            </div>
            <span className="font-display tracking-[0.25em] text-white text-base md:text-[17px] group-hover:text-[#c5a880] transition-colors duration-300 font-medium">
              VISIONATRIX
            </span>
          </button>

          {/* Navigation Links */}
          <nav aria-label="Primary Navigation" className="hidden lg:flex items-center gap-8 xl:gap-11">
            {navItems.map((item, idx) => {
              const active = isItemActive(item);
              return (
                <a
                  key={idx}
                  href={`#${item.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavClick(item.id);
                  }}
                  data-cursor={`goto ${item.label.toLowerCase()}`}
                  aria-label={`Navigate to ${item.label}`}
                  className={`font-outfit text-[12.5px] tracking-[0.18em] transition-colors duration-300 cursor-pointer ${active
                    ? "text-white font-semibold"
                    : "text-[#94a3b8] hover:text-white"
                    } nav-link-underline ${active ? "active" : ""}`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          {/* Right Section: CTA & Mobile Menu Toggle */}
          <div className="flex items-center gap-4">
            {/* Get Started CTA */}
            <div className="hidden sm:flex items-center">
              <button
                onClick={() => onNavClick("contact")}
                data-cursor="get started"
                aria-label="Get Started with project proposal"
                className="border border-[#c5a880] hover:border-[#e2cbb0] bg-transparent hover:bg-[#c5a880]/10 text-[#c5a880] hover:text-[#e2cbb0] font-outfit text-[11.5px] tracking-[0.2em] px-6 py-3 rounded-sm transition-all duration-300 flex items-center gap-2.5 group cursor-pointer"
              >
                <span>GET STARTED</span>
                <span className="transition-transform duration-300 group-hover:translate-x-1">→</span>
              </button>
            </div>

            {/* Mobile menu trigger */}
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              data-cursor={isMobileMenuOpen ? "close menu" : "open menu"}
              className="flex lg:hidden flex-col items-center justify-center w-10 h-10 border border-[#c5a880]/35 rounded-sm bg-[#121217]/80 text-[#c5a880] cursor-pointer z-[10005] relative focus:outline-none"
              aria-label="Toggle mobile menu"
            >
              <div className="relative w-5 h-4 flex flex-col justify-between items-center">
                <motion.span
                  animate={isMobileMenuOpen ? { rotate: 45, y: 7.25 } : { rotate: 0, y: 0 }}
                  transition={{ duration: 0.25, ease: "easeInOut" }}
                  className="w-5 h-[1.5px] bg-[#c5a880] origin-center"
                />
                <motion.span
                  animate={isMobileMenuOpen ? { opacity: 0, scaleX: 0 } : { opacity: 1, scaleX: 1 }}
                  transition={{ duration: 0.2, ease: "easeInOut" }}
                  className="w-5 h-[1.5px] bg-[#c5a880] origin-center"
                />
                <motion.span
                  animate={isMobileMenuOpen ? { rotate: -45, y: -7.25 } : { rotate: 0, y: 0 }}
                  transition={{ duration: 0.25, ease: "easeInOut" }}
                  className="w-5 h-[1.5px] bg-[#c5a880] origin-center"
                />
              </div>
            </button>
          </div>
        </div>
      </motion.header>

      {/* Mobile Menu Drawer Overlay */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="fixed inset-0 z-[9990] lg:hidden bg-black/95 backdrop-blur-md flex flex-col justify-center items-center"
          >
            {/* Background design pattern */}
            <div className="absolute inset-0 pointer-events-none overflow-hidden">
              <div className="absolute top-[20%] left-1/2 -translate-x-1/2 w-[80vw] h-[80vw] bg-[#c5a880]/3 blur-[120px] rounded-full" />
            </div>

            {/* Menu Links */}
            <nav className="flex flex-col items-center gap-7 z-10">
              {navItems.map((item, idx) => {
                const active = isItemActive(item);
                return (
                  <motion.button
                    key={idx}
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.05, duration: 0.4 }}
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      onNavClick(item.id);
                    }}
                    className={`font-outfit text-base tracking-[0.22em] transition-colors duration-300 cursor-pointer ${active
                      ? "text-[#c5a880] font-semibold"
                      : "text-[#94a3b8] hover:text-white"
                      }`}
                  >
                    {item.label}
                  </motion.button>
                );
              })}

              {/* Mobile CTA Button inside the menu drawer */}
              <motion.button
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: navItems.length * 0.05, duration: 0.4 }}
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  onNavClick("contact");
                }}
                className="mt-6 border border-[#c5a880] bg-[#c5a880]/5 hover:bg-[#c5a880]/15 text-[#c5a880] hover:text-[#e2cbb0] font-outfit text-[12px] tracking-[0.2em] px-8 py-3.5 rounded-sm transition-all duration-300 flex items-center gap-2 cursor-pointer"
              >
                <span>GET STARTED</span>
                <span>→</span>
              </motion.button>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
