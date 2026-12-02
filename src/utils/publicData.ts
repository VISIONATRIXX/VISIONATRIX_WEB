import { supabase } from "@/utils/supabase";
import { Project, ServiceItem, Testimonial } from "@/types/admin";
import {
  initialProjects,
  initialServices,
  initialTestimonials,
} from "@/data/initialAdminData";
import {
  mapProjectFromDb,
  mapServiceFromDb,
  mapTestimonialFromDb,
} from "@/utils/dbMappers";

export interface PublicCatalogData {
  projects: Project[];
  services: ServiceItem[];
  testimonials: Testimonial[];
}

/**
 * Fetches public catalog tables server-side so SSR HTML includes full project,
 * service, and testimonial content for search engines and AI crawlers.
 */
export async function fetchInitialPublicCatalog(): Promise<PublicCatalogData> {
  try {
    const fetchPromise = Promise.all([
      supabase.from("projects").select("*").order("id", { ascending: true }),
      supabase.from("services").select("*").order("id", { ascending: true }),
      supabase.from("testimonials").select("*").order("id", { ascending: true }),
    ]);

    const timeoutPromise = new Promise<null>((resolve) =>
      setTimeout(() => resolve(null), 2500)
    );

    const result = await Promise.race([fetchPromise, timeoutPromise]);
    if (!result) {
      return {
        projects: initialProjects,
        services: initialServices,
        testimonials: initialTestimonials,
      };
    }

    const [projRes, servRes, testRes] = result;
    return {
      projects: projRes.data ? projRes.data.map(mapProjectFromDb) : initialProjects,
      services:
        servRes.data && servRes.data.length > 0
          ? servRes.data.map(mapServiceFromDb)
          : initialServices,
      testimonials:
        testRes.data && testRes.data.length > 0
          ? testRes.data.map(mapTestimonialFromDb)
          : initialTestimonials,
    };
  } catch {
    return {
      projects: initialProjects,
      services: initialServices,
      testimonials: initialTestimonials,
    };
  }
}
