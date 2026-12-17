import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useNarrowScreen } from "../lib/useNarrowScreen";

export function MaintenanceFilters({values, children}: {values: Array<string | undefined | false>; children: ReactNode}) {
  const { t } = useTranslation("maintenance");
  const narrow = useNarrowScreen();
  const [expanded, setExpanded] = useState(false);
  return <div className="maintenance-filters">
    {narrow && <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
      {t("filter")} <span>{values.filter(Boolean).join(" · ") || t("all")}</span>
      <b aria-hidden="true">{expanded ? "−" : "+"}</b>
    </button>}
    <div hidden={narrow && !expanded}>{children}</div>
  </div>;
}

export function MaintenanceTableScroll({children}: {children: ReactNode}) {
  const { t } = useTranslation("maintenance");
  const wrap = useRef<HTMLDivElement>(null);
  const [overflow, setOverflow] = useState(false);
  useEffect(() => {
    const box = wrap.current;
    if (!box) return;
    const observer = new ResizeObserver(() => setOverflow(box.scrollWidth > box.clientWidth));
    observer.observe(box);
    if (box.firstElementChild) observer.observe(box.firstElementChild);
    return () => observer.disconnect();
  }, []);
  return <div className="maintenance-scroll">
    {overflow && <p className="table-scroll-hint">{t("scrollColumns")}</p>}
    <div className="table-wrap" ref={wrap}>{children}</div>
  </div>;
}
