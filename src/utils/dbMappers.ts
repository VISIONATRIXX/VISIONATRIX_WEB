import { Project, ServiceItem, Testimonial, Proposal } from "@/types/admin";

export interface DbProjectRow {
  id: string;
  title: string;
  category: string;
  categories?: string[];
  subtitle?: string;
  year?: string;
  image?: string;
  tagline?: string;
  description?: string;
  bg_gradient?: string;
  details?: {
    client?: string;
    timeline?: string;
    role?: string;
    engine?: string;
    videoUrl?: string | null;
    images?: string[];
    liveUrl?: string | null;
  };
  metrics?: { label: string; value: string }[];
}

export const mapProjectFromDb = (dbProj: DbProjectRow): Project => ({
  id: dbProj.id,
  title: dbProj.title,
  category: dbProj.category,
  categories: dbProj.categories || [],
  subtitle: dbProj.subtitle || "",
  year: dbProj.year || "2026",
  image: dbProj.image || "",
  tagline: dbProj.tagline || "",
  description: dbProj.description || "",
  bgGradient: dbProj.bg_gradient || "from-slate-900 via-sky-950 to-[#050507]",
  details: {
    client: dbProj.details?.client || "",
    timeline: dbProj.details?.timeline || "",
    role: dbProj.details?.role || "",
    engine: dbProj.details?.engine || "",
    videoUrl: dbProj.details?.videoUrl || null,
    images: dbProj.details?.images || [],
    liveUrl: dbProj.details?.liveUrl || null,
  },
  metrics: dbProj.metrics || [],
});

export const mapProjectToDb = (proj: Project) => ({
  title: proj.title,
  category: proj.category,
  categories: proj.categories || [],
  subtitle: proj.subtitle || "",
  year: proj.year || "2026",
  image: proj.image || "",
  tagline: proj.tagline || "",
  description: proj.description || "",
  bg_gradient: proj.bgGradient || "from-slate-900 via-sky-950 to-[#050507]",
  details: proj.details || {},
  metrics: proj.metrics,
});

export interface DbServiceRow {
  id: string;
  title: string;
  description: string;
  icon_name?: string;
  hud_title?: string;
  hud_items?: { label: string; value: string }[];
  bullets?: string[];
  tools?: string[];
  canvas_type?: string;
}

export const mapServiceFromDb = (dbService: DbServiceRow): ServiceItem => ({
  id: dbService.id,
  title: dbService.title,
  description: dbService.description,
  iconName: dbService.icon_name || "Sparkles",
  hudTitle: dbService.hud_title || "",
  hudItems: dbService.hud_items || [],
  bullets: dbService.bullets || [],
  tools: dbService.tools || [],
  canvasType: dbService.canvas_type || "webdev",
});

export const mapServiceToDb = (service: ServiceItem) => ({
  title: service.title,
  description: service.description,
  icon_name: service.iconName,
  hud_title: service.hudTitle,
  hud_items: service.hudItems,
  bullets: service.bullets,
  tools: service.tools,
  canvas_type: service.canvasType,
});

export interface DbTestimonialRow {
  id: string;
  quote: string;
  author: string;
  role: string;
  company: string;
  rating: number;
  is_active?: boolean;
}

export const mapTestimonialFromDb = (dbTest: DbTestimonialRow): Testimonial => ({
  id: dbTest.id,
  quote: dbTest.quote,
  author: dbTest.author,
  role: dbTest.role,
  company: dbTest.company,
  rating: dbTest.rating,
  isActive: dbTest.is_active ?? true,
});

export const mapTestimonialToDb = (test: Testimonial) => ({
  quote: test.quote,
  author: test.author,
  role: test.role,
  company: test.company,
  rating: test.rating,
  is_active: test.isActive ?? true,
});

export interface DbProposalRow {
  id: string;
  full_name: string;
  email: string;
  organization: string;
  service: string;
  details?: string;
  budget: string;
  file_name?: string | null;
  timestamp: string;
  status: Proposal["status"];
}

export const mapProposalFromDb = (dbProp: DbProposalRow): Proposal => ({
  id: dbProp.id,
  fullName: dbProp.full_name,
  email: dbProp.email,
  organization: dbProp.organization,
  service: dbProp.service,
  details: dbProp.details || "",
  budget: dbProp.budget,
  fileName: dbProp.file_name,
  timestamp: dbProp.timestamp,
  status: dbProp.status,
});
