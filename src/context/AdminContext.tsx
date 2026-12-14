"use client";

import { createContext, useContext, useState, useEffect, useCallback } from "react";
import { 
  Project, 
  ServiceItem, 
  Testimonial, 
  Proposal, 
  AdminContextType 
} from "@/types/admin";
import { 
  initialProjects, 
  initialServices, 
  initialTestimonials 
} from "@/data/initialAdminData";
import {
  DbProjectRow,
  DbServiceRow,
  DbTestimonialRow,
  mapProjectFromDb,
  mapProjectToDb,
  mapServiceFromDb,
  mapServiceToDb,
  mapTestimonialFromDb,
  mapTestimonialToDb,
  mapProposalFromDb,
} from "@/utils/dbMappers";

// Re-export types so existing imports from "@/context/AdminContext" continue working seamlessly!
export type { Project, ServiceItem, Testimonial, Proposal, AdminContextType };

export interface AdminContextTypeExtended extends AdminContextType {
  isAdmin: boolean;
  setIsAdmin: (value: boolean) => void;
  apiError: string | null;
  clearApiError: () => void;
  sessionExpired: boolean;
  clearSessionExpired: () => void;
}

const AdminContext = createContext<AdminContextTypeExtended | undefined>(undefined);

// Helper to safely format error objects into strings for clean console output
const formatErrorMsg = (err: unknown): string => {
  if (!err) return "Unknown error";
  if (typeof err === "string") return err;
  if (err instanceof Error) return err.message;
  if (typeof err === "object" && "message" in err) {
    return String((err as { message: unknown }).message);
  }
  return JSON.stringify(err);
}

// -------------------------------------------------------------
// Provider
// -------------------------------------------------------------
export function AdminProvider({
  children,
  initialData,
}: {
  children: React.ReactNode;
  initialData?: {
    projects?: Project[];
    services?: ServiceItem[];
    testimonials?: Testimonial[];
  };
}) {
  const [projects, setProjects] = useState<Project[]>(initialData?.projects || initialProjects);
  const [services, setServices] = useState<ServiceItem[]>(initialData?.services || initialServices);
  const [testimonials, setTestimonials] = useState<Testimonial[]>(initialData?.testimonials || initialTestimonials);
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [sessionExpired, setSessionExpired] = useState(false);

  const clearApiError = () => setApiError(null);
  const clearSessionExpired = () => setSessionExpired(false);

  const handleApiFailure = async (res: Response, fallbackMsg: string) => {
    if (res.status === 401) {
      setSessionExpired(true);
      setIsAdmin(false);
      setApiError("Admin session expired. Please sign in again.");
      return "Admin session expired. Please sign in again.";
    }
    const errBody = await res.json().catch(() => ({}));
    const msg = errBody?.error || fallbackMsg;
    setApiError(msg);
    return msg;
  };

  // Admin-only logging - only logs detailed errors when user is authenticated admin
  const log = {
    error: (...args: unknown[]) => { if (isAdmin) console.error(...args); },
    warn: (...args: unknown[]) => { if (isAdmin) console.warn(...args); },
  };

  const fetchPublicData = useCallback(async () => {
    try {
      const res = await fetch("/api/catalog", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as {
          projects?: DbProjectRow[];
          services?: DbServiceRow[];
          testimonials?: DbTestimonialRow[];
        };
        if (Array.isArray(data.projects)) {
          setProjects(data.projects.map(mapProjectFromDb));
        }
        if (Array.isArray(data.services) && data.services.length > 0) {
          setServices(data.services.map(mapServiceFromDb));
        }
        if (Array.isArray(data.testimonials) && data.testimonials.length > 0) {
          setTestimonials(data.testimonials.map(mapTestimonialFromDb));
        }
      }
    } catch (error) {
      log.warn("Error hydrating public data from Neon API (using fallback data):", formatErrorMsg(error));
    } finally {
      setIsLoaded(true);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Hydrate public catalog via server API + proposals on admin route
  useEffect(() => {
    async function fetchProposals() {
      try {
        const isAdminRoute = typeof window !== "undefined" && window.location.pathname.startsWith("/admin-1411");
        if (!isAdminRoute) return;

        const res = await fetch("/api/admin/proposals");
        if (res.ok) {
          const { data } = await res.json();
          if (data && data.length > 0) {
            setProposals(data.map(mapProposalFromDb));
          }
        }
      } catch {
        // Silently fail — proposals not visible to public
      }
    }

    fetchPublicData();
    fetchProposals();
  }, [fetchPublicData]);

  const refreshProposals = async () => {
    try {
      const res = await fetch("/api/admin/proposals");
      if (res.ok) {
        const { data } = await res.json();
        setProposals((data || []).map(mapProposalFromDb));
      } else if (res.status === 401) {
        setSessionExpired(true);
        setIsAdmin(false);
      }
    } catch {
      setApiError("Network error while loading proposals.");
    }
  };

  // -------------------------------------------------------------
  // Projects CRUD — via server API routes (Neon PostgreSQL)
  // -------------------------------------------------------------
  const addProject = async (p: Omit<Project, "id">) => {
    let nextIdNum = 1;
    if (projects.length > 0) {
      const ids = projects
        .map(proj => parseInt(proj.id, 10))
        .filter(num => !isNaN(num));
      if (ids.length > 0) {
        nextIdNum = Math.max(...ids) + 1;
      }
    }
    const nextId = String(nextIdNum).padStart(2, "0");

    const pWithSeqSubtitle = { ...p };
    if (!p.subtitle || p.subtitle === `${p.title} Spec` || p.subtitle === `${p.title.toUpperCase()} Spec`) {
      pWithSeqSubtitle.subtitle = `${nextId} / ${p.title}`;
    }

    const newProj: Project = {
      ...pWithSeqSubtitle,
      id: nextId
    };

    const prevProjects = projects;
    setProjects(prev => [...prev, newProj]);

    try {
      const dbProj = {
        ...mapProjectToDb(pWithSeqSubtitle as Project),
        id: nextId
      };

      const res = await fetch("/api/admin/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(dbProj)
      });

      if (!res.ok) {
        setProjects(prevProjects);
        await handleApiFailure(res, "Failed to add project");
      }
    } catch (error) {
      setProjects(prevProjects);
      setApiError("Network error while adding project.");
      log.error("Failed to add project via API:", formatErrorMsg(error));
    }
  };

  const updateProject = async (id: string, p: Project) => {
    const prevProjects = projects;
    setProjects(prev => prev.map(item => (item.id === id ? p : item)));

    try {
      const dbProj = mapProjectToDb(p);

      const res = await fetch("/api/admin/projects", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, ...dbProj })
      });

      if (!res.ok) {
        setProjects(prevProjects);
        await handleApiFailure(res, "Failed to update project");
      }
    } catch (error) {
      setProjects(prevProjects);
      setApiError("Network error while updating project.");
      log.error("Failed to update project via API:", formatErrorMsg(error));
    }
  };

  const deleteProject = async (id: string) => {
    const prevProjects = projects;
    setProjects(prev => prev.filter(item => item.id !== id));

    try {
      const res = await fetch("/api/admin/projects", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id })
      });

      if (!res.ok) {
        setProjects(prevProjects);
        await handleApiFailure(res, "Failed to delete project");
      }
    } catch (error) {
      setProjects(prevProjects);
      setApiError("Network error while deleting project.");
      log.error("Failed to delete project via API:", formatErrorMsg(error));
    }
  };

  const reorderProjects = async (newOrder: Project[]) => {
    const prevProjects = projects;
    try {
      setProjects(newOrder);

      const orderedIds = newOrder.map(p => p.id);
      if (orderedIds.length === 0) return;

      const res = await fetch("/api/admin/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reorder", ids: orderedIds })
      });

      if (!res.ok) {
        setProjects(prevProjects);
        await handleApiFailure(res, "Project reorder server update failed");
      } else {
        await fetchPublicData();
      }
    } catch {
      setProjects(prevProjects);
      setApiError("Network error while reordering projects.");
      log.error("Failed to persist project reordering");
    }
  };

  // -------------------------------------------------------------
  // Services CRUD — via server API route
  // -------------------------------------------------------------
  const updateService = async (id: string, s: ServiceItem) => {
    try {
      const dbService = mapServiceToDb(s);

      const res = await fetch("/api/admin/services", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, ...dbService })
      });

      if (!res.ok) {
        const msg = await handleApiFailure(res, "Failed to update service");
        throw new Error(msg);
      }

      setServices(prev => prev.map(item => (item.id === id ? s : item)));
    } catch (error) {
      log.error("Failed to update service:", formatErrorMsg(error));
    }
  };

  // -------------------------------------------------------------
  // Testimonials CRUD — via server API route
  // -------------------------------------------------------------
  const addTestimonial = async (t: Omit<Testimonial, "id">) => {
    try {
      const dbTest = mapTestimonialToDb(t as Testimonial);

      const res = await fetch("/api/admin/testimonials", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(dbTest)
      });

      if (!res.ok) {
        const msg = await handleApiFailure(res, "Failed to add testimonial");
        throw new Error(msg);
      }

      const { data } = await res.json();
      if (data) {
        const newTest = mapTestimonialFromDb(data);
        setTestimonials(prev => [...prev, newTest]);
      }
    } catch (error) {
      log.error("Failed to add testimonial:", formatErrorMsg(error));
    }
  };

  const updateTestimonial = async (id: string, t: Testimonial) => {
    try {
      const dbTest = mapTestimonialToDb(t);

      const res = await fetch("/api/admin/testimonials", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, ...dbTest })
      });

      if (!res.ok) {
        const msg = await handleApiFailure(res, "Failed to update testimonial");
        throw new Error(msg);
      }

      setTestimonials(prev => prev.map(item => (item.id === id ? t : item)));
    } catch (error) {
      log.error("Failed to update testimonial:", formatErrorMsg(error));
    }
  };

  const deleteTestimonial = async (id: string) => {
    const prevTestimonials = testimonials;
    setTestimonials(prev => prev.filter(item => item.id !== id));

    try {
      const res = await fetch("/api/admin/testimonials", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id })
      });

      if (!res.ok) {
        setTestimonials(prevTestimonials);
        await handleApiFailure(res, "Failed to delete testimonial");
      }
    } catch (error) {
      setTestimonials(prevTestimonials);
      setApiError("Network error while deleting testimonial.");
      log.error("Failed to delete testimonial:", formatErrorMsg(error));
    }
  };

  // -------------------------------------------------------------
  // Proposals CRM CRUD — via server API route
  // -------------------------------------------------------------
  const addProposal = async (p: Omit<Proposal, "id" | "timestamp" | "status"> & { fileName?: string | null }): Promise<{ success: boolean; error?: string }> => {
    try {
      const res = await fetch("/api/proposals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: p.fullName,
          email: p.email,
          organization: p.organization,
          service: p.service,
          details: p.details,
          budget: p.budget,
          fileName: p.fileName
        })
      });

      if (res.ok) {
        const result = await res.json();
        if (result.data) {
          const newProp = mapProposalFromDb(result.data);
          setProposals(prev => [newProp, ...prev]);
        }
        return { success: true };
      } else {
        const err = await res.json().catch(() => ({}));
        const msg = err.error || "Failed to submit proposal. Please try again.";
        log.error("Proposal submission error:", msg);
        return { success: false, error: msg };
      }
    } catch {
      log.error("Failed to submit proposal");
      return { success: false, error: "Network error — please check your connection and try again." };
    }
  };

  const updateProposalStatus = async (id: string, status: Proposal["status"]) => {
    const prevProposals = proposals;
    setProposals(prev => prev.map(item => (item.id === id ? { ...item, status } : item)));

    try {
      const res = await fetch("/api/admin/proposals", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status })
      });

      if (!res.ok) {
        setProposals(prevProposals);
        await handleApiFailure(res, "Failed to update proposal status");
      }
    } catch (error) {
      setProposals(prevProposals);
      setApiError("Network error while updating proposal status.");
      log.error("Failed to update proposal status:", formatErrorMsg(error));
    }
  };

  const deleteProposal = async (id: string) => {
    const prevProposals = proposals;
    setProposals(prev => prev.filter(item => item.id !== id));

    try {
      const res = await fetch("/api/admin/proposals", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id })
      });

      if (!res.ok) {
        setProposals(prevProposals);
        await handleApiFailure(res, "Failed to delete proposal");
      }
    } catch (error) {
      setProposals(prevProposals);
      setApiError("Network error while deleting proposal.");
      log.error("Failed to delete proposal:", formatErrorMsg(error));
    }
  };

  return (
    <AdminContext.Provider
      value={{
        projects,
        services,
        testimonials,
        proposals,
        isLoaded,
        isAdmin,
        setIsAdmin,
        apiError,
        clearApiError,
        sessionExpired,
        clearSessionExpired,
        refreshProposals,
        addProject,
        updateProject,
        deleteProject,
        reorderProjects,
        updateService,
        addTestimonial,
        updateTestimonial,
        deleteTestimonial,
        addProposal,
        updateProposalStatus,
        deleteProposal
      }}
    >
      {children}
    </AdminContext.Provider>
  );
}

export function useAdmin() {
  const context = useContext(AdminContext);
  if (!context) {
    throw new Error("useAdmin must be used within an AdminProvider");
  }
  return context;
}
