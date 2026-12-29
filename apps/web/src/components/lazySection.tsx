import { lazy, Suspense, type ComponentType } from "react";
import { useTranslation } from "react-i18next";
import { LoadingBlock } from "./LoadingState";

function LoadFailure() {
  const { t } = useTranslation("common");
  return (
    <div role="alert">
      <p className="form-error">{t("sectionLoadFailed")}</p>
      <button type="button" className="secondary-button" onClick={() => window.location.reload()}>
        {t("reloadPage")}
      </button>
    </div>
  );
}

// A stale tab may reference a removed chunk. Never reload over a draft automatically.
export function lazySection<Props extends object>(load: () => Promise<ComponentType<Props>>) {
  const Content = lazy<ComponentType<Props>>(() => load().then(
    component => ({ default: component }),
    () => ({ default: LoadFailure })
  ));
  return function Section(props: Props) {
    return <Suspense fallback={<LoadingBlock />}><Content {...props} /></Suspense>;
  };
}
