import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { adminUrl, apiUrl, webUrl } from "./urls";

test.beforeEach(async ({ context }) => {
  await context.addCookies([
    {
      name: "atlas-locale",
      value: "zh-CN",
      url: webUrl.origin,
    },
  ]);
});

test("shared header navigates within Web and opens the deployed Admin", async ({
  page,
}) => {
  await page.goto("about/");
  const header = page.locator("header.site-header");
  const navigation = header.getByRole("navigation", { name: "主导航" });
  await navigation.getByRole("link", { name: "专题", exact: true }).click();
  await expect(page).toHaveURL(new URL("topics/", webUrl).href);
  await expect(
    page.getByRole("heading", { name: "专题入口", level: 1 }),
  ).toBeVisible();

  await navigation.getByRole("link", { name: "全部条目", exact: true }).click();
  await expect(page).toHaveURL(new URL("search/?q=", webUrl).href);
  await page.getByRole("textbox", { name: "搜索百科" }).fill("Ginkgo");
  await page.getByRole("button", { name: "搜索", exact: true }).click();
  await expect(page).toHaveURL((url) => {
    const search = new URL("search/", webUrl);
    return (
      url.origin === search.origin &&
      url.pathname === search.pathname &&
      url.searchParams.get("q") === "Ginkgo"
    );
  });

  await header.getByRole("link", { name: /ATLAS/ }).click();
  await expect(page).toHaveURL(webUrl.href);
  const adminLink = header.getByRole("link", { name: "进入工作台" });
  await expect(adminLink).toHaveAttribute("href", adminUrl.href);
  await adminLink.click();
  await expect(page).toHaveURL(adminUrl.href);
  await expect(
    page.getByRole("heading", { name: "知识维护运行中心", level: 1 }),
  ).toBeVisible();
});

test("homepage search and question submissions stay under the deployed web path", async ({
  page,
}) => {
  await page.goto("./");
  await page.getByRole("textbox", { name: "搜索百科" }).fill("Ginkgo");
  await page.getByRole("button", { name: "搜索", exact: true }).click();
  await expect(page).toHaveURL(new URL("search/?q=Ginkgo", webUrl).href);

  await page.goto("./");
  const question = "雪豹生活在什么环境";
  await page.getByRole("textbox", { name: "搜索百科" }).fill(question);
  await page.getByRole("button", { name: "提问", exact: true }).click();
  await expect(page).toHaveURL(
    new URL(`ask/?q=${encodeURIComponent(question)}`, webUrl).href,
  );
});

test("domain cards open a scalable selected taxonomy view", async ({
  page,
}) => {
  await page.goto("./");

  await expect(
    page.getByRole("heading", { name: "探索世界的每一种知识" }),
  ).toBeVisible();
  await page.locator("a.space-card[href*='space=space-life']").first().click();

  await expect(page).toHaveURL(
    new URL("categories/?space=space-life", webUrl).href,
  );
  await expect(page.getByRole("heading", { name: "动物" })).toBeVisible();
  await expect(
    page.getByRole("link", { name: /查看该分类全部条目/ }),
  ).toHaveAttribute("href", /taxonomy=tax-animals/);
});

test("search browse filters execute in the backend and expose match reasons", async ({
  page,
}) => {
  await page.goto(
    "search/?q=&space=space-life&taxonomy=tax-animals&locale=la&sourceTier=authoritative&minimumSources=1",
  );

  await expect(page.getByText("找到 1 个匹配条目")).toBeVisible();
  await expect(page.getByRole("heading", { name: "雪豹" })).toBeVisible();
  await expect(page.getByText(/分类浏览 · 雪豹/)).toBeVisible();
  await expect(page.getByLabel("知识领域")).toHaveValue("space-life");
  await expect(page.getByLabel("分类节点")).toHaveValue("tax-animals");
  await expect(page.locator('select[name="locale"]')).toHaveValue("la");
  await expect(page.getByLabel("来源等级")).toHaveValue("authoritative");
});

test("category page links to the same filtered search context", async ({
  page,
}) => {
  await page.goto("categories/?space=space-life&taxonomy=tax-animals");

  await expect(page.getByRole("heading", { name: "分类体系" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "动物" })).toBeVisible();

  const link = page.getByRole("link", { name: /查看该分类全部条目/ });
  const searchUrl = new URL(
    "search/?space=space-life&taxonomy=tax-animals",
    webUrl,
  );
  await expect(link).toHaveAttribute(
    "href",
    searchUrl.pathname + searchUrl.search,
  );

  await link.click();
  await expect(page).toHaveURL(searchUrl.href);
  await expect(page.getByRole("heading", { name: "全部条目" })).toBeVisible();
});

test("category page relies on web-proxied API calls during client interactions", async ({
  page,
}) => {
  const browserApiRequests: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname.includes("/api/")) {
      browserApiRequests.push(request.url());
    }
  });

  await page.goto(
    "categories/?space=space-engineering&taxonomy=tax-electronics",
  );
  await expect(page.getByRole("heading", { name: "电子元件" })).toBeVisible();
  const proxyPath = new URL("api/", webUrl).pathname;
  expect(
    browserApiRequests.every((url) => {
      const { origin, pathname } = new URL(url);
      return origin === webUrl.origin && pathname.startsWith(proxyPath);
    }),
  ).toBeTruthy();
});

test("content language preference survives navigation and localizes entries", async ({
  page,
}) => {
  await page.goto("entry/snow-leopard/");

  await page.getByLabel("内容语言").first().selectOption("en");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(
    page.getByRole("heading", { level: 1, name: "Snow leopard" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { level: 2, name: "Overview" }),
  ).toBeVisible();

  await page.goto("categories/?space=space-engineering");
  await expect(
    page.getByText("Engineering and Technology").first(),
  ).toBeVisible();
});

test("natural-language answers stay same-origin and expose fixed evidence", async ({
  page,
}, testInfo) => {
  const browserApiRequests: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname.includes("/api/")) {
      browserApiRequests.push(request.url());
    }
  });

  await page.goto("ask/?q=雪豹生活在什么环境");

  await expect(
    page.getByRole("heading", { name: "雪豹生活在什么环境" }),
  ).toBeVisible();
  await expect(page.getByText("证据充分")).toBeVisible();
  await expect(page.getByText(/高海拔环境/).first()).toBeVisible();
  await expect(page.getByText(/IUCN Red List/).first()).toBeVisible();
  await expect(page.getByText(/rev-snow-leopard/).first()).toBeVisible();
  const answerPath = new URL("api/backend/answers", webUrl).pathname;
  expect(
    browserApiRequests.some(
      (url) => new URL(url).pathname.replace(/\/$/, "") === answerPath,
    ),
  ).toBeTruthy();
  expect(
    browserApiRequests.every(
      (url) => new URL(url).origin === webUrl.origin,
    ),
  ).toBeTruthy();

  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  await testInfo.attach("answer-axe-results", {
    body: JSON.stringify(results, null, 2),
    contentType: "application/json",
  });
  expect(
    results.violations.filter(
      (violation) =>
        violation.impact === "serious" || violation.impact === "critical",
    ),
  ).toEqual([]);
});

test("fixed revision URLs remain immutable public resources", async ({
  page,
  request,
}) => {
  const response = await request.get(
    `${apiUrl}/api/v1/entities/ginkgo`,
  );
  expect(response.ok()).toBeTruthy();
  const entity = (await response.json()) as {
    ref: { slug: string };
    revision: { revisionId: string };
  };

  await page.goto(
    `entry/${entity.ref.slug}/revisions/${entity.revision.revisionId}/`,
  );
  await expect(page.getByText("正在查看历史修订")).toBeVisible();
  await expect(
    page.getByText(entity.revision.revisionId).first(),
  ).toBeVisible();

  const fixed = await request.get(
    `${apiUrl}/api/v1/entities/${entity.ref.slug}/revisions/${entity.revision.revisionId}`,
  );
  expect(fixed.headers()["cache-control"]).toContain("immutable");
  expect(fixed.headers().etag).toBeTruthy();
});

test("saving a fixed entry revision reads and writes through the deployed Web BFF", async ({
  page,
  request,
}) => {
  const session = await request.get(new URL("api/auth/session/", webUrl).href);
  expect(await session.json()).toMatchObject({
    authenticated: true,
    mode: "development",
  });
  const created = await request.post(
    new URL("api/backend/api/v1/collections/", webUrl).href,
    { data: { name: "E2E revision collection", description: "" } },
  );
  expect(created.status()).toBe(201);
  const collection = (await created.json()) as {
    id: string;
    createdBy: string;
  };
  expect(collection.createdBy).toBe("atlas-web-reader");

  const entityResponse = await request.get(
    `${apiUrl}/api/v1/entities/snow-leopard`,
  );
  expect(entityResponse.ok()).toBeTruthy();
  const entity = (await entityResponse.json()) as {
    ref: { id: string; slug: string };
    revision: { revisionId: string };
  };
  const itemsPath = `api/backend/api/v1/collections/${collection.id}/items`;
  const expectedItemsUrl = new URL(itemsPath, webUrl).href;
  const waitForItems = (method: "GET" | "POST") =>
    page.waitForResponse(
      (response) =>
        response.request().method() === method &&
        new URL(response.url())
          .pathname.replace(/\/$/, "")
          .endsWith(itemsPath) &&
        (response.status() < 300 || response.status() >= 400),
    );

  const [before] = await Promise.all([
    waitForItems("GET"),
    page.goto(
      `entry/${entity.ref.slug}/revisions/${entity.revision.revisionId}/`,
    ),
  ]);
  const [saved] = await Promise.all([
    waitForItems("POST"),
    page.getByRole("button", { name: /收藏条目/ }).click(),
  ]);
  for (const response of [before, saved]) {
    expect(response.url().replace(/\/$/, "")).toBe(expectedItemsUrl);
    expect(response.ok()).toBeTruthy();
  }
  const savedRevision = {
    collectionId: collection.id,
    entityId: entity.ref.id,
    entityRevisionId: entity.revision.revisionId,
    savedBy: "atlas-web-reader",
  };
  expect(await before.json()).toEqual([]);
  expect(await saved.json()).toMatchObject(savedRevision);
  await expect(page.getByRole("button", { name: /已收藏当前版本/ })).toBeDisabled();

  const [after] = await Promise.all([waitForItems("GET"), page.reload()]);
  expect(after.url().replace(/\/$/, "")).toBe(expectedItemsUrl);
  expect(after.ok()).toBeTruthy();
  expect(await after.json()).toEqual(
    expect.arrayContaining([expect.objectContaining(savedRevision)]),
  );
  await expect(page.getByRole("button", { name: /已收藏当前版本/ })).toBeDisabled();
});

test("collection workspace reads and removes saved revisions through the deployed Web BFF", async ({
  page,
  request,
}) => {
  const collectionsPath = "api/backend/api/v1/collections";
  const collectionName = "E2E workspace collection";
  const emptyCollectionName = "E2E empty workspace collection";
  const created = await request.post(
    new URL(`${collectionsPath}/`, webUrl).href,
    { data: { name: collectionName, description: "" } },
  );
  expect(created.status()).toBe(201);
  const collection = (await created.json()) as { id: string };
  const collectionPath = `${collectionsPath}/${encodeURIComponent(collection.id)}`;
  const itemsPath = `${collectionPath}/items`;

  const entityResponse = await request.get(
    `${apiUrl}/api/v1/entities/snow-leopard`,
  );
  expect(entityResponse.ok()).toBeTruthy();
  const entity = (await entityResponse.json()) as {
    ref: { id: string };
    revision: { revisionId: string };
  };
  const seeded = await request.post(new URL(`${itemsPath}/`, webUrl).href, {
    data: {
      entityId: entity.ref.id,
      entityRevisionId: entity.revision.revisionId,
      note: "E2E workspace saved revision",
      tags: [],
    },
  });
  expect(seeded.status()).toBe(200);

  async function waitForCollectionResponse(
    method: "GET" | "POST" | "DELETE",
    path: string,
  ) {
    const response = await page.waitForResponse(
      (response) =>
        response.request().method() === method &&
        new URL(response.url())
          .pathname.replace(/\/$/, "")
          .endsWith(`/${path}`) &&
        (response.status() < 300 || response.status() >= 400),
    );
    expect(response.url().replace(/\/$/, "")).toBe(new URL(path, webUrl).href);
    return response;
  }

  const [loaded] = await Promise.all([
    waitForCollectionResponse("GET", itemsPath),
    page.goto("collections/"),
  ]);
  expect(loaded.status()).toBe(200);
  const savedItem = page.getByRole("article").filter({
    hasText: "E2E workspace saved revision",
  });
  await expect(savedItem.getByText(entity.revision.revisionId)).toBeVisible();

  await page
    .getByRole("textbox", { name: "新收藏夹名称" })
    .fill(emptyCollectionName);
  const [createdFromWorkspace] = await Promise.all([
    waitForCollectionResponse("POST", collectionsPath),
    page.getByRole("button", { name: "创建", exact: true }).click(),
  ]);
  expect(createdFromWorkspace.status()).toBe(201);
  const emptyCollectionHeading = page.getByRole("heading", {
    name: emptyCollectionName,
  });
  await expect(emptyCollectionHeading).toBeVisible();
  const emptyNotice = page.getByText("还没有保存的条目");
  await expect(emptyNotice).toBeVisible();

  const collectionButton = page
    .getByRole("navigation", { name: "收藏夹" })
    .getByRole("button", { name: new RegExp(`^${collectionName} `) });
  const [selected] = await Promise.all([
    waitForCollectionResponse("GET", itemsPath),
    collectionButton.click(),
  ]);
  expect(selected.status()).toBe(200);
  await expect(savedItem).toBeVisible();

  const [removedItem, remainingItems] = await Promise.all([
    waitForCollectionResponse(
      "DELETE",
      `${itemsPath}/${encodeURIComponent(entity.ref.id)}`,
    ),
    waitForCollectionResponse("GET", itemsPath),
    savedItem.getByRole("button", { name: "移除" }).click(),
  ]);
  expect(removedItem.status()).toBe(200);
  expect(await removedItem.json()).toEqual({ removed: true });
  expect(remainingItems.status()).toBe(200);
  expect(await remainingItems.json()).toEqual([]);
  await expect(emptyNotice).toBeVisible();

  const [removedCollection] = await Promise.all([
    waitForCollectionResponse("DELETE", collectionPath),
    page.getByRole("button", { name: "删除收藏夹" }).click(),
  ]);
  expect(removedCollection.status()).toBe(200);
  expect(await removedCollection.json()).toEqual({ removed: true });
  await expect(collectionButton).toHaveCount(0);
  await expect(emptyCollectionHeading).toBeVisible();
});

test("public discovery has no serious automated accessibility violations", async ({
  page,
}, testInfo) => {
  await page.goto("search/?q=Ginkgo");
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  const serious = results.violations.filter(
    (violation) =>
      violation.impact === "serious" || violation.impact === "critical",
  );
  await testInfo.attach("axe-results", {
    body: JSON.stringify(results, null, 2),
    contentType: "application/json",
  });
  expect(serious).toEqual([]);
});

test("topics page presents published domains as cards", async ({ page }) => {
  await page.goto("topics/");

  await expect(
    page.getByRole("heading", { level: 1, name: "专题入口" }),
  ).toBeVisible();
  await expect(
    page.locator(".topic-card").filter({ hasText: "Life" }).or(
      page.locator(".topic-card").filter({ hasText: "生命" }),
    ),
  ).toBeVisible();
});

test("about page explains universal encyclopedia goals", async ({ page }) => {
  await page.goto("about/");

  await expect(
    page.getByRole("heading", { level: 1, name: "Atlas 维基栈" }),
  ).toBeVisible();
  await expect(page.getByText("架构目标")).toBeVisible();
  await expect(page.getByText("扩展策略")).toBeVisible();
});
