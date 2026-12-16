import type { MouseEvent } from "react";
import { AccountPage } from "../features/account";
import { TodayPage } from "../features/today";
import { cn } from "../lib/cn";
import { navigate, pathFor, useRoute, type RouteName } from "../router";

const PAGES = [
  { name: "today", label: "Today" },
  { name: "account", label: "Account" },
] as const satisfies readonly { name: RouteName; label: string }[];

function NavLink({ name, label, current }: { name: RouteName; label: string; current: boolean }) {
  const go = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    navigate(name);
  };
  return (
    <a
      href={pathFor(name)}
      onClick={go}
      aria-current={current ? "page" : undefined}
      className={cn(
        "inline-flex min-h-(--size-touch) items-center rounded-control px-3 text-meta font-semibold text-ink-2 no-underline hover:bg-hover hover:text-ink",
        current && "bg-accent-tint text-accent-ink hover:bg-accent-tint hover:text-accent-ink",
      )}
    >
      {label}
    </a>
  );
}

export function AppShell() {
  const route = useRoute();
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 border-b border-hairline bg-ground pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex h-topbar w-full max-w-page items-center justify-between gap-3 px-gutter">
          <p className="text-heading font-bold tracking-title">Orangery</p>
          <nav aria-label="Pages" className="flex gap-1">
            {PAGES.map((page) => (
              <NavLink key={page.name} name={page.name} label={page.label} current={route === page.name} />
            ))}
          </nav>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-page flex-1 flex-col px-gutter pt-6 pb-[max(24px,env(safe-area-inset-bottom))]">
        {route === "account" ? <AccountPage /> : <TodayPage />}
      </main>
    </div>
  );
}
