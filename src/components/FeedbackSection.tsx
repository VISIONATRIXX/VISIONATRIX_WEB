"use client";

import { useState, useEffect, memo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Star } from "lucide-react";
import ScrollAnimatedWrapper from "./ScrollAnimatedWrapper";
import { useAdmin } from "@/context/AdminContext";


const FeedbackSection = memo(function FeedbackSection() {
  const [activeIndex, setActiveIndex] = useState(0);
  const { testimonials: rawTestimonials } = useAdmin();
  const testimonials = rawTestimonials.filter(t => t.isActive);


// ADD COMPANY NAMEDS //
  const clientLogos = [
    "ARAVALLI NEWS",
    "JAIMIN FILMS",
    "BHUMI INFRASTRUCTURE",
    "BHAVDIP FILMS",
    "MAITRI VISUALIZATION",
    "ARAVALLI NEWS",
    "JAIMIN FILMS",
    "BHUMI INFRASTRUCTURE",
    "BHAVDIP FILMS",
    "MAITRI VISUALIZATION"
  ];

  const TESTIMONIAL_COUNT = testimonials.length;
  const safeActiveIndex = TESTIMONIAL_COUNT > 0 ? activeIndex % TESTIMONIAL_COUNT : 0;
  const activeTestimonial = testimonials[safeActiveIndex] || {
    quote: "No active testimonials.",
    author: "SYSTEM",
    role: "CONSOLE",
    company: "VISIONATRIX",
    rating: 5
  };

  useEffect(() => {
    if (TESTIMONIAL_COUNT <= 1) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev === TESTIMONIAL_COUNT - 1 ? 0 : prev + 1));
    }, 6000);
    return () => clearInterval(timer);
  }, [TESTIMONIAL_COUNT]);

  return (
    <section 
      id="feedback" 
      className="snap-section flex flex-col justify-between bg-[#0b0b0f] py-20 px-6 md:px-12 lg:px-24"
    >
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute right-[10%] bottom-[10%] w-[50vw] h-[50vw] bg-[#c5a880]/2 opacity-[0.02] blur-[150px] rounded-full" />
      </div>

      {/* Top Spacer */}
      <div className="h-10" />

      {/* Animated Wrapper for scroll parallax */}
      <ScrollAnimatedWrapper className="flex flex-col justify-between my-auto z-10 w-full">
        {/* Main Testimonial Block */}
        <div className="max-w-7xl mx-auto w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          
          {/* Left Side: Labels */}
          <div className="lg:col-span-4 flex flex-col gap-2">
            <span className="font-mono text-[10px] tracking-[0.25em] text-[#c5a880] uppercase">
              [ AUDITED SATISFACTION ]
            </span>
            <h2 className="font-display text-3xl font-bold tracking-[0.1em] text-white uppercase">
              RESONANCE
            </h2>
          </div>

          {/* Right Side: Slideshow */}
          <div className="lg:col-span-8 relative">
            <div className="min-h-[220px] flex flex-col justify-center">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeIndex}
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -15 }}
                  transition={{ duration: 0.4 }}
                  className="flex flex-col gap-6"
                >
                  {/* Rating Stars */}
                  <div className="flex items-center gap-1">
                    {[...Array(activeTestimonial.rating)].map((_, i) => (
                      <Star key={i} className="w-4 h-4 fill-[#c5a880] text-[#c5a880]" />
                    ))}
                  </div>

                  {/* Big Quote */}
                  <p className="font-sans text-xl sm:text-2xl md:text-3xl italic font-medium leading-relaxed text-white tracking-wide max-w-4xl">
                    &ldquo;{activeTestimonial.quote}&rdquo;
                  </p>

                  {/* Author Info */}
                  <div className="flex flex-col gap-1 border-l-2 border-[#c5a880] pl-4 mt-2">
                    <span className="font-outfit text-xs font-bold tracking-[0.2em] text-white uppercase">
                      {activeTestimonial.author}
                    </span>
                    <span className="font-mono text-[10px] tracking-[0.15em] text-[#6b7280]">
                      {activeTestimonial.role}{" // "}{activeTestimonial.company}
                    </span>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Dots Indicator */}
            <div className="flex items-center gap-1 mt-6">
              {testimonials.map((_, idx) => (
                <button
                  key={idx}
                  onClick={() => setActiveIndex(idx)}
                  className="p-3 focus:outline-none flex items-center justify-center cursor-pointer"
                  aria-label={`Go to review ${idx + 1}`}
                >
                  <div
                    className={`w-3 h-3 rounded-full transition-all duration-300 ${
                      idx === activeIndex 
                        ? "bg-[#c5a880] scale-125 shadow-[0_0_8px_rgba(197,168,128,0.5)]" 
                        : "bg-white/20 hover:bg-[#c5a880]/60"
                    }`}
                  />
                </button>
              ))}
            </div>
          </div>

        </div>

        {/* Infinite Horizontal Logo Marquee */}
        <div className="w-full border-t border-white/5 py-8 mt-12 overflow-hidden relative bg-black/20">
          <div className="absolute left-0 top-0 bottom-0 w-24 bg-gradient-to-r from-[#050507] to-transparent z-20 pointer-events-none" />
          <div className="absolute right-0 top-0 bottom-0 w-24 bg-gradient-to-l from-[#050507] to-transparent z-20 pointer-events-none" />

          <motion.div 
            className="flex w-max whitespace-nowrap gap-16 select-none"
            animate={{ x: ["0%", "-50%"] }}
            transition={{
              x: {
                repeat: Infinity,
                repeatType: "loop",
                duration: 30,
                ease: "linear",
              },
            }}
          >
            {/* Logo set duplicated to loop seamlessly */}
            <div className="flex items-center gap-16 text-center font-display text-xs md:text-sm tracking-[0.3em] font-semibold text-[#8a8a9e]">
              {clientLogos.map((logo, idx) => (
                <span key={idx} className="hover:text-white transition-colors duration-300">
                  {logo}
                </span>
              ))}
            </div>
            <div className="flex items-center gap-16 text-center font-display text-xs md:text-sm tracking-[0.3em] font-semibold text-[#8a8a9e]">
              {clientLogos.map((logo, idx) => (
                <span key={`dup-${idx}`} className="hover:text-white transition-colors duration-300">
                  {logo}
                </span>
              ))}
            </div>
          </motion.div>
        </div>
      </ScrollAnimatedWrapper>
    </section>
  );
});

export default FeedbackSection;
