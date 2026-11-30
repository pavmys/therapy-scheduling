import { Info } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { StaffNav } from "@/app/staff-nav";
import { LinkPending } from "@/components/ui/link-pending";
import { cn } from "cn";
import { staffOnlyPage } from "@/app/staff-only";
import { accessFor } from "@/lib/access";
import { getCurrentUser } from "@/lib/auth";
import { clientSearchFilter } from "@/lib/clients/search";
import { ActionMessage } from "@/components/ui/action-message";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { StatusBadge } from "@/components/ui/status-badge";
import { type DaySlot, daySummary, dayView } from "@/lib/holds/status";
import {
  addDays,
  formatPracticeDateTime,
  formatPracticeTime,
  isPracticeDate,
  practiceDayRange,
  practiceToday,
  weekdayShort,
} from "@/lib/time";
import { SlotsFilters } from "./filters-form";
import { HoldForm } from "./hold-form";

const navLink = cn(buttonVariants({ variant: "ghost", size: "sm" }), "relative");

const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

// Слоти терапевта на день зі статусами й утриманням за клієнтом (планувальник і адміністратор).
// Терапевт за прямим посиланням бачить лише відмову (AC-HOLD-44).
export default async function SlotsPage({ searchParams }: PageProps<"/slots">) {
  const user = await getCurrentUser();
  const access = accessFor(user);
  if (access === "login") redirect("/login");
  if (access === "no-role") redirect("/");
  if (access === "therapist") return staffOnlyPage(user!.email, "Slots");
  const { supabase, email } = user!;

  const params = await searchParams;
  const now = new Date();
  const today = practiceToday(now);
  const date = isPracticeDate(one(params.date)) ? one(params.date) : today;
  const clientQuery = one(params.client_q);

  const { data: therapists } = await supabase
    .from("profiles")
    .select("id, full_name, email")
    .eq("role", "therapist")
    .order("email");
  const therapistId = therapists?.some((t) => t.id === one(params.therapist))
    ? one(params.therapist)
    : (therapists?.[0]?.id ?? "");

  const { start, end } = practiceDayRange(date);
  const { data: slots, error: slotsError } = therapistId
    ? await supabase
        .from("slots")
        .select("id, starts_at, ends_at")
        .eq("therapist_id", therapistId)
        .gte("starts_at", start.toISOString())
        .lt("starts_at", end.toISOString())
        .order("starts_at")
    : { data: [], error: null };

  const slotIds = (slots ?? []).map((s) => s.id);
  const { data: holds, error: holdsError } = slotIds.length
    ? await supabase
        .from("holds")
        .select("id, slot_id, client_id, created_at, expires_at, confirmed_at")
        .in("slot_id", slotIds)
        // Лише сеанси й ще активні утримання: прострочені не впливають на статус і не накопичуються.
        .or(`confirmed_at.not.is.null,expires_at.gt.${now.toISOString()}`)
    : { data: [], error: null };

  const holdClientIds = [...new Set((holds ?? []).map((h) => h.client_id))];
  const { data: holdClients } = holdClientIds.length
    ? await supabase.from("clients").select("id, full_name, email").in("id", holdClientIds)
    : { data: [] };
  const clientName = new Map((holdClients ?? []).map((c) => [c.id, c.full_name]));

  const filter = clientSearchFilter(clientQuery);
  let clientsRequest = supabase
    .from("clients")
    .select("id, full_name, email, guardian_email")
    .order("full_name")
    .limit(50);
  if (filter) clientsRequest = clientsRequest.or(filter);
  const { data: clients } = await clientsRequest;

  const view = dayView(slots ?? [], holds ?? [], now);
  const loadError = slotsError || holdsError;
  const link = (d: string) =>
    `/slots?${new URLSearchParams({ therapist: therapistId, date: d, ...(clientQuery ? { client_q: clientQuery } : {}) })}`;

  return (
    <StaffNav
      email={email}
      title="Slots"
      width="wide"
      description="Pick a therapist and a day, then hold a free slot for a client."
    >

      {/* key: при переході «Previous / Next day» React не скидає defaultValue полів — нова форма на кожен вибір. */}
      <Card>
        <CardContent>
          <SlotsFilters
            key={`${therapistId}|${date}|${clientQuery}`}
            therapists={therapists ?? []}
            therapistId={therapistId}
            date={date}
            clientQuery={clientQuery}
          />
        </CardContent>
      </Card>

      <DayNav date={date} today={today} link={link} />

      {loadError ? (
        <ActionMessage ok={false} message="Could not load slots. Try again." />
      ) : (
        <section className="flex flex-col gap-3">
          {view.message ? <NoFreeSlotsNotice message={view.message} items={view.items} /> : null}
          <ul
            className="divide-y divide-border rounded-lg border bg-card px-4 empty:hidden"
            data-testid="slot-list"
          >
            {view.items.map(({ slot, status, hold }) => (
              <li
                key={slot.id}
                className="flex flex-wrap items-center gap-4 py-2.5 text-sm data-[status=past]:text-muted-foreground"
                data-status={status}
              >
                <span className="w-28 tabular-nums">
                  {formatPracticeTime(new Date(slot.starts_at))}–{formatPracticeTime(new Date(slot.ends_at))}
                </span>
                <span className="w-28">
                  <StatusBadge status={status} />
                </span>
                {hold ? <span className="font-medium">{clientName.get(hold.client_id) ?? "—"}</span> : null}
                {status === "held" && hold ? (
                  <span className="text-muted-foreground tabular-nums">
                    Held until {formatPracticeDateTime(new Date(hold.expires_at))}
                  </span>
                ) : null}
                {status === "free" ? <HoldForm slotId={slot.id} clients={clients ?? []} /> : null}
              </li>
            ))}
          </ul>
        </section>
      )}
    </StaffNav>
  );
}

// «← Previous day · Fri 2026-11-27 · Today · Next day →» (план UI, 3.2).
function DayNav({ date, today, link }: { date: string; today: string; link: (d: string) => string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-y-1 text-sm">
      <Link href={link(addDays(date, -1))} className={navLink}>
        ← Previous day
        <LinkPending />
      </Link>
      <span className="order-first flex w-full items-center justify-center gap-2 sm:order-none sm:w-auto">
        <span className="font-medium whitespace-nowrap tabular-nums">
          {weekdayShort(date)} {date}
        </span>
        {date === today ? null : (
          <Link href={link(today)} className={navLink}>
            Today
            <LinkPending />
          </Link>
        )}
      </span>
      <Link href={link(addDays(date, 1))} className={navLink}>
        Next day →
        <LinkPending />
      </Link>
    </div>
  );
}

// Повідомлення PM дослівно (AC-HOLD-18, -24, -33) як інформаційна плашка з підсумком дня (план UI, 3.4).
function NoFreeSlotsNotice({ message, items }: { message: string; items: DaySlot[] }) {
  return (
    <Alert role="status" data-testid="day-summary">
      <Info aria-hidden="true" />
      <AlertTitle>{message}</AlertTitle>
      {items.length > 0 ? <AlertDescription className="tabular-nums">{daySummary(items)}</AlertDescription> : null}
    </Alert>
  );
}
