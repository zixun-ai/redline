import { Toast } from "@base-ui/react/toast";
import { useLayoutEffect, type HTMLAttributes } from "react";
import { useLanguage } from "@/lib/language";
import { cn } from "@/lib/utils";

// The editor controls expiry so an undo stays available while the document is hidden.
function NoticeViewport({ className, children, ...props }: HTMLAttributes<HTMLDivElement>) {
  const { t } = useLanguage();
  const { add, toasts } = Toast.useToastManager();
  useLayoutEffect(() => { add({ id: "notice", timeout: 0 }); }, [add]);
  return (
    <Toast.Portal>
      <Toast.Viewport data-slot="toast-viewport" aria-label={t("通知", "Notifications")}>
        {toasts.map(toast => (
          <Toast.Root key={toast.id} toast={toast} swipeDirection={[]}
            data-slot="toast" className={cn("rounded-lg border bg-popover text-popover-foreground shadow-lg/5", className)} {...props}>
            <Toast.Content className="flex items-center gap-3">{children}</Toast.Content>
          </Toast.Root>
        ))}
      </Toast.Viewport>
    </Toast.Portal>
  );
}

export function NoticeToast(props: HTMLAttributes<HTMLDivElement>) {
  return <Toast.Provider><NoticeViewport {...props} /></Toast.Provider>;
}
