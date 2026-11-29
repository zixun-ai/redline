import { AlertTriangle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "./ui/alert";

export function EvidenceWarning({ title, details }: { title: string; details: string[] }) {
  return (
    <Alert variant="warning" className="unsupported my-2" role="note">
      <AlertTriangle aria-hidden="true" />
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription><p>{details.map((detail) => <code key={detail}>{detail}</code>)}</p></AlertDescription>
    </Alert>
  );
}
