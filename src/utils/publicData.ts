import { getNeonSql } from "@/utils/neon";
import { Project, ServiceItem, Testimonial } from "@/types/admin";
import {
  initialProjects,
  initialServices,
  initialTestimonials,
} from "@/data/initialAdminData";
import {
  DbProjectRow,
  DbServiceRow,
  DbTestimonialRow,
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
 * Fetches public catalog tables server-side from Neon PostgreSQL so SSR HTML
 * includes full project, service, and testimonial content for search engines and AI crawlers.
 */
export async function fetchInitialPublicCatalog(): Promise<PublicCatalogData> {
  try {
    const sql = getNeonSql();

    const fetchPromise = Promise.all([
      sql.query("SELECT * FROM public.projects ORDER BY id ASC"),
      sql.query("SELECT * FROM public.services ORDER BY id ASC"),
      sql.query("SELECT * FROM public.testimonials ORDER BY id ASC"),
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

    const [projRows, servRows, testRows] = result as [
      DbProjectRow[],
      DbServiceRow[],
      DbTestimonialRow[],
    ];

    return {
      projects: Array.isArray(projRows) ? projRows.map(mapProjectFromDb) : initialProjects,
      services:
        Array.isArray(servRows) && servRows.length > 0
          ? servRows.map(mapServiceFromDb)
          : initialServices,
      testimonials:
        Array.isArray(testRows) && testRows.length > 0
          ? testRows.map(mapTestimonialFromDb)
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
