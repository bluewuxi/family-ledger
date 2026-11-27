import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { Check, ChevronDown, Languages } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useUiLanguage } from "../i18n/LanguageProvider";
import type { UiLanguage } from "../i18n/language";

const choices = [{ value: "zh-CN", label: "中文" }, { value: "en", label: "English" }] as const;
interface LanguageMenuProps {
  compact?: boolean;
  placement?: "above" | "below";
  disabled?: boolean;
  className?: string;
}

export function LanguageMenu({ compact = false, placement = "below", disabled = false, className = "" }: LanguageMenuProps) {
  const { language, setLanguage } = useUiLanguage();
  const { t } = useTranslation("common");
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const [supported] = useState(() => typeof HTMLElement !== "undefined" && typeof HTMLElement.prototype.showPopover === "function" && typeof HTMLElement.prototype.hidePopover === "function");
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);

  function close(restoreFocus = false) {
    setOpen(false);
    if (restoreFocus) trigger.current?.focus();
  }
  function select(value: UiLanguage) {
    close(true);
    setFailed(false);
    if (value !== language) void setLanguage(value).catch(() => setFailed(true));
  }
  useEffect(() => {
    if (!open || disabled) return;
    const element = popup.current;
    const button = trigger.current;
    if (!element || !button) return;
    element.showPopover();
    const rect = button.getBoundingClientRect();
    const bounds = element.getBoundingClientRect();
    const viewportWidth = document.documentElement?.clientWidth || window.innerWidth;
    element.style.left = `${Math.max(8, Math.min(rect.left, viewportWidth - bounds.width - 8))}px`;
    const top = placement === "above" ? rect.top - bounds.height - 6 : rect.bottom + 6;
    element.style.top = `${Math.max(8, Math.min(top, window.innerHeight - bounds.height - 8))}px`;
    element.querySelector<HTMLElement>('[aria-checked="true"]')?.focus();
    const outside = (event: PointerEvent) => { if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false); };
    const dismiss = () => setOpen(false);
    document.addEventListener("pointerdown", outside);
    window.addEventListener("resize", dismiss);
    window.addEventListener("scroll", dismiss, true);
    return () => {
      element.hidePopover();
      document.removeEventListener("pointerdown", outside);
      window.removeEventListener("resize", dismiss);
      window.removeEventListener("scroll", dismiss, true);
    };
  }, [open, disabled, placement]);
  useEffect(() => { if (disabled) setOpen(false); }, [disabled]);

  function move(event: KeyboardEvent<HTMLDivElement>) {
    const items = Array.from(popup.current?.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]') ?? []);
    const index = items.indexOf(document.activeElement as HTMLButtonElement);
    if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
      event.preventDefault();
      const next = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : (index + (event.key === "ArrowUp" ? -1 : 1) + items.length) % items.length;
      items[next]?.focus();
    } else if (event.key === "Escape") {
      event.preventDefault(); event.stopPropagation(); close(true);
    } else if (event.key === "Tab") {
      // Return to the trigger before the browser performs its normal Tab movement.
      close(true);
    }
  }
  return <div ref={root} className={`language-menu${compact ? " language-menu-compact" : ""} ${className}`}>
    {supported ? <>
      <button ref={trigger} type="button" className="language-menu-trigger" disabled={disabled} aria-label={t("languageMenu")} title={t("languageMenu")} aria-haspopup="menu" aria-expanded={open && !disabled} aria-controls={id}
        onClick={() => setOpen(value => !value)} onKeyDown={event => { if (event.key === "ArrowDown" || event.key === "ArrowUp") { event.preventDefault(); setOpen(true); } }}>
        <Languages size={18} aria-hidden="true" />{!compact && <><span lang={language}>{language === "en" ? "English" : "中文"}</span><ChevronDown size={14} aria-hidden="true" /></>}
      </button>
      <div ref={popup} id={id} popover="manual" role="menu" aria-label={t("languageMenu")} className="language-menu-popup" onKeyDown={move}>
        {choices.map(choice => <button type="button" key={choice.value} role="menuitemradio" aria-checked={language === choice.value} tabIndex={-1} onClick={() => select(choice.value)}>
          <span lang={choice.value}>{choice.label}</span>{language === choice.value && <Check size={16} aria-hidden="true" />}
        </button>)}
      </div>
    </> : <label className="language-menu-fallback" title={t("languageMenu")}><Languages size={18} aria-hidden="true" /><select aria-label={t("languageMenu")} value={language} disabled={disabled} onChange={event => select(event.target.value as UiLanguage)}>
      {choices.map(choice => <option key={choice.value} value={choice.value} lang={choice.value}>{choice.label}</option>)}
    </select></label>}
    {failed && <span className="language-menu-error" role="alert">{t("languageFailed")}</span>}
  </div>;
}
