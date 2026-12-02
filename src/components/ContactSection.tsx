"use client";

import { useState, useEffect, useRef, memo } from "react";
import { useForm } from "react-hook-form";
import { motion, AnimatePresence } from "framer-motion";
import { Upload, CheckCircle2, Clock, Paperclip, AlertTriangle } from "lucide-react";
import confetti from "canvas-confetti";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import ScrollAnimatedWrapper from "./ScrollAnimatedWrapper";
import { useAdmin } from "@/context/AdminContext";

interface FormData {
  fullName: string;
  email: string;
  organization: string;
  service: string;
  details: string;
}

const ContactSection = memo(function ContactSection() {
  const { addProposal } = useAdmin();
  const { register, handleSubmit, reset, formState: { errors } } = useForm<FormData>();
  const [budgetTier, setBudgetTier] = useState<string>("$15K - $40K");
  const [fileName, setFileName] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [lastChannels, setLastChannels] = useState<{ whatsappUrl: string; mailtoUrl: string } | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [worldTimes, setWorldTimes] = useState({
    london: "00:00:00",
    ny: "00:00:00",
    tokyo: "00:00:00",
    blr: "00:00:00"
  });

  const buttonRef = useRef<HTMLButtonElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);

  // Magnetic button hover effect local scope
  const handleMagneticMove = (e: React.MouseEvent<HTMLButtonElement>) => {
    const button = buttonRef.current;
    if (!button) return;
    const rect = button.getBoundingClientRect();
    const btnX = rect.left + rect.width / 2;
    const btnY = rect.top + rect.height / 2;
    const distanceX = e.clientX - btnX;
    const distanceY = e.clientY - btnY;
    const distance = Math.hypot(distanceX, distanceY);
    const threshold = 100;

    if (distance < threshold) {
      const power = (threshold - distance) / threshold;
      gsap.to(button, {
        x: distanceX * 0.35 * power,
        y: distanceY * 0.35 * power,
        duration: 0.3,
        ease: "power2.out",
      });
    }
  };

  const handleMagneticLeave = () => {
    const button = buttonRef.current;
    if (button) {
      gsap.to(button, { x: 0, y: 0, duration: 0.5, ease: "power3.out" });
    }
  };

  // Scroll Trigger to scale the heading text
  useEffect(() => {
    if (typeof window === "undefined") return;

    gsap.registerPlugin(ScrollTrigger);
    const titleEl = titleRef.current;
    
    if (titleEl) {
      const scrollTween = gsap.fromTo(titleEl, 
        { scale: 0.9, opacity: 0.7 },
        { 
          scale: 1.1, 
          opacity: 1, 
          ease: "none",
          scrollTrigger: {
            trigger: titleEl,
            start: "top bottom-=100px",
            end: "bottom center",
            scrub: true,
          }
        }
      );

      return () => {
        if (scrollTween.scrollTrigger) scrollTween.scrollTrigger.kill();
        scrollTween.kill();
      };
    }
  }, []);

  // Live ticking clocks for global timezones across the world
  useEffect(() => {
    const tick = () => {
      const date = new Date();
      const format = (tz: string) =>
        new Intl.DateTimeFormat("en-US", {
          timeZone: tz,
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: false
        }).format(date);

      setWorldTimes({
        london: format("Europe/London"),
        ny: format("America/New_York"),
        tokyo: format("Asia/Tokyo"),
        blr: format("Asia/Kolkata")
      });
    };
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, []);

  const budgetTiers = [
    "$5K - $15K",
    "$15K - $40K",
    "$40K - $100K",
    "$100K+"
  ];

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFileError(null);
    if (e.target.files && e.target.files.length > 0) {
      const file = e.target.files[0];
      const allowedExtensions = /(\.pdf|\.zip|\.doc|\.docx|\.txt|\.png|\.jpg|\.jpeg)$/i;
      
      // 1. File Size Verification (Max 10MB)
      if (file.size > 10 * 1024 * 1024) {
        setFileError("// File size exceeds 10MB limit");
        setFileName(null);
        e.target.value = ""; // Clear input
        return;
      }
      
      // 2. File Format / Extension Verification
      if (!allowedExtensions.exec(file.name)) {
        setFileError("// Forbidden file format staged");
        setFileName(null);
        e.target.value = ""; // Clear input
        return;
      }
      
      setFileName(file.name);
    }
  };

  const onSubmit = async (data: FormData) => {
    if (isSubmitting) return;
    setSubmitError(null);

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setSubmitError("// Network offline. Please reconnect and try again.");
      return;
    }

    setIsSubmitting(true);

    // Ingest the proposal into the server API & global state layer
    const result = await addProposal({
      fullName: data.fullName,
      email: data.email,
      organization: data.organization || "",
      service: data.service,
      details: data.details,
      budget: budgetTier,
      fileName: fileName
    });

    if (!result.success) {
      setIsSubmitting(false);
      setSubmitError(`// ${result.error || "Failed to submit proposal. Please try again."}`);
      return;
    }

    // Construct formatted text message summary
    const textMessage = `Hello Visionatrix Studio!

A new Project Proposal has been submitted:
- Name: ${data.fullName}
- Email: ${data.email}
- Organization: ${data.organization || 'N/A'}
- Selected Service: ${data.service}
- Estimated Budget: ${budgetTier}
- Ingestion Details: ${data.details}
- Staged Concept Brief: ${fileName || 'None'}`;

    const encodedMsg = encodeURIComponent(textMessage);
    const whatsappUrl = `https://wa.me/919727905010?text=${encodedMsg}`;
    const mailtoUrl = `mailto:visionatrixx@gmail.com?subject=${encodeURIComponent("New Project Proposal - " + data.fullName)}&body=${encodedMsg}`;

    setLastChannels({ whatsappUrl, mailtoUrl });

    // Open WhatsApp in a new tab if allowed by browser
    try {
      window.open(whatsappUrl, "_blank", "noopener,noreferrer");
    } catch {
      // Fallback link is available on the success screen
    }

    setIsSubmitting(false);
    setSubmitSuccess(true);

    // Success Confetti
    confetti({
      particleCount: 150,
      spread: 80,
      origin: { y: 0.5 },
      colors: ["#c5a880", "#ffffff", "#8c7353"]
    });

    // Clear states
    reset();
    setFileName(null);
  };

  return (
    <section 
      id="contact" 
      className="snap-section flex flex-col justify-between bg-[#0b0b0f] py-20 px-6 md:px-12 lg:px-24"
    >
      {/* Background Glow */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute left-[15%] bottom-[5%] w-[40vw] h-[40vw] bg-[#c5a880]/2 opacity-[0.03] blur-[150px] rounded-full" />
      </div>

      {/* Spacer */}
      <div className="h-10" />

      {/* Animated Wrapper for scroll parallax */}
      <ScrollAnimatedWrapper className="flex flex-col justify-between my-auto w-full z-10">
        {/* Main Grid Content */}
        <div className="max-w-7xl mx-auto w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* Left Side: Header & Intro */}
        <div className="lg:col-span-4 flex flex-col gap-6 lg:sticky lg:top-24">
          <div className="flex flex-col gap-2">
            <span className="font-mono text-[10px] tracking-[0.25em] text-[#c5a880] uppercase">
              [ DOSSIER INGESTION ]
            </span>
            <h2 ref={titleRef} className="font-display text-3xl font-bold tracking-[0.1em] text-white uppercase origin-left">
              INITIALIZE PROPOSAL
            </h2>
          </div>
          <p className="font-sans text-xs sm:text-sm text-[#9999aa] leading-relaxed max-w-sm">
            Please compile your project specifications into our ingestion ledger. We review all entries within a single rotation block (24 hours).
          </p>
        </div>

        {/* Right Side: Form Panel */}
        <div className="lg:col-span-8 w-full">
          <div className="glass-card rounded-md p-6 md:p-8 border border-white/5 relative min-h-[460px] flex flex-col justify-center">
            
            <AnimatePresence mode="wait">
              {submitSuccess ? (
                <motion.div 
                  className="flex flex-col items-center justify-center text-center py-16"
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                >
                  <CheckCircle2 className="w-16 h-16 text-[#c5a880] mb-5 drop-shadow-[0_0_15px_rgba(197,168,128,0.2)] animate-bounce" />
                  <h3 className="font-outfit text-lg font-bold tracking-[0.15em] text-white mb-2 uppercase">
                    PROPOSAL INGESTED
                  </h3>
                  <p className="font-sans text-xs sm:text-sm text-[#9999aa] max-w-sm leading-relaxed">
                    Dossier safely logged and type-verified. Our studio architects have been notified. A secure response packet will be delivered shortly.
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-3 mt-6">
                    {lastChannels && (
                      <>
                        <a
                          href={lastChannels.whatsappUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-4 py-2 border border-[#c5a880]/40 text-[#c5a880] hover:bg-[#c5a880]/10 font-mono text-[10px] tracking-wider uppercase rounded-sm transition-colors"
                        >
                          OPEN WHATSAPP
                        </a>
                        <a
                          href={lastChannels.mailtoUrl}
                          className="px-4 py-2 border border-white/15 text-white/80 hover:border-white/40 font-mono text-[10px] tracking-wider uppercase rounded-sm transition-colors"
                        >
                          OPEN EMAIL CLIENT
                        </a>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => setSubmitSuccess(false)}
                      className="px-4 py-2 bg-[#c5a880] text-black font-mono text-[10px] font-bold tracking-wider uppercase rounded-sm hover:bg-[#d8be99] transition-colors cursor-pointer"
                    >
                      SUBMIT ANOTHER
                    </button>
                  </div>
                </motion.div>
              ) : (
                <motion.form 
                  onSubmit={handleSubmit(onSubmit)}
                  className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full text-xs"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                >
                  {/* Left Column Fields */}
                  <div className="flex flex-col gap-4">
                    {/* Full Name */}
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="contact-fullName" className="font-mono text-[10px] tracking-wider text-[#e2e8f0] uppercase">FULL NAME *</label>
                      <input 
                        id="contact-fullName"
                        type="text" 
                        placeholder="Your Full Name..."
                        {...register("fullName", { required: true })}
                        className="font-sans bg-white/2 border border-white/10 rounded px-4 py-3 text-white placeholder-white/60 focus:outline-none focus:border-[#c5a880] transition-colors duration-300 w-full"
                      />
                      {errors.fullName && <span className="text-red-400 font-mono text-[9px] tracking-wider mt-0.5">{"// Full name required"}</span>}
                    </div>

                    {/* Email */}
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="contact-email" className="font-mono text-[10px] tracking-wider text-[#e2e8f0] uppercase">CORPORATE EMAIL *</label>
                      <input 
                        id="contact-email"
                        type="email" 
                        placeholder="Corporate Email..."
                        {...register("email", { 
                          required: true,
                          pattern: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i
                        })}
                        className="font-sans bg-white/2 border border-white/10 rounded px-4 py-3 text-white placeholder-white/60 focus:outline-none focus:border-[#c5a880] transition-colors duration-300 w-full"
                      />
                      {errors.email && <span className="text-red-400 font-mono text-[9px] tracking-wider mt-0.5">{"// Valid email required"}</span>}
                    </div>

                    {/* Organization */}
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="contact-organization" className="font-mono text-[10px] tracking-wider text-[#e2e8f0] uppercase">ORGANIZATION</label>
                      <input 
                        id="contact-organization"
                        type="text" 
                        placeholder="Organization / Agency..."
                        {...register("organization")}
                        className="font-sans bg-white/2 border border-white/10 rounded px-4 py-3 text-white placeholder-white/60 focus:outline-none focus:border-[#c5a880] transition-colors duration-300 w-full"
                      />
                    </div>

                    {/* Service Select */}
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="contact-service" className="font-mono text-[10px] tracking-wider text-[#e2e8f0] uppercase">SERVICE INTERESTED *</label>
                      <select 
                        id="contact-service"
                        aria-label="Select Service Interested"
                        {...register("service", { required: true })}
                        defaultValue=""
                        className="font-sans bg-[#0b0b0f]/95 border border-white/10 rounded px-4 py-3 text-white focus:outline-none focus:border-[#c5a880] transition-colors duration-300 w-full appearance-none cursor-pointer"
                      >
                        <option value="" disabled className="text-white/60">Select Service...</option>
                        <option value="video">Video Editing</option>
                        <option value="vfx">VFX Simulations</option>
                        <option value="cgi">CGI Advertising</option>
                        <option value="env">Environment Creation</option>
                        <option value="web">WebGL Web Code</option>
                        <option value="app">App Architectures</option>
                        <option value="ai">AI Production Shoots</option>
                        <option value="xr">VR & Spatial XR</option>
                      </select>
                      {errors.service && <span className="text-red-400 font-mono text-[9px] tracking-wider mt-0.5">{"// Please select a service"}</span>}
                    </div>
                  </div>

                  {/* Right Column Fields */}
                  <div className="flex flex-col gap-4">
                    {/* Budget Tiers */}
                    <div className="flex flex-col gap-2">
                      <span className="font-mono text-[10px] tracking-wider text-[#e2e8f0] uppercase">ESTIMATED BUDGET</span>
                      <div className="grid grid-cols-2 gap-2">
                        {budgetTiers.map((tier) => (
                          <button
                            key={tier}
                            type="button"
                            onClick={() => setBudgetTier(tier)}
                            aria-label={`Select budget tier ${tier}`}
                            className={`py-2.5 rounded border transition-all duration-300 font-mono text-[10px] tracking-wider cursor-pointer ${
                              budgetTier === tier
                                ? "bg-[#c5a880] text-black border-[#c5a880] font-bold"
                                : "bg-white/2 border-white/5 text-white/90 hover:border-white/20"
                            }`}
                          >
                            [ {tier} ]
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* File Attachment */}
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="contact-brief-file" className="font-mono text-[10px] tracking-wider text-[#e2e8f0] uppercase">CONCEPT BRIEF / BRIEFING</label>
                      <div className="border border-dashed border-white/10 hover:border-[#c5a880]/40 bg-white/2 rounded p-3 flex flex-col items-center justify-center gap-1.5 transition-all duration-300 relative">
                        <input 
                          id="contact-brief-file"
                          type="file" 
                          onChange={handleFileChange}
                          accept=".pdf,.zip,.doc,.docx,.txt,.png,.jpg,.jpeg"
                          className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                          aria-label="Upload concept brief"
                        />
                        <Upload className="w-5 h-5 text-[#c5a880]/70" />
                        <span className="font-mono text-[9px] tracking-wider text-[#cbd5e1] uppercase">
                          {fileName ? "FILE STAGED" : "ATTACH BRIEF (OPTIONAL)"}
                        </span>
                        {fileName && (
                          <span className="font-mono text-[9px] text-[#c5a880] tracking-wide max-w-[200px] truncate flex items-center gap-1">
                            <Paperclip className="w-3 h-3 shrink-0" />
                            {fileName}
                          </span>
                        )}
                        {fileError && (
                          <span className="font-mono text-[9px] text-[#c5a880] tracking-wide mt-1 flex items-center gap-1 text-center justify-center">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                            {fileError}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Technical details textarea */}
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="contact-details" className="font-mono text-[10px] tracking-wider text-[#e2e8f0] uppercase">DOSSIER SPECIFICATIONS *</label>
                      <textarea 
                        id="contact-details"
                        rows={3}
                        placeholder="Dossier Details & Technical Scope Specifications..."
                        {...register("details", { required: true })}
                        className="font-sans bg-white/2 border border-white/10 rounded px-4 py-3 text-white placeholder-white/60 focus:outline-none focus:border-[#c5a880] transition-colors duration-300 resize-none w-full"
                      />
                      {errors.details && <span className="text-red-400 font-mono text-[9px] tracking-wider mt-0.5">{"// Ingestion specifications required"}</span>}
                    </div>

                    {submitError && (
                      <div
                        role="alert"
                        className="p-3 rounded border border-red-500/40 bg-red-950/40 text-red-300 font-mono text-[10px] tracking-wider flex items-center gap-2"
                      >
                        <AlertTriangle className="w-4 h-4 shrink-0 text-red-400" />
                        <span>{submitError}</span>
                      </div>
                    )}

                    {/* Submit Button */}
                    <button
                      ref={buttonRef}
                      type="submit"
                      disabled={isSubmitting}
                      onMouseMove={handleMagneticMove}
                      onMouseLeave={handleMagneticLeave}
                      aria-label="Initialize Ticket Proposal"
                      className="w-full py-3.5 bg-[#c5a880] disabled:bg-[#c5a880]/30 disabled:text-black/40 disabled:cursor-not-allowed text-black font-semibold font-outfit text-xs tracking-[0.2em] rounded-sm hover:bg-[#d8be99] hover:shadow-[0_0_15px_rgba(197,168,128,0.2)] transition-all duration-300 flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <span>{isSubmitting ? "INGESTING DOSSIER..." : "INITIALIZE TICKET PROPOSAL"}</span>
                      {!isSubmitting && <span>→</span>}
                    </button>
                  </div>
                </motion.form>
              )}
            </AnimatePresence>
          </div>
        </div>

      </div>

        {/* Clocks Registry Footer */}
        <div className="w-full border-t border-white/5 pt-6 mt-12 flex justify-center text-center">
          <div className="font-mono text-[10px] text-[#555566] tracking-[0.18em] uppercase flex items-center justify-center flex-wrap gap-x-3 gap-y-1">
            <div className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#c5a880]" />
              <span>WORLD CLOCKS:</span>
            </div>
            <span className="text-white/80 font-medium">LONDON: {worldTimes.london}</span>
            <span> {"//"} </span>
            <span className="text-white/80 font-medium">NEW YORK: {worldTimes.ny}</span>
            <span> {"//"} </span>
            <span className="text-white/80 font-medium">TOKYO: {worldTimes.tokyo}</span>
            <span> {"//"} </span>
            <span className="text-white/80 font-medium">BENGALURU: {worldTimes.blr}</span>
          </div>
        </div>
      </ScrollAnimatedWrapper>

    </section>
  );
});

export default ContactSection;
