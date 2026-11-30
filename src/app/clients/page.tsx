import { type LucideIcon, SearchX, Users } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { StaffNav } from "@/app/staff-nav";
import { LinkPending } from "@/components/ui/link-pending";
import { cn } from "cn";
import { ActionMessage } from "@/components/ui/action-message";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { accessFor } from "@/lib/access";
import { getCurrentUser } from "@/lib/auth";
import { clientSearchFilter } from "@/lib/clients/search";
import { type ClientView, clientContact, clientsEmptyMessage, clientTypeLabel, orNotProvided } from "@/lib/clients/view";

const COLUMNS = "id, full_name, email, client_type, date_of_birth, session_language, guardian_name, guardian_email";

// Картки клієнтів. Планувальник і адміністратор — усі картки й пошук (AC-CARD-10), без карток — підказка й кнопка
// нової картки (AC-CARD-15); терапевт — лише свої клієнти
// з утриманням «Held» чи сеансом «Confirmed» (AC-CARD-04, AC-CARD-08) або порожній стан (AC-CARD-09).
// Хто що бачить, вирішує RLS (clients_select_staff, clients_select_own_therapist) — сторінка лише показує.
export default async function ClientsPage({ searchParams }: PageProps<"/clients">) {
  const user = await getCurrentUser();
  const access = accessFor(user);
  if (access === "login") redirect("/login");
  if (access === "no-role") redirect("/");
  const { supabase, email } = user!;

  if (access === "therapist") {
    const { data: clients, error } = await supabase.from("clients").select(COLUMNS).order("full_name");
    return (
      <StaffNav
        email={email}
        title="My clients"
        role="therapist"
        width="wide"
        description="Clients with a hold or a session with you."
      >
        <Card>
          <CardContent className="flex flex-col gap-4">
            <ClientsResult failed={Boolean(error)} clients={clients} emptyIcon={Users}>
              {clientsEmptyMessage("therapist")}
            </ClientsResult>
          </CardContent>
        </Card>
      </StaffNav>
    );
  }

  const { q } = await searchParams;
  const query = typeof q === "string" ? q : "";
  const filter = clientSearchFilter(query);

  let request = supabase.from("clients").select(COLUMNS).order("full_name").limit(50);
  if (filter) request = request.or(filter);
  const { data: clients, error } = await request;

  return (
    <StaffNav
      email={email}
      title="Clients"
      width="wide"
      description="Find a client card or create one from an intake form."
      actions={
        <Link href="/clients/new" className={cn(buttonVariants(), "relative")}>
          New client card
          <LinkPending />
        </Link>
      }
    >
      <Card>
        <CardContent className="flex flex-col gap-4">
          <form className="flex items-end gap-2">
            <div className="flex flex-1 flex-col gap-2">
              <Label htmlFor="client-q">Find a client</Label>
              <Input
                id="client-q"
                name="q"
                type="search"
                defaultValue={query}
                placeholder="Name or email"
              />
            </div>
            <Button type="submit" variant="outline">
              Search
            </Button>
          </form>
          <ClientsResult failed={Boolean(error)} clients={clients} emptyIcon={query ? SearchX : Users}>
            {clientsEmptyMessage("staff", query)}
          </ClientsResult>
        </CardContent>
      </Card>
    </StaffNav>
  );
}

// Результат завантаження списку: помилка, таблиця або порожній стан (текст — дослівно з AC, у children).
function ClientsResult({
  failed,
  clients,
  emptyIcon,
  children,
}: {
  failed: boolean;
  clients: (ClientView & { id: string })[] | null;
  emptyIcon: LucideIcon;
  children: ReactNode;
}) {
  if (failed) return <ActionMessage ok={false} message="Could not load clients. Try again." />;
  if (clients && clients.length > 0) return <ClientsTable clients={clients} />;
  return (
    <EmptyState icon={emptyIcon} data-testid="clients-empty">
      {children}
    </EmptyState>
  );
}

// < 768px рядки таблиці показуються картками (план UI, 4.1): той самий DOM (tbody tr), без дубліката списку.
const mobileLabel = "text-muted-foreground md:hidden";

function ClientsTable({ clients }: { clients: (ClientView & { id: string })[] }) {
  return (
    <Table data-testid="client-list">
      <TableHeader className="max-md:hidden">
        <TableRow>
          <TableHead>Name</TableHead>
          <TableHead>Type</TableHead>
          <TableHead>Date of birth</TableHead>
          <TableHead>Language</TableHead>
          <TableHead>Contact</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {clients.map((c) => (
          <TableRow key={c.id} className="max-md:flex max-md:flex-col max-md:gap-1 max-md:py-3 max-md:[&>td]:p-0">
            <TableCell className="font-medium">
              <Link href={`/clients/${c.id}`} className="relative text-primary underline-offset-4 hover:underline">
                {c.full_name}
                <LinkPending className="inset-x-0" />
              </Link>
            </TableCell>
            <TableCell>{clientTypeLabel(c.client_type)}</TableCell>
            <TableCell className={c.date_of_birth ? "tabular-nums" : "text-muted-foreground"}>
              <span className={mobileLabel}>Date of birth: </span>
              {orNotProvided(c.date_of_birth)}
            </TableCell>
            <TableCell className={c.session_language ? undefined : "text-muted-foreground"}>
              <span className={mobileLabel}>Language: </span>
              {orNotProvided(c.session_language)}
            </TableCell>
            <TableCell className="whitespace-normal text-muted-foreground">{clientContact(c)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
