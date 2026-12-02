import type { Metadata, Viewport } from "next";
import { Inter, Outfit, Michroma, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { AdminProvider } from "@/context/AdminContext";
import NetworkStatusBanner from "@/components/NetworkStatusBanner";
import { fetchInitialPublicCatalog } from "@/utils/publicData";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const outfit = Outfit({
  variable: "--font-outfit-custom",
  subsets: ["latin"],
});

const michroma = Michroma({
  variable: "--font-michroma",
  subsets: ["latin"],
  weight: ["400"],
});

const jetBrainsMono = JetBrains_Mono({
  variable: "--font-mono-custom",
  subsets: ["latin"],
  weight: ["300", "400"],
});

export const revalidate = 300;

export const viewport: Viewport = {
  themeColor: "#0b0b0f",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL("https://www.visionatrix.site"),
  title: {
    default: "VISIONATRIX | AI Automation, WebGL & Creative Tech Studio",
    template: "%s | VISIONATRIX TECHNOLOGIES",
  },
  description:
    "VISIONATRIX TECHNOLOGIES builds AI automation agents, Next.js & WebGL websites, Unreal Engine 5 3D experiences, and commercial video production worldwide.",
  keywords: [
    "VISIONATRIX TECHNOLOGIES",
    "VISIONATRIX",
    "AI Automation Agency",
    "Next.js Web Development",
    "WebGL Three.js Studio",
    "Unreal Engine 5 Development",
    "CGI & Video Production",
    "Creative Technology Studio",
    "Yuvraj Rathod",
  ],
  authors: [{ name: "Yuvraj Rathod", url: "https://www.yuvrajrathod.online/" }],
  creator: "Yuvraj Rathod",
  publisher: "VISIONATRIX TECHNOLOGIES",
  alternates: {
    canonical: "https://www.visionatrix.site/",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  openGraph: {
    title: "VISIONATRIX | AI Automation, WebGL & Creative Tech Studio",
    description:
      "VISIONATRIX TECHNOLOGIES builds AI automation agents, Next.js & WebGL websites, Unreal Engine 5 3D experiences, and commercial video production worldwide.",
    url: "https://www.visionatrix.site/",
    siteName: "VISIONATRIX TECHNOLOGIES",
    images: [
      {
        url: "https://www.visionatrix.site/LOGO.png",
        width: 800,
        height: 800,
        alt: "VISIONATRIX TECHNOLOGIES Logo",
      },
    ],
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "VISIONATRIX | AI Automation, WebGL & Creative Tech Studio",
    description:
      "VISIONATRIX TECHNOLOGIES builds AI automation agents, Next.js & WebGL websites, Unreal Engine 5 3D experiences, and commercial video production worldwide.",
    images: ["https://www.visionatrix.site/LOGO.png"],
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const initialData = await fetchInitialPublicCatalog();

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": ["Organization", "ProfessionalService"],
        "@id": "https://www.visionatrix.site/#organization",
        name: "VISIONATRIX TECHNOLOGIES",
        alternateName: ["VISIONATRIX", "Visionatrix Studio"],
        url: "https://www.visionatrix.site/",
        logo: {
          "@type": "ImageObject",
          url: "https://www.visionatrix.site/LOGO.png",
          width: 800,
          height: 800,
        },
        email: "visionatrixx@gmail.com",
        foundingDate: "2026",
        areaServed: "Worldwide",
        priceRange: "$$$",
        founder: { "@id": "https://www.visionatrix.site/#founder" },
        description:
          "VISIONATRIX TECHNOLOGIES is a creative technology studio specializing in custom AI automation workflows, Next.js & WebGL web engineering, Unreal Engine 5 real-time 3D, CGI advertising, and commercial video production.",
        knowsAbout: [
          "Next.js Web Development",
          "WebGL & Three.js",
          "AI Agent Automation",
          "n8n & LangChain",
          "Unreal Engine 5.5",
          "3D Architectural Visualization",
          "Commercial Video Editing & CGI",
          "Spatial XR & Apple Vision Pro",
        ],
        hasOfferCatalog: {
          "@type": "OfferCatalog",
          name: "Visionatrix Creative Technology Services",
          itemListElement: initialData.services.map((s) => ({
            "@type": "Offer",
            itemOffered: {
              "@type": "Service",
              name: s.title,
              description: s.description,
            },
          })),
        },
      },
      {
        "@type": "Person",
        "@id": "https://www.visionatrix.site/#founder",
        name: "Yuvraj Rathod",
        jobTitle: "Founder & Creative Technologist",
        url: "https://www.yuvrajrathod.online/",
        worksFor: { "@id": "https://www.visionatrix.site/#organization" },
      },
      {
        "@type": "WebSite",
        "@id": "https://www.visionatrix.site/#website",
        name: "VISIONATRIX TECHNOLOGIES",
        url: "https://www.visionatrix.site/",
        inLanguage: "en-US",
        publisher: { "@id": "https://www.visionatrix.site/#organization" },
      },
      {
        "@type": "FAQPage",
        "@id": "https://www.visionatrix.site/#faq",
        mainEntity: [
          {
            "@type": "Question",
            name: "What services does VISIONATRIX TECHNOLOGIES offer?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "VISIONATRIX TECHNOLOGIES is a creative technology studio specializing in Next.js & WebGL web engineering, custom AI automation agents (n8n, LangChain, OpenAI, Claude), Unreal Engine 5.5 real-time 3D & architectural visualization, commercial video editing, CGI advertising, and spatial XR experiences.",
            },
          },
          {
            "@type": "Question",
            name: "What are the main rendering and web systems used?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "We prioritize Octane Render and Redshift for offline product and commercial renders, and Unreal Engine 5.5 (Lumen/Path Tracing) for spatial WebXR and virtual production sets. Custom Next.js, TypeScript, and Three.js/WebGL pipelines are engineered for interactive 60/120fps web portals.",
            },
          },
          {
            "@type": "Question",
            name: "How long does a web, AI, or 3D project take?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Custom Next.js websites and AI workflow automations typically launch within 2–4 weeks. Volumetric capture and Unreal Engine 5 3D engagements take 1 week for scoping and 2–3 weeks for production and GPU optimization depending on target platforms.",
            },
          },
          {
            "@type": "Question",
            name: "What are typical project budgets and engagement models?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Project engagements start from $5K–$15K for brand websites, commercial reels, and focused AI automations, scaling to $15K–$40K for full-stack SaaS platforms and WebGL portals, and $40K–$100K+ for enterprise multi-agent architectures and Unreal Engine 5 virtual production.",
            },
          },
          {
            "@type": "Question",
            name: "Do you build secure enterprise and medical visualizations?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Yes. We enforce strict compliance and security standards, executing local GPU computations to protect sensitive telemetry data and configuring row-level security (RLS) policies on isolated PostgreSQL/Supabase databases.",
            },
          },
        ],
      },
    ],
  };

  return (
    <html
      lang="en"
      className={`${inter.variable} ${outfit.variable} ${michroma.variable} ${jetBrainsMono.variable} h-full antialiased`}
    >
      <head>
        <link rel="alternate" type="text/plain" title="LLM Context" href="/llms.txt" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body className="min-h-full flex flex-col bg-[#0b0b0f] text-white">
        <div className="noise-overlay" />
        <AdminProvider initialData={initialData}>{children}</AdminProvider>
        <NetworkStatusBanner />
      </body>
    </html>
  );
}
