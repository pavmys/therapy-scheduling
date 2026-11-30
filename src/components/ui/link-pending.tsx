"use client";

import { useLinkStatus } from "next/link";
import { cn } from "cn";

/**
 * Відгук на клік по посиланню, поки сторінка ще вантажиться (DESIGN.md, розділ 6, «Перехід»). Сторінки динамічні
 * (сесія), а `loading.tsx` прибрав би панель застосунку на час переходу (ADR 0009), тож відгук — на самому посиланні.
 * Ставиться всередину `<Link>`, якому треба `relative`: смужка завжди в DOM (без зсуву розкладки), видно лише
 * під час переходу. Для екранних читачів прихована — фокус і так лишається на посиланні.
 */
function LinkPending({ className }: { className?: string }) {
  const { pending } = useLinkStatus();
  return (
    <span
      aria-hidden="true"
      data-slot="link-pending"
      data-pending={pending ? "" : undefined}
      className={cn(
        "pointer-events-none absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-primary opacity-0 transition-opacity data-pending:animate-pulse data-pending:opacity-100",
        className,
      )}
    />
  );
}

export { LinkPending };
