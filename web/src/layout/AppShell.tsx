import { useEffect, type ReactNode } from "react";
import { PersonIcon, SproutIcon, SunIcon } from "../components/ui/icons";
import { AccountPage } from "../features/account";
import { useOwner } from "../features/auth";
import { PlantsPage } from "../features/plants";
import { renewReminder } from "../features/reminder";
import { TodayPage } from "../features/today";
import { cn } from "../lib/cn";
import { followLink, pathFor, useRoute, type RouteName } from "../router";

interface Page {
  name: RouteName;
  label: string;
  icon: ReactNode;
}

const PAGES: readonly Page[] = [
  { name: "today", label: "Today", icon: <SunIcon /> },
  { name: "plants", label: "Plants", icon: <SproutIcon /> },
  { name: "account", label: "Account", icon: <PersonIcon /> },
];

/** A page link in the top bar, on a wide screen. */
function TopLink({ page, current }: { page: Page; current: boolean }) {
  return (
    <a
      href={pathFor(page.name)}
      onClick={followLink(page.name)}
      aria-current={current ? "page" : undefined}
      className={cn(
        "inline-flex min-h-(--size-touch) items-center rounded-control px-3 text-meta font-semibold text-ink-2 no-underline hover:bg-hover hover:text-ink",
        current && "bg-accent-tint text-accent-ink hover:bg-accent-tint hover:text-accent-ink",
      )}
    >
      {page.label}
    </a>
  );
}

/** A tab in the bottom bar, on a phone. */
function Tab({ page, current }: { page: Page; current: boolean }) {
  return (
    <a
      href={pathFor(page.name)}
      onClick={followLink(page.name)}
      aria-current={current ? "page" : undefined}
      className={cn(
        "flex min-h-(--size-touch) flex-1 flex-col items-center justify-center gap-0.5 text-label font-semibold text-muted no-underline",
        current && "text-accent-ink",
      )}
    >
      <span className={cn("flex h-7 w-14 items-center justify-center rounded-pill", current && "bg-accent-tint")}>
        {page.icon}
      </span>
      {page.label}
    </a>
  );
}

function CurrentPage({ route }: { route: RouteName }) {
  if (route === "account") return <AccountPage />;
  if (route === "plants") return <PlantsPage />;
  return <TodayPage />;
}

/**
 * Renews this browser's reminder when the page opens and each time it comes back to the front, since an installed app is
 * seldom loaded anew. It waits until the server has said who is signed in.
 */
function useRenewedReminder(checked: boolean): void {
  useEffect(() => {
    if (!checked) return;
    const renewWhenShown = () => {
      if (document.visibilityState === "visible") void renewReminder();
    };
    void renewReminder();
    document.addEventListener("visibilitychange", renewWhenShown);
    return () => document.removeEventListener("visibilitychange", renewWhenShown);
  }, [checked]);
}

export function AppShell() {
  const route = useRoute();
  useRenewedReminder(useOwner().checked);
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-10 border-b border-hairline bg-ground pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex h-topbar w-full max-w-page items-center justify-between gap-3 px-gutter">
          <p className="text-heading font-bold tracking-title">Orangery</p>
          <nav aria-label="Pages" className="hidden gap-1 md:flex">
            {PAGES.map((page) => (
              <TopLink key={page.name} page={page} current={route === page.name} />
            ))}
          </nav>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-page flex-1 flex-col px-gutter pt-6 pb-[calc(var(--height-tabbar)+max(24px,env(safe-area-inset-bottom)))] md:pb-[max(24px,env(safe-area-inset-bottom))]">
        <CurrentPage route={route} />
      </main>
      <nav
        aria-label="Pages"
        className="fixed inset-x-0 bottom-0 border-t border-hairline bg-ground pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <div className="mx-auto flex h-tabbar w-full max-w-page items-stretch px-2">
          {PAGES.map((page) => (
            <Tab key={page.name} page={page} current={route === page.name} />
          ))}
        </div>
      </nav>
    </div>
  );
}
