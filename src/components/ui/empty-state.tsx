import type { LucideIcon } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia } from "@/components/ui/empty";

/**
 * Порожній стан (DESIGN.md, розділ 6): іконка в приглушеному колі, текст — дослівно з AC (як `children`, щоб тести
 * сторінок без рендера бачили його в дереві), необов'язкова дія (`secondary` `sm` — основна дія сторінки
 * лишається в заголовку).
 */
function EmptyState({
  icon: Icon,
  action,
  children,
  ...props
}: Omit<ComponentProps<"div">, "children"> & { icon: LucideIcon; action?: ReactNode; children: ReactNode }) {
  return (
    <Empty {...props}>
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Icon aria-hidden="true" />
        </EmptyMedia>
        <EmptyDescription>{children}</EmptyDescription>
      </EmptyHeader>
      {action ? <EmptyContent>{action}</EmptyContent> : null}
    </Empty>
  );
}

export { EmptyState };
