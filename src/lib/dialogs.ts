import type { Message } from "./types";

export type PendingAction =
  | { kind: "comment"; targetId: string; text: string; quote?: string; quoteRange?: Message["quoteRange"] }
  | { kind: "reply"; threadId: string; text: string }
  | { kind: "retry"; threadId: string; messageId: string };

export type Step = "import" | "tailor" | "audit";

type KeyDialog = { open: "key" } & (
  | { back: null; pending?: PendingAction }
  | { back: { to: Step; run: boolean }; pending?: never }
);

export type Dialogs =
  | { open: null; pending?: PendingAction }
  | { open: Step; resume: boolean }
  | { open: "block" }
  | KeyDialog;

export type DialogEvent =
  | { type: "open"; name: Step | "block" | "key" }
  | { type: "needKey"; from: Step }
  | { type: "actionNeedsKey"; action: PendingAction }
  | { type: "keySaved"; key: string }
  | { type: "keyClosed" }
  | { type: "resumed" }
  | { type: "close" };

export const CLOSED: Dialogs = { open: null };

const isStep = (open: Dialogs["open"]): open is Step => open === "import" || open === "tailor" || open === "audit";

export function dialogs(s: Dialogs, e: DialogEvent): Dialogs {
  switch (e.type) {
    case "open":
      if (e.name === "key") return { open: "key", back: isStep(s.open) ? { to: s.open, run: false } : null };
      return e.name === "block" ? { open: "block" } : { open: e.name, resume: false };
    case "needKey":
      return { open: "key", back: { to: e.from, run: true } };
    case "actionNeedsKey":
      return { open: "key", back: null, pending: e.action };
    case "keySaved":
      if (s.open !== "key") return s;
      if (s.pending && e.key.trim()) return { open: null, pending: s.pending };
      return s.back ? { open: s.back.to, resume: s.back.run && !!e.key } : CLOSED;
    case "keyClosed":
      if (s.open !== "key") return s;
      return s.back ? { open: s.back.to, resume: false } : CLOSED;
    case "resumed":
      if (s.open === null) return CLOSED;
      return isStep(s.open) ? { open: s.open, resume: false } : s;
    case "close":
      return CLOSED;
  }
}

export const resuming = (s: Dialogs, step: Step) => s.open === step && s.resume;
