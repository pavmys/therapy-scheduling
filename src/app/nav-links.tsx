"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { buttonVariants } from "@/components/ui/button";
import { LinkPending } from "@/components/ui/link-pending";
import { cn } from "cn";

export type NavItem = { href: string; label: string };

/** Активний пункт — і для вкладених шляхів: картка `/clients/…` підсвічує «Clients» (DESIGN.md, розділ 4a). */
export function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

// Пункти меню панелі застосунку. Клієнтський компонент лише заради usePathname — посилання ті самі для всіх ширин.
export function NavLinks({ items }: { items: readonly NavItem[] }) {
  const pathname = usePathname();
  return (
    <ul className="flex items-center gap-1">
      {items.map((item) => {
        const active = isActive(pathname, item.href);
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                buttonVariants({ variant: "ghost", size: "sm" }),
                "relative",
                active ? "bg-accent text-accent-foreground" : "text-muted-foreground",
              )}
            >
              {item.label}
              <LinkPending />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
