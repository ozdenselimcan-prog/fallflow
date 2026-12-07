"use client";

import { CalendarPlus, Mail, Trash2, UserCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, buttonStyles } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Textarea } from "@/components/ui/form";
import { Notice } from "@/components/ui/states";
import type { CaseStatus } from "@/lib/data/types";
import { apiFetch, useMutation } from "@/lib/use-api";

interface Props {
  caseId: string;
  customerName: string;
  email: string;
  status: CaseStatus;
  canWrite: boolean;
}

const defaultStart = () => {
  const d = new Date();
  d.setDate(d.getDate() + 2);
  d.setHours(10, 0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export function CaseActions({ caseId, customerName, email, status, canWrite, onlyDelete = false }: Props & { onlyDelete?: boolean }) {
  const { pending, error, run } = useMutation();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [title, setTitle] = useState(`Erstgespräch ${customerName}`);
  const [startsAt, setStartsAt] = useState(defaultStart);
  const [notes, setNotes] = useState("");

  const patch = (body: object) => run(() => apiFetch("PATCH", `/api/cases/${caseId}`, body));
  const mailto = email ? `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent("Ihre Anfrage")}` : undefined;
  const ready = status === "READY_FOR_REVIEW" || status === "COMPLETE";

  const deleteDialog = (
      <Dialog open={confirmDelete} onClose={() => setConfirmDelete(false)} title="Anfrage löschen?">
        <p className="text-sm text-muted-foreground">
          Die Anfrage wird mit allen Nachrichten, Unterlagen und Terminen endgültig gelöscht. Schreibt der Kunde danach wieder, beginnt eine neue Anfrage.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setConfirmDelete(false)}>
            Abbrechen
          </Button>
          <Button
            loading={pending}
            className="bg-danger text-white hover:bg-danger/90"
            onClick={async () => {
              const ok = await run(() => apiFetch("DELETE", `/api/cases/${caseId}`), { refresh: false });
              if (ok) router.push("/dashboard/cases");
            }}
          >
            Endgültig löschen
          </Button>
        </div>
      </Dialog>
  );

  // Ganz unten auf der Seite, klein und abgesetzt – am Handy sonst schnell aus Versehen getippt.
  if (onlyDelete)
    return canWrite ? (
      <div className="border-t border-border pt-4">
        <button type="button" onClick={() => setConfirmDelete(true)} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-danger">
          <Trash2 className="size-4" /> Anfrage löschen
        </button>
        {deleteDialog}
        {error && <Notice tone="error">{error}</Notice>}
      </div>
    ) : null;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => patch({ assign: true })} loading={pending} disabled={!canWrite || status === "CONVERTED"} variant={ready ? "primary" : "ghost"} className={ready ? undefined : "border border-border bg-card"}>
          <UserCheck className="size-4" /> {status === "CONVERTED" ? "Auftrag übernommen" : "Auftrag übernehmen"}
        </Button>
        <Button variant="ghost" className="border border-border bg-card" onClick={() => setOpen(true)} disabled={!canWrite}>
          <CalendarPlus className="size-4" /> Termin vorschlagen
        </Button>
        {mailto && (
          <a href={mailto} className={buttonStyles({ variant: "ghost", className: "border border-border bg-card" })} title="Öffnet eine neue E-Mail in Ihrem eigenen Mailprogramm">
            <Mail className="size-4" /> Im Mailprogramm schreiben
          </a>
        )}
      </div>
      {error && <Notice tone="error">{error}</Notice>}

      <Dialog open={open} onClose={() => setOpen(false)} title="Termin vorschlagen">
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const ok = await run(() => apiFetch("POST", "/api/appointments", { caseId, title, startsAt: new Date(startsAt).toISOString(), durationMin: 60, notes }));
            if (ok) setOpen(false);
          }}
        >
          <Field label="Titel">
            <Input value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={160} />
          </Field>
          <Field label="Beginn">
            <Input type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} required />
          </Field>
          <Field label="Notiz (optional)">
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={1000} />
          </Field>
          <p className="text-xs text-muted-foreground">Der Termin wird als „vorgeschlagen“ angelegt, bis der Kunde bestätigt hat. Die Terminübermittlung an den Kunden erfolgt über Ihren gewohnten Weg.</p>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Abbrechen
            </Button>
            <Button type="submit" loading={pending}>
              Termin anlegen
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
