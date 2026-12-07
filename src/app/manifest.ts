import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Griegos",
    short_name: "Griegos",
    description: "Entrena como un guerrero. Respira como un filósofo.",
    lang: "es-CO",
    start_url: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#000000",
    theme_color: "#000000",
    // TODO: reemplazar por el app-icon oficial (greca + mancuerna) en 192/512 px.
    icons: [{ src: "/favicon.ico", sizes: "any", type: "image/x-icon" }],
  };
}
