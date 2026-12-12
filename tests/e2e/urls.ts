import adminConfig from "../../apps/admin/next.config";
import webConfig from "../../apps/web/next.config";

export const webUrl = new URL(
  `${webConfig.basePath ?? ""}/`,
  process.env.HARDATLAS_E2E_WEB_URL ?? "http://127.0.0.1:3000",
);
export const adminUrl = new URL(
  `${adminConfig.basePath ?? ""}/`,
  process.env.HARDATLAS_E2E_ADMIN_URL ?? "http://127.0.0.1:3001",
);
export const apiUrl = (
  process.env.HARDATLAS_E2E_API_URL ?? "http://127.0.0.1:8000"
).replace(/\/$/, "");

export const adminBackendPath = new URL("api/backend/", adminUrl).pathname;
const adminAuthPath = new URL("api/auth/", adminUrl).pathname;

export function isAdminApiRequest(url: string) {
  const { origin, pathname } = new URL(url);
  return (
    origin === adminUrl.origin &&
    (pathname.startsWith(`${adminBackendPath}api/v1/`) ||
      pathname.startsWith(adminAuthPath))
  );
}
