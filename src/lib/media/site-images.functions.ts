import { createServerFn } from "@tanstack/react-start";

export const getSiteImages = createServerFn({ method: "GET" }).handler(async () => {
  const { publishedImages } = await import("./service.server");
  return publishedImages();
});
