import { expect, test } from "@playwright/test";
import { adminBackendPath, adminUrl, isAdminApiRequest } from "./urls";

test.use({ baseURL: adminUrl.href });

test("admin runtime should never call backend API directly from browser", async ({
  page,
}) => {
  const browserApiRequests: string[] = [];
  page.on("request", (request) => {
    const pathname = new URL(request.url()).pathname;
    if (pathname.includes("/api/")) {
      browserApiRequests.push(request.url());
    }
  });

  const summaryPath = `${adminBackendPath}api/v1/operations/summary`;
  await Promise.all([
    page.waitForResponse((response) => {
      const { origin, pathname } = new URL(response.url());
      return (
        response.ok() &&
        origin === adminUrl.origin &&
        pathname.replace(/\/$/, "") === summaryPath
      );
    }),
    page.goto("./"),
  ]);
  expect(browserApiRequests.every(isAdminApiRequest)).toBeTruthy();
  await page.getByRole("link", { name: "条目工作室", exact: true }).click();
  await expect(page).toHaveURL(new URL("entries/", adminUrl).href);
  await expect(page.getByRole("heading", { name: "通用条目工作室" })).toBeVisible();
});
