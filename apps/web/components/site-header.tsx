import Link from "next/link";
import { getPreferredLocale } from "../lib/locale";
import { LanguageSelector } from "./language-selector";

export async function SiteHeader() {
  const adminUrl =
    process.env.HARDATLAS_ADMIN_URL ??
    "http://localhost:3001/apps/hardatlas-admin/";
  const locale = await getPreferredLocale();
  return (
    <header className="site-header">
      <Link className="brand" href="/">
        <span className="brand-mark">A</span>
        <span>ATLAS</span>
      </Link>
      <nav aria-label="主导航">
        <Link href="/">探索</Link>
        <Link href="/categories">分类</Link>
        <Link href="/topics">专题</Link>
        <Link href="/about">关于</Link>
        <Link href="/search?q=">全部条目</Link>
        <Link href="/ask">知识问答</Link>
        <Link href="/collections">我的收藏</Link>
      </nav>
      <div className="header-actions">
        <LanguageSelector initialLocale={locale} />
        <Link className="workspace" href="/collections">
          个人空间
        </Link>
        <a className="maintenance-link" href={adminUrl}>
          进入工作台
        </a>
      </div>
    </header>
  );
}
