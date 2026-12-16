import { useEffect } from "react";

export function TodayPage() {
  useEffect(() => {
    document.title = "Today · Orangery";
  }, []);

  return (
    <section className="flex flex-col gap-4" aria-labelledby="today-heading">
      <h1 id="today-heading" className="text-title leading-tight font-bold tracking-title">
        Today
      </h1>
      <div className="flex flex-col gap-2 rounded-card border border-hairline bg-surface p-5 shadow-card">
        <p className="text-body text-ink-2">
          Today's four boxes come next, one for each half-litre bottle, with a plant on the sill above them.
        </p>
      </div>
    </section>
  );
}
