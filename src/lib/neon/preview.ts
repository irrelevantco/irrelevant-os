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
  switch (path) {
    case "/login":
    case "/setup":
    case "/signup":
    case "/onboarding":
    case "/dashboard":
      return "/neon";
    case "/dashboard/playbook":
    case "/dashboard/leads":
    case "/dashboard/pipeline":
      return "/neon?view=" + path.split("/")[2];
    default:
      return "/neon?view=unavailable";
  }
}
