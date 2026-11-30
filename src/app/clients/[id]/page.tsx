import { CircleCheck, CircleDashed, Lock } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { StaffNav } from "@/app/staff-nav";
import { LinkPending } from "@/components/ui/link-pending";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { accessFor } from "@/lib/access";
import { getCurrentUser } from "@/lib/auth";
import { insuranceLine } from "@/lib/clients/insurance";
import { ActionMessage } from "@/components/ui/action-message";
import {
  CONSENT_LOAD_ERROR_MESSAGE,
  consentDocumentPath,
  consentStateLabel,
  consentSummary,
  consentTitle,
  sortConsentDocuments,
} from "@/lib/consent/documents";
import { clientTypeLabel, missingClientMessage, orNotProvided } from "@/lib/clients/view";
import { isUuid } from "@/lib/form";
import { PrepareConsentForm, SignConsentForm } from "./consent-forms";
import { InsuranceForm } from "./insurance-form";

type ConsentRow = { id: string; kind: string; signed_at: string | null };

// Документи згоди в картці (AC-DOC-01…03, -05, -06; design.md impl-consent-documents, «UI»). Що повернула база під RLS
// (consent_documents_select: staff — усі, терапевт — свої клієнти) — те й показуємо; кнопки — лише staff.
// Назва документа — посилання на його сторінку (/clients/[id]/consent/[kind]).
function ConsentDocuments({ clientId, docs, staff }: { clientId: string; docs: ConsentRow[] | null; staff: boolean }) {
  return (
    <Card data-testid="consent-documents">
      <CardHeader>
        <h2 className="font-heading text-lg font-semibold">Consent documents</h2>
      </CardHeader>
      {/* docs === null — збій читання: не показуємо «No consent documents yet.» і кнопку формування. */}
      {docs === null ? (
        <CardContent>
          <ActionMessage ok={false} message={CONSENT_LOAD_ERROR_MESSAGE} />
        </CardContent>
      ) : (
        <ConsentDocumentList clientId={clientId} docs={docs} staff={staff} />
      )}
    </Card>
  );
}

function ConsentDocumentList({ clientId, docs, staff }: { clientId: string; docs: ConsentRow[]; staff: boolean }) {
  const sorted = sortConsentDocuments(docs);
  return (
    <CardContent className="flex flex-col gap-4">
      {/* «No consent documents yet.» / «Missing signatures: …» / «All consent documents signed.» — дослівно з AC;
          підсумок — над таблицею (план UI, 4.4). */}
      <p
        className={sorted.length > 0 ? "text-sm font-medium" : "text-sm text-muted-foreground"}
        data-testid="consent-summary"
      >
        {consentSummary(sorted)}
      </p>
      {sorted.length > 0 ? (
        <Table data-testid="consent-list">
          <TableHeader>
            <TableRow>
              <TableHead>Document</TableHead>
              <TableHead>State</TableHead>
              {staff ? <TableHead className="sr-only">Actions</TableHead> : null}
            </TableRow>
          </TableHeader>
          <TableBody>
            {sorted.map((doc) => (
              <TableRow key={doc.id}>
                <TableCell className="font-medium">
                  <Link
                    href={consentDocumentPath(clientId, doc.kind)}
                    className="relative text-primary underline-offset-4 hover:underline"
                  >
                    {consentTitle(doc.kind)}
                    <LinkPending className="inset-x-0" />
                  </Link>
                </TableCell>
                <TableCell>
                  <ConsentState signedAt={doc.signed_at} />
                </TableCell>
                {staff ? (
                  <TableCell className="text-right">
                    {doc.signed_at ? null : <SignConsentForm documentId={doc.id} title={consentTitle(doc.kind)} />}
                  </TableCell>
                ) : null}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : null}
      {/* Сформувати знову не запропоновано («Припущення» PM): кнопка — лише поки документів немає. */}
      {staff && sorted.length === 0 ? <PrepareConsentForm clientId={clientId} /> : null}
    </CardContent>
  );
}

// Стан документа — іконка + підпис дослівно (AC-DOC-03, -05); нейтральний бейдж, без нового кольору (план UI, 4.4).
function ConsentState({ signedAt }: { signedAt: string | null }) {
  return (
    <Badge variant={signedAt ? "secondary" : "outline"} className="tabular-nums">
      {signedAt ? <CircleCheck aria-hidden="true" /> : <CircleDashed aria-hidden="true" />}
      {consentStateLabel(signedAt)}
    </Badge>
  );
}

// Картка клієнта за прямим посиланням. Що повернула база під RLS — те й показуємо: чужа картка, картка клієнта з
// простроченим утриманням чи неіснуюча — 0 рядків, і роль бачить лише повідомлення без імен і назв полів
// (AC-CARD-05, AC-CARD-08, AC-CARD-16: staff — «картки немає», терапевт — відмова).
function backToClients(role: "staff" | "therapist") {
  return { href: "/clients", label: role === "therapist" ? "Back to my clients" : "Back to clients" };
}

export default async function ClientCardPage({ params }: PageProps<"/clients/[id]">) {
  const user = await getCurrentUser();
  const access = accessFor(user);
  if (access === "login") redirect("/login");
  if (access === "no-role") redirect("/");
  const { supabase, email } = user!;
  const role = access === "therapist" ? "therapist" : "staff";

  const { id } = await params;
  const { data: client } = isUuid(id)
    ? await supabase
        .from("clients")
        .select(
          "full_name, email, client_type, date_of_birth, session_language, guardian_name, guardian_email, insurance_status",
        )
        .eq("id", id)
        .maybeSingle()
    : { data: null };

  if (!client) {
    return (
      <StaffNav email={email} title="Client card" role={role} back={backToClients(role)}>
        <Alert data-testid="client-no-access">
          <Lock aria-hidden="true" />
          <AlertDescription className="text-foreground">{missingClientMessage(role)}</AlertDescription>
        </Alert>
      </StaffNav>
    );
  }

  const { data: consentDocs, error: consentError } = await supabase
    .from("consent_documents")
    .select("id, kind, signed_at")
    .eq("client_id", id);

  const rows: [string, string | null][] = [
    ["Client type", clientTypeLabel(client.client_type)],
    ["Date of birth", client.date_of_birth],
    ["Session language", client.session_language],
    ...(client.client_type === "child"
      ? ([
          ["Guardian's name", client.guardian_name],
          ["Guardian's email", client.guardian_email],
        ] as [string, string | null][])
      : ([["Email", client.email]] as [string, string | null][])),
  ];

  return (
    <StaffNav email={email} title="Client card" role={role} back={backToClients(role)}>
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center gap-2">
          <h2 className="font-heading text-lg font-semibold">{client.full_name}</h2>
          <Badge variant="secondary">{clientTypeLabel(client.client_type)}</Badge>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-[max-content_1fr] gap-x-6 gap-y-3 text-sm" data-testid="client-card">
            {rows.map(([label, value]) => (
              <div key={label} className="contents">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className={value ? "tabular-nums" : "text-muted-foreground"}>{orNotProvided(value)}</dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>
      {/* Окремий блок «Insurance» (план UI, 4.3). Статус — текстом, не кольором (AC-INS-01…04; «Припущення» PM). */}
      <Card data-testid="insurance-block">
        <CardHeader>
          <h2 className="font-heading text-lg font-semibold">Insurance</h2>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <p className="text-sm" data-testid="insurance-status">
            {insuranceLine(client.insurance_status)}
          </p>
          {/* Змінити статус пропонуємо лише staff; терапевту форму не рендеримо взагалі (AC-INS-04). */}
          {role === "staff" ? <InsuranceForm clientId={id} status={client.insurance_status} /> : null}
        </CardContent>
      </Card>
      <ConsentDocuments clientId={id} docs={consentError ? null : (consentDocs ?? [])} staff={role === "staff"} />
    </StaffNav>
  );
}
