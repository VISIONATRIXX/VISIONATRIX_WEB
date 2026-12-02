import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "VISIONATRIX TECHNOLOGIES",
    short_name: "VISIONATRIX",
    description:
      "Creative Technology Studio building AI automation agents, Next.js & WebGL websites, Unreal Engine 5 3D experiences, and commercial video production.",
    start_url: "/",
    display: "standalone",
    background_color: "#0b0b0f",
    theme_color: "#0b0b0f",
    icons: [
      {
        src: "/LOGO.png",
        sizes: "800x800",
        type: "image/png",
      },
    ],
  };
}
