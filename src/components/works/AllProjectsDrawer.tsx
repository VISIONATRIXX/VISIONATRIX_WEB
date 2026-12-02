"use client";

import { useRef, useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X } from "lucide-react";
import { Project } from "@/context/AdminContext";
import { getProjectVideoUrl, getVideoEmbedUrl, getProjectThumbnailUrl, getFallbackThumbnailUrl } from "@/utils/media";

interface AllProjectsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  filteredProjects: Project[];
  categories: string[];
  activeCategory: string;
  onSelectCategory: (cat: string) => void;
  onSelectProject: (p: Project) => void;
}

// Lazy video card that only loads video when visible in the drawer viewport
function LazyVideoCard({
  project,
  onSelectProject
}: {
  project: Project;
  onSelectProject: (p: Project) => void;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [videoReady, setVideoReady] = useState(false);

  const videoUrl = getProjectVideoUrl(project);
  const displayImage = getProjectThumbnailUrl(project);
  const fallbackImage = getFallbackThumbnailUrl(project);

  const handleImgError = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    if (fallbackImage && img.dataset.triedFallback !== "1") {
      img.dataset.triedFallback = "1";
      img.src = fallbackImage;
    } else {
      img.style.display = "none";
    }
  };
  const isEmbedVideo = videoUrl && (videoUrl.includes("vimeo.com") || videoUrl.includes("youtube.com") || videoUrl.includes("youtu.be"));
  const isDirectVideo = videoUrl && !isEmbedVideo;

  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 1024);
    checkMobile();
    window.addEventListener("resize", checkMobile, { passive: true });
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  useEffect(() => {
    const card = cardRef.current;
    if (!card) return;

    const io = new IntersectionObserver(
      ([entry]) => {
        setIsVisible(entry.isIntersecting);
      },
      { rootMargin: "300px" }
    );
    io.observe(card);
    return () => io.disconnect();
  }, []);

  // Play/pause based on hover/mobile + visible
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !isDirectVideo) return;

    if ((isHovered || isMobile) && isVisible) {
      video.play().catch(() => {});
    } else {
      video.pause();
    }
  }, [isHovered, isVisible, isDirectVideo, isMobile]);

  return (
    <div
      ref={cardRef}
      onClick={() => onSelectProject(project)}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className="group relative aspect-[16/10] rounded-2xl overflow-hidden cursor-pointer bg-[#09090d] border border-white/10 shadow-2xl p-3 transition-all duration-500 hover:border-[#c5a880]/60 hover:shadow-[0_0_30px_rgba(197,168,128,0.2)]"
    >
      {isDirectVideo ? (
        <>
          {/* Thumbnail poster */}
          {/* Thumbnail poster image if available */}
          {displayImage && (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={displayImage}
              alt={project.title}
              className={`absolute inset-0 w-full h-full object-cover object-top rounded-xl z-[1] transition-opacity duration-500 ${videoReady ? "opacity-0" : "opacity-80 group-hover:opacity-100"}`}
              loading="lazy"
              decoding="async"
              onError={handleImgError}
            />
          )}
          {/* Video — always visible (first frame shows as thumbnail when paused). Plays on hover. */}
          {isVisible && (
            <video
              ref={videoRef}
              src={videoUrl}
              loop
              muted
              playsInline
              preload="metadata"
              onLoadedData={() => setVideoReady(true)}
              className={`w-full h-full object-cover rounded-xl z-[2] relative opacity-80 group-hover:opacity-100 transition-all duration-700 ease-out ${isHovered ? "scale-105" : ""}`}
            />
          )}
        </>
      ) : isEmbedVideo ? (
        <>
          {displayImage && (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={displayImage}
              alt={project.title}
              className={`absolute inset-0 w-full h-full object-cover object-top rounded-xl z-[1] transition-opacity duration-300 ${isHovered ? "opacity-0" : "opacity-80"}`}
              loading="lazy"
              decoding="async"
              onError={handleImgError}
            />
          )}
          {isHovered && isVisible && (
            <iframe
              src={getVideoEmbedUrl(videoUrl)}
              className="w-full h-full border-0 object-cover pointer-events-none rounded-xl scale-[1.05] z-[2] relative"
              allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
              title={project.title}
            />
          )}
        </>
      ) : (
        <div className="w-full h-full relative rounded-xl overflow-hidden bg-[#07070b]">
          {displayImage && (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={displayImage}
              alt={project.title}
              className="absolute inset-0 w-full h-full object-cover object-top rounded-xl opacity-80 group-hover:opacity-100 group-hover:scale-105 transition-all duration-700 ease-out z-10"
              loading="lazy"
              onError={handleImgError}
            />
          )}
        </div>
      )}

      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent rounded-2xl pointer-events-none" />

      <div className="absolute top-5 left-5 z-20 bg-black/70 px-3 py-1 rounded-full border border-white/15 flex items-center gap-1.5">
        <div className="w-1.5 h-1.5 rounded-full bg-[#c5a880]" />
        <span className="font-mono text-[8.5px] text-white font-bold tracking-[0.2em] uppercase">
          {project.category}
        </span>
      </div>

      <div className="absolute bottom-5 left-5 right-5 z-20 flex flex-col gap-1 pointer-events-none">
        <span className="font-mono text-[8.5px] tracking-[0.25em] text-[#c5a880] uppercase font-bold">
          {project.subtitle} • {project.year}
        </span>
        <h3 className="font-outfit text-lg font-bold tracking-[0.05em] text-white uppercase group-hover:text-[#c5a880] transition-colors duration-300">
          {project.title}
        </h3>
      </div>
    </div>
  );
}

export default function AllProjectsDrawer({
  isOpen,
  onClose,
  filteredProjects,
  categories,
  activeCategory,
  onSelectCategory,
  onSelectProject
}: AllProjectsDrawerProps) {
  // Prevent background body scroll when drawer is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          data-lenis-prevent
          className="fixed inset-0 z-[11000] bg-black/95 backdrop-blur-md overflow-y-auto overscroll-contain p-6 md:p-12 lg:p-16 flex flex-col gap-10 touch-pan-y"
        >
          {/* Header Controls */}
          <div className="max-w-7xl mx-auto w-full flex items-center justify-between border-b border-white/10 pb-6">
            <div className="flex flex-col gap-1">
              <span className="font-mono text-[9px] tracking-[0.3em] text-[#c5a880] uppercase font-bold">
                PROJECT DIRECTORY
              </span>
              <h3 className="font-display text-2xl md:text-4xl font-bold tracking-[0.06em] text-white uppercase">
                ALL PROJECTS ARCHIVE ({filteredProjects.length})
              </h3>
            </div>

            <button
              onClick={() => {
                onClose();
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                (window as any).lenis?.start();
              }}
              className="w-10 h-10 rounded-full border border-white/15 bg-white/5 hover:bg-white/15 text-white flex items-center justify-center transition-all cursor-pointer shadow-lg"
              aria-label="Close directory"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Category Filter Tabs */}
          <div className="max-w-7xl mx-auto w-full flex flex-wrap gap-3 font-mono text-[9px] md:text-[10px] tracking-[0.2em] font-medium text-white/50">
            {categories.map((cat) => {
              const isActive = activeCategory === cat;
              return (
                <button
                  key={cat}
                  onClick={() => onSelectCategory(cat)}
                  className={`px-4 py-2 rounded-full border cursor-pointer transition-all duration-300 ${
                    isActive 
                      ? "bg-[#c5a880] text-black border-[#c5a880] font-bold shadow-md" 
                      : "bg-white/5 border-white/10 text-white/70 hover:border-white/30 hover:text-white"
                  }`}
                >
                  <span>{cat}</span>
                </button>
              );
            })}
          </div>

          {/* Grid of Filtered Projects — uses lazy video cards */}
          {filteredProjects.length === 0 ? (
            <div className="max-w-7xl mx-auto w-full py-24 flex flex-col items-center justify-center text-center gap-4 border border-white/10 rounded-2xl bg-[#09090d]">
              <p className="font-mono text-xs tracking-[0.2em] text-white/60 uppercase">
                NO PROJECTS MATCH CATEGORY &ldquo;{activeCategory}&rdquo;
              </p>
              <button
                type="button"
                onClick={() => onSelectCategory("ALL")}
                className="px-5 py-2.5 bg-[#c5a880] text-black font-mono text-[10px] font-bold tracking-[0.2em] uppercase rounded-full hover:bg-[#d8be99] transition-colors cursor-pointer"
              >
                SHOW ALL PROJECTS
              </button>
            </div>
          ) : (
            <div className="max-w-7xl mx-auto w-full grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
              {filteredProjects.map((project) => (
                <LazyVideoCard
                  key={`all-${project.id}`}
                  project={project}
                  onSelectProject={onSelectProject}
                />
              ))}
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
