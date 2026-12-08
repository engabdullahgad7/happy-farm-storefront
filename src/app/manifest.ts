import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "المزرعة السعيدة — HAPPY FARM | لحوم بلدي فاخرة",
    short_name: "المزرعة السعيدة",
    description:
      "لحوم بلدي مختارة من مزارعنا مباشرة بتغليف محكم باكدج وتوصيل مبرد لباب منزلك.",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#7c1d22",
    lang: "ar-EG",
    dir: "rtl",
    icons: [
      {
        src: "/images/brand/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/images/brand/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
