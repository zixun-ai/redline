import { useLanguage } from "@/lib/language";
import { useEffect, useState, type ReactNode } from "react";
import { CircleAlert, Loader2 } from "lucide-react";
import { Alert, AlertDescription } from "./ui/alert";
import { Button } from "./ui/button";
import { runEditorSession, type EditorStore } from "../lib/persistence";

type SessionView =
  | { status: "opening" | "blocked" | "unavailable" }
  | { status: "editing"; store: EditorStore };

export function EditorSession({ children }: { children: (store: EditorStore) => ReactNode }) {
  const { t } = useLanguage();
  const [view, setView] = useState<SessionView>({ status: "opening" });
  useEffect(() => {
    const session = new AbortController();
    void runEditorSession(session.signal, store => setView({ status: "editing", store })).then(status => {
      if (status && !session.signal.aborted) setView({ status });
    });
    return () => session.abort();
  }, []);

  if (view.status === "editing") {
    const { store } = view;
    if (!store.temporary) return children(store);
    return (
      <div className="flex h-full min-h-0 flex-col print:block print:h-auto">
        <Alert variant="warning" role="status" data-editor-session="temporary" className="chrome shrink-0 rounded-none border-x-0 border-t-0">
          <CircleAlert aria-hidden="true" />
          <AlertDescription>
            {t("临时会话：浏览器无法保护独占保存。可继续编辑，修改只留在本页；关闭前请到「版本」下载备份。", "Temporary session. Changes stay on this page because the browser cannot lock the saved resume. Download a backup from Versions before you close this page.")}
            {store.sourceUnavailable && <p>{t("部分本机数据无法读取。请先核对内容，或导入已有备份。", "Some saved data could not be read. Check the resume or restore a backup.")}</p>}
          </AlertDescription>
        </Alert>
        <div className="min-h-0 flex-1 print:block">{children(store)}</div>
      </div>
    );
  }
  const { status } = view;
  return (
    <main data-editor-status={status} className="mx-auto mt-24 max-w-md space-y-4 p-6">
      <Alert role="status" variant={status === "opening" ? "default" : "warning"}>
        {status === "opening" ? <Loader2 className="motion-safe:animate-spin" aria-hidden="true" /> : <CircleAlert aria-hidden="true" />}
        <AlertDescription>
          {status === "opening" ? t("正在打开简历…", "Opening resume…")
            : status === "blocked" ? t("简历已在另一个标签页打开。请先关闭原来的编辑页，再重新打开。", "The resume is open in another tab. Close that editor tab, then reopen the resume here.")
            : t("浏览器无法保护简历的保存。请使用 Chrome 打开，并允许本地存储。", "The browser cannot protect your saved resume. Open Redline in Chrome and allow local storage.")}
        </AlertDescription>
      </Alert>
      {status !== "opening" && <Button onClick={() => location.reload()}>{t("重新打开", "Reopen")}</Button>}
    </main>
  );
}
