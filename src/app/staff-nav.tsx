import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { signOut } from "@/app/login/actions";
import { NavLinks } from "@/app/nav-links";
import { SubmitButton } from "@/components/ui/submit-button";
import { LinkPending } from "@/components/ui/link-pending";
import { cn } from "cn";

const LINKS = {
  staff: [
    { href: "/slots", label: "Slots" },
    { href: "/holds", label: "Holds" },
    { href: "/clients", label: "Clients" },
  ],
  // Терапевт: свій розклад і свої клієнти (AC-HOLD-09, AC-CARD-04).
  therapist: [
    { href: "/schedule", label: "My schedule" },
    { href: "/clients", label: "My clients" },
  ],
} as const;

// Ширина вмісту за типом сторінки (ADR 0009, DESIGN.md розділ 4): вужчий вміст — ліворуч, краї з панеллю збігаються.
const WIDTH = {
  wide: "",
  default: "max-w-3xl",
  narrow: "max-w-xl",
} as const;

/**
 * Сторінка працівника (ADR 0009): панель застосунку (`<header>`) + `<main>` із заголовком і вмістом (`children`).
 * Ім'я `StaffNav` лишилось: тести сторінок шукають цей елемент і його `title` / `role` у дереві без рендера.
 * Лише навігація — права перевіряють сторінки, дії й RLS.
 */
export function StaffNav({
  email,
  title,
  role = "staff",
  width = "default",
  description,
  actions,
  back,
  children,
}: {
  email: string | null;
  title: string;
  role?: "staff" | "therapist";
  width?: keyof typeof WIDTH;
  description?: string;
  actions?: ReactNode;
  back?: { href: string; label: string };
  children?: ReactNode;
}) {
  return (
    <>
      <header className="border-b border-border bg-card">
        {/* < 768px: рядок 1 — назва й «Sign out», рядок 2 — пункти меню; ≥ 768px — усе в один рядок. Ті самі
            елементи DOM на всіх ширинах: без прихованих дублікатів посилань і email (UAT шукає їх у header). */}
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center gap-x-6 px-4 sm:px-6">
          <Link
            href="/"
            className="flex h-14 items-center font-heading text-sm font-semibold tracking-tight text-foreground"
          >
            Practice scheduling
          </Link>
          <nav
            aria-label="Main"
            className="order-last -mx-1 w-full overflow-x-auto pb-2 text-sm md:order-none md:mx-0 md:w-auto md:pb-0"
          >
            <NavLinks items={LINKS[role]} />
          </nav>
          <form action={signOut} className="ml-auto flex items-center gap-3 text-sm">
            <span className="hidden text-muted-foreground sm:inline">{email}</span>
            <SubmitButton variant="outline" size="sm">
              Sign out
            </SubmitButton>
          </form>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 py-8 sm:px-6">
        <div className={cn("flex w-full flex-col gap-6", WIDTH[width])}>
          <div className="flex flex-col gap-2">
            {back ? (
              <Link
                href={back.href}
                className="relative inline-flex items-center gap-1 self-start rounded-md text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <ChevronLeft aria-hidden="true" className="size-4" />
                {back.label}
                <LinkPending className="inset-x-0" />
              </Link>
            ) : null}
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="flex flex-col gap-1">
                <h1 className="font-heading text-2xl font-semibold tracking-tight">{title}</h1>
                {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
              </div>
              {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
            </div>
          </div>
          {children}
        </div>
      </main>
    </>
  );
}
