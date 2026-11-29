import { EvidenceWarning } from "./EvidenceWarning";
import { localizeError } from "@/lib/errorLocale";
import { useLanguage } from "@/lib/language";
import { ContentForm } from "./LeftPanel";
import type { ExportIssue } from "../lib/check";
import { createContext, useContext, useEffect, useId, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { ExternalLink, FileUp } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Alert, AlertDescription } from "./ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog as DialogRoot, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { Resume } from "../lib/types";
import { AI_DEFAULTS, AiError, auditResume, checkInputText, MAX_INPUT_CHARS, structureResume, tailorResume, testKey, validateAiSettings, type AiSettings, type TailorResult } from "../lib/deepseek";
import { fileToText } from "../lib/files";
import { unsupportedClaims } from "../lib/check";
import { resumeText } from "../lib/nodes";

/** False while a dialog is on its way out; it stays mounted just long enough to animate. */
export const DialogOpen = createContext(true);

/** `guarded` holds work a stray click on the backdrop would lose; only its buttons and Esc close it then. */
function Dialog({ title, onClose, children, wide = false, keepFocus = false, guarded = false }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean; keepFocus?: boolean; guarded?: boolean }) {
  const open = useContext(DialogOpen);
  return (
    <DialogRoot open={open} disablePointerDismissal={guarded} onOpenChange={(next) => !next && onClose()}>
      <DialogContent aria-describedby={undefined} className={cn("dialog chrome", wide && "max-w-[1000px]")}
        finalFocus={!keepFocus}>
        <DialogHeader><DialogTitle>{title}</DialogTitle></DialogHeader>
        <div>{children}</div>
      </DialogContent>
    </DialogRoot>
  );
}

const message = (e: unknown) => (e instanceof AiError ? e.message : "出错了，请重试。");
const destination = (settings: AiSettings, english: boolean) => {
  try { return new URL(settings.baseUrl).host; }
  catch { return english ? "Invalid address" : "无效地址"; }
};

function DataScope({ sends, omits, to }: { sends: string; omits: string; to: AiSettings }) {
  const { english, t } = useLanguage();
  return (
    <dl className="data-scope">
      <dt>{t("发送", "Sends")}</dt><dd>{sends}</dd>
      <dt>{t("不发送", "Doesn’t send")}</dt><dd>{omits}</dd>
      <dt>{t("发往", "Sends to")}</dt><dd>{t(`${destination(to, english)}，模型 ${to.model}`, `${destination(to, english)}, model ${to.model}`)}</dd>
    </dl>
  );
}

function ProgressNote({ chars }: { chars: number }) {
  const { t } = useLanguage();
  return <p className="dialog-note" role="status" aria-live="polite">{chars > 0 ? t(`正在接收回复 · 已收到 ${chars} 个字符。完成并核对格式后才生成建议。`, `Receiving response (${chars} characters so far). Suggestions appear after Redline receives and checks the full response.`) : t("正在连接 AI 服务，等待回复…", "Connecting to the AI service…")}</p>;
}

export function KeyDialog({ current, remember, settings = AI_DEFAULTS, onSave, onClose }: { current: string; remember: boolean; settings?: AiSettings; onSave: (key: string, remember: boolean, settings: AiSettings) => void; onClose: () => void }) {
  const { english, t } = useLanguage();
  const [key, setKey] = useState(current);
  const [config, setConfig] = useState(settings);
  const [rememberKey, setRememberKey] = useState(remember);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const open = useContext(DialogOpen);
  const isOpen = useRef(open);
  isOpen.current = open;
  const request = useRef<AbortController | null>(null);
  const cancel = () => { request.current?.abort(); request.current = null; setBusy(false); };
  useEffect(() => {
    if (!open) cancel();
    return () => request.current?.abort();
  }, [open]);

  const save = async () => {
    if (!isOpen.current || !key.trim() || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError("");
    try {
      const checked = validateAiSettings(config);
      await testKey(key.trim(), controller.signal, checked);
      if (isOpen.current && request.current === controller && !controller.signal.aborted) onSave(key.trim(), rememberKey, checked);
    } catch (e) {
      if (!controller.signal.aborted) setError(message(e));
    } finally {
      if (request.current === controller) { request.current = null; setBusy(false); }
    }
  };

  return (
    <Dialog title={destination(config, english) === "api.deepseek.com" ? t("连接 DeepSeek", "Connect to DeepSeek") : t("连接 AI 服务", "Connect to an AI service")} onClose={() => { isOpen.current = false; cancel(); onClose(); }}>
      <p className="dialog-note">
        {t(
          `默认刷新后清除 Key。勾选“记住 API Key”会保存到此浏览器，共用电脑请勿勾选。验证仅向 ${destination(config, english)} 发送测试消息，不发送简历。`,
          `Reloading clears the key unless you save it in this browser. Leave “Remember API key” unchecked on shared computers. Verification sends a test message to ${destination(config, english)} and excludes your resume.`,
        )}
      </p>
      <label className="field"><span>Base URL</span>
        <Input type="url" value={config.baseUrl} maxLength={2048} autoCapitalize="none" spellCheck={false} placeholder="https://api.deepseek.com"
          onChange={(e) => { cancel(); setConfig({ ...config, baseUrl: e.target.value }); setKey(""); setRememberKey(false); setError(""); }} />
      </label>
      <p className="dialog-note">{t("填写兼容 OpenAI Chat Completions 的地址，可带 /v1。更改地址后需重新填写 Key。仅本机地址允许 HTTP。", "Use an OpenAI-compatible Chat Completions URL, with or without /v1. Re-enter the key if you change the URL. Use HTTPS except for local addresses.")}</p>
      <label className="field"><span>{t("模型名称", "Model name")}</span>
        <Input value={config.model} maxLength={128} autoCapitalize="none" spellCheck={false}
          onChange={(e) => { cancel(); setConfig({ ...config, model: e.target.value }); setError(""); }} />
      </label>
      <label className="field">
        <span>API Key</span>
        <Input type="password" autoFocus value={key} placeholder="sk-…" autoComplete="off"
          onChange={(e) => { cancel(); setKey(e.target.value); setError(""); }} onKeyDown={(e) => e.key === "Enter" && !e.nativeEvent.isComposing && void save()} />
      </label>
      <label className="flex w-fit cursor-pointer items-center gap-2 text-sm pointer-coarse:min-h-11">
        <Checkbox checked={rememberKey} aria-label={t("记住 API Key", "Remember API key")}
          onCheckedChange={(checked) => { cancel(); setRememberKey(checked); }} />
        {t("记住 API Key", "Remember API key")}
      </label>
      {error && <Alert variant="error" className="my-2"><AlertDescription>{localizeError(error, english)}</AlertDescription></Alert>}
      <div className="dialog-foot">
        {current && <Button variant="destructive-outline" className="ml-0 mr-auto max-md:mt-3" onClick={() => { cancel(); onSave("", false, settings); }}>{t("移除", "Remove")}</Button>}
        {destination(config, english) === "api.deepseek.com" && <a href="https://platform.deepseek.com/api_keys" target="_blank" rel="noreferrer">{t("获取 API Key", "Get an API key")}<ExternalLink size={12} /></a>}
        <Button loading={busy} disabled={!key.trim()} onClick={() => void save()}>
          {t("验证并保存", "Verify and save")}
        </Button>
      </div>
    </Dialog>
  );
}

type ImportPhase =
  | { at: "edit"; error: string }
  | { at: "reading" }
  | { at: "structuring" }
  | { at: "review"; resume: Resume; source: string; extra: string[] };
type ImportTask = { kind: "read" | "structure"; controller: AbortController };

const review = (resume: Resume, source: string): ImportPhase =>
  ({ at: "review", resume, source, extra: unsupportedClaims(resumeText(resume), source) });

export function ImportDialog({ apiKey, settings = AI_DEFAULTS, onNeedKey, onImport, onClose, draft, onDraft, resumeRun, onResumed }: {
  apiKey: string; settings?: AiSettings; onNeedKey: () => void; onImport: (r: Resume) => void; onClose: () => void;
  draft: string; onDraft: (text: string) => void; resumeRun: boolean; onResumed: () => void;
}) {
  const { english, t } = useLanguage();
  const [text, setTextState] = useState(draft);
  const setText = (t: string) => { setTextState(t); onDraft(t); };
  const [phase, setPhase] = useState<ImportPhase>({ at: "edit", error: "" });
  const [fileName, setFileName] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const [chars, setChars] = useState(0);
  const textId = useId();
  const task = useRef<ImportTask | null>(null);
  const open = useContext(DialogOpen);
  const isOpen = useRef(open);
  isOpen.current = open;
  const cancel = () => {
    const running = task.current;
    task.current = null;
    running?.controller.abort();
  };
  const canPublish = (running: ImportTask) =>
    isOpen.current && task.current === running && !running.controller.signal.aborted;
  const close = () => {
    isOpen.current = false;
    cancel();
    if (phase.at === "reading" || phase.at === "structuring") setPhase({ at: "edit", error: "" });
    onClose();
  };
  useEffect(() => {
    if (!open) cancel();
    return cancel;
  }, [open]);

  const editDraft = (next: string) => {
    if (task.current?.kind === "read") {
      cancel();
      setPhase({ at: "edit", error: "" });
    } else if (phase.at === "edit" && phase.error) setPhase({ at: "edit", error: "" });
    setText(next);
  };

  const pickFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !isOpen.current || task.current || phase.at !== "edit") return;
    e.target.value = "";
    const running: ImportTask = { kind: "read", controller: new AbortController() };
    task.current = running;
    setPhase({ at: "reading" });
    try {
      const text = await fileToText(file, running.controller.signal);
      if (!canPublish(running)) return;
      setText(text);
      setFileName(file.name);
      setPhase({ at: "edit", error: "" });
    } catch (err) {
      if (canPublish(running)) setPhase({ at: "edit", error: message(err) });
    } finally {
      if (task.current === running) task.current = null;
    }
  };

  const run = async () => {
    if (!isOpen.current || task.current || phase.at !== "edit" || !text.trim()) return;
    try { checkInputText(text); } catch (e) { setPhase({ at: "edit", error: message(e) }); return; }
    if (!apiKey) return onNeedKey();
    const source = text;
    setPhase({ at: "structuring" });
    setChars(0);
    const running: ImportTask = { kind: "structure", controller: new AbortController() };
    task.current = running;
    try {
      const resume = await structureResume(apiKey, source, running.controller.signal, settings, (value) => {
        if (canPublish(running)) setChars(value);
      });
      if (canPublish(running)) setPhase(review(resume, source));
    } catch (e) {
      if (canPublish(running)) setPhase({ at: "edit", error: message(e) });
    } finally {
      if (task.current === running) task.current = null;
    }
  };

  useEffect(() => {
    if (!resumeRun) return;
    onResumed();
    if (text.trim()) void run();
  }, []);

  if (phase.at === "review") {
    const result = phase;
    const count = result.resume.sections.reduce((n, s) => n + (s.kind === "text" ? 0 : s.items.length), 0);
    return (
      <Dialog title={t("确认导入", "Confirm import")} onClose={close} wide guarded>
        <p className="dialog-note">
          {t(
            `识别出 ${result.resume.basics.name || "未命名"}，${result.resume.sections.length} 个模块、${count} 个条目。导入后会替换当前内容并清空批注，可以用撤销一起恢复原内容和批注。`,
            `Found ${result.resume.basics.name || "an unnamed resume"} with ${result.resume.sections.length} section(s) and ${count} item(s). Importing replaces the current resume and clears its comments. Use Undo to restore both.`,
          )}
        </p>
        <div className="import-review">
          <label className="field"><span>{t("原文（只读）", "Source text (read-only)")}</span><Textarea aria-label={t("导入原文", "Imported source text")} readOnly value={result.source} /></label>
          <div><h3>{t("整理结果（可编辑）", "Structured result (editable)")}</h3><ContentForm resume={result.resume} selectedId={null} onChange={(resume) => setPhase(review(resume, result.source))} /></div>
        </div>
        {result.extra.length > 0 && (
          <EvidenceWarning title={t("原文里没有这些内容，请核对", "Check these details. They do not appear in the source text.")} details={result.extra} />
        )}
        <div className="dialog-foot">
          <span />
          <Button variant="outline" onClick={() => setPhase({ at: "edit", error: "" })}>{t("返回", "Back")}</Button>
          <Button onClick={() => onImport(result.resume)}>{t("替换当前简历", "Replace current resume")}</Button>
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog title={t("导入旧简历", "Import an existing resume")} onClose={close} guarded={phase.at !== "edit"}>
      <div className="dialog-note" id={`${textId}-help`}>
        <p>{t("上传 PDF 或 Word，或者粘贴全文。", "Choose a PDF or Word file, or paste the full text.")}</p>
        <DataScope to={settings}
          sends={t("点击“开始整理”后发送全文，包括其中的联系方式和其他个人信息。", "The full text, including contact and other personal details, when you select “Structure resume.”")}
          omits={t("原文件。它只在浏览器里读取。", "The original file. Redline reads it in your browser.")} />
        <p>{t("文件最多 10 MB，PDF 最多 20 页，文字最多 50000 字。", "Limits: 10 MB per file, 20 PDF pages, and 50,000 characters.")}</p>
        <p>{t("扫描版请先转为可复制文字。", "Run text recognition on scans first.")}</p>
      </div>
      <div className="file-pick">
        <Button variant="outline" className="h-auto w-full whitespace-normal border-dashed py-3 sm:h-auto" disabled={phase.at !== "edit"} onClick={() => fileInput.current?.click()}>
          <FileUp size={15} />{phase.at === "reading" ? t("正在读取", "Reading file…") : fileName || t("选择文件（.pdf、.docx、.txt、.md）", "Choose a file (.pdf, .docx, .txt, .md)")}
        </Button>
        <input ref={fileInput} type="file" hidden accept=".pdf,.docx,.txt,.md" disabled={phase.at !== "edit"} onChange={(e) => void pickFile(e)} />
      </div>
      <label htmlFor={textId}>{t("简历原文", "Resume source text")}</label>
      <Textarea id={textId} className="import-text" rows={10} autoFocus value={text} maxLength={MAX_INPUT_CHARS} aria-describedby={`${textId}-help`} placeholder={t("或在这里粘贴简历全文", "Or paste your full resume here")}
        onChange={(e) => editDraft(e.target.value)} />
      {phase.at === "edit" && phase.error && <Alert variant="error" className="my-2"><AlertDescription>{localizeError(phase.error, english)}</AlertDescription></Alert>}
      {phase.at === "structuring" && <ProgressNote chars={chars} />}
      <div className="dialog-foot">
        <span />
        {phase.at === "structuring" && <Button variant="outline" onClick={() => { cancel(); setPhase({ at: "edit", error: "已取消，未应用未完成结果。" }); }}>{t("取消本次请求", "Cancel request")}</Button>}
        <Button loading={phase.at === "structuring"} disabled={!text.trim() || phase.at !== "edit"} onClick={() => void run()}>
          {phase.at === "structuring" ? t("正在整理", "Structuring resume…") : t("开始整理", "Structure resume")}
        </Button>
      </div>
    </Dialog>
  );
}

type ReviewProps = {
  apiKey: string; settings?: AiSettings; resume: Resume; onNeedKey: () => void;
  onDone: (result: TailorResult) => void; onClose: () => void;
  resumeRun: boolean; onResumed: () => void;
};
type ReviewDraft = { draft: string; onDraft: (text: string) => void };

export function TailorDialog(props: ReviewProps & ReviewDraft) { return <ReviewDialog {...props} mode="tailor" />; }
export function AuditDialog(props: ReviewProps) { return <ReviewDialog {...props} mode="audit" draft="" onDraft={() => {}} />; }

function ReviewDialog({ apiKey, settings = AI_DEFAULTS, resume, onNeedKey, onDone, onClose, draft, onDraft, resumeRun, onResumed, mode }: ReviewProps & ReviewDraft & { mode: "tailor" | "audit" }) {
  const { english, t } = useLanguage();
  const audit = mode === "audit";
  const [jd, setJdState] = useState(draft);
  const setJd = (t: string) => { setJdState(t); onDraft(t); };
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [chars, setChars] = useState(0);
  const textId = useId();
  const open = useContext(DialogOpen);
  const isOpen = useRef(open);
  isOpen.current = open;
  const abort = useRef<AbortController | null>(null);
  const cancel = () => { abort.current?.abort(); abort.current = null; setBusy(false); };
  useEffect(() => {
    if (!open) cancel();
    return () => abort.current?.abort();
  }, [open]);

  const run = async () => {
    if (!isOpen.current || abort.current || !audit && !jd.trim()) return;
    try { checkInputText(jd); } catch (e) { setError(message(e)); return; }
    if (!apiKey) return onNeedKey();
    setBusy(true);
    setChars(0);
    setError("");
    const controller = new AbortController();
    abort.current = controller;
    try {
      const progress = (value: number) => { if (isOpen.current && abort.current === controller && !controller.signal.aborted) setChars(value); };
      const result = audit
        ? await auditResume(apiKey, resume, controller.signal, settings, progress)
        : await tailorResume(apiKey, resume, jd, controller.signal, settings, progress);
      if (isOpen.current && abort.current === controller && !controller.signal.aborted) onDone(result);
    } catch (e) {
      if (isOpen.current && abort.current === controller && !controller.signal.aborted) setError(message(e));
    } finally {
      if (abort.current === controller) { abort.current = null; setBusy(false); }
    }
  };
  useEffect(() => {
    if (!resumeRun) return;
    onResumed();
    if (audit || jd.trim()) void run();
  }, []);

  return (
    <Dialog title={audit ? t("简历体检", "Resume check") : t("按岗位定制", "Tailor to a job")} guarded={busy} onClose={() => { isOpen.current = false; cancel(); onClose(); }}>
      <div className="dialog-note" id={`${textId}-help`}>
        {audit && <>
          <p>{t("无需岗位描述，检查表达和待补充信息。", "No job description needed. This check reviews wording and details to add.")}</p>
          <p>{t("不检查日期和工作空档。", "This check doesn’t review dates or employment gaps.")}</p>
        </>}
        <DataScope to={settings}
          sends={audit
            ? t("简历正文及其标题。正文中自行写入的个人信息仍会发送。", "Resume body text and its headings, including any personal details you wrote there.")
            : t("岗位描述、简历正文及其标题。正文中自行写入的个人信息仍会发送。", "The job description, resume body text, and its headings, including any personal details you wrote there.")}
          omits={t("照片、基本信息与联系方式字段、历史批注。", "Photos, profile and contact fields, and previous comments.")} />
        <p>{t("建议会批注在相关段落上，由你逐条决定。", "Suggestions appear as comments for you to review one by one.")}</p>
        <p>{audit
          ? t("接受前正文不变。", "The resume changes only when you accept a suggestion.")
          : t("生成建议后会保留修改前版本。岗位描述最多 50000 字。", "Redline keeps a copy of the resume before changes. The job description can contain up to 50,000 characters.")}</p>
      </div>
      {!audit && <><label htmlFor={textId}>{t("岗位描述", "Job description")}</label>
      <Textarea id={textId} className="import-text" rows={12} autoFocus value={jd} maxLength={MAX_INPUT_CHARS} aria-describedby={`${textId}-help`} placeholder={t("粘贴岗位描述", "Paste the job description")}
        onChange={(e) => { setJd(e.target.value); setError(""); }} /></>}
      {error && <Alert variant="error" className="my-2"><AlertDescription>{localizeError(error, english)}</AlertDescription></Alert>}
      {busy && <ProgressNote chars={chars} />}
      <div className="dialog-foot">
        <span />
        {busy && <Button variant="outline" onClick={() => { cancel(); setError("已取消，未应用未完成结果。"); }}>{t("取消本次请求", "Cancel request")}</Button>}
        <Button loading={busy} disabled={!audit && !jd.trim()} onClick={() => void run()}>
          {busy ? t("正在审阅", "Reviewing…") : audit ? t("开始体检", "Check resume") : t("开始审阅", "Review resume")}
        </Button>
      </div>
    </Dialog>
  );
}

export function ExportBlockDialog({ items, onClose, onLocate }: { items: ExportIssue[]; onClose: () => void; onLocate: (id: string) => void }) {
  const { t } = useLanguage();
  return (
    <Dialog title={t("还有内容没填", "Fix issues before export")} onClose={onClose} keepFocus>
      <p className="dialog-note">{t("请先处理以下问题，再导出。点击问题可定位到对应内容；内容过长时，也可以使用顶部的“压缩到一页”。", "Fix these issues before exporting. Select an issue to find it in the resume. If the content is too long, you can also use “Fit to one page.”")}</p>
      <ul className="block-list">{items.map((item, i) => <li key={i}><Button variant="outline" className="h-auto min-h-8 whitespace-normal py-1 text-left" onClick={() => onLocate(item.targetId)}>{item.text}</Button></li>)}</ul>
      <div className="dialog-foot"><span /><Button onClick={onClose}>{t("知道了", "Got it")}</Button></div>
    </Dialog>
  );
}
