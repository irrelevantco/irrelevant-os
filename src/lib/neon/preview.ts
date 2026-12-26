import { views } from "./navigation";
// Route incomplete Render previews away from legacy sign-in even before provisioning.
export function previewWorkspace(env = process.env) {
  return (
    env.IRRELEVANT_DESKTOP !== "true" &&
    (env.RENDER
      ? env.IS_PULL_REQUEST === "true"
      : env.WEBSITE_STAGE === "preview" && !!env.NEON_DATABASE_URL)
  );
}

export const previewOrigin = "https://irrelevant-os-personal-pr-7.onrender.com";

export function previewPath(path: string) {
  if (path === "/dashboard/leads/trash") return "/portal?view=trash";
  const section = views.find((v) => path === "/dashboard/" + v);
  if (section) return "/portal?view=" + section;
  switch (path) {
    case "/neon":
    case "/login":
    case "/setup":
    case "/signup":
    case "/onboarding":
    case "/dashboard":
      return "/portal";
    default:
      return "/portal?view=unavailable";
  }
}
