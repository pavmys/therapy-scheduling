import { Lock } from "lucide-react";
import { StaffNav } from "@/app/staff-nav";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { STAFF_ONLY_PAGE_MESSAGE } from "@/lib/access";

// Сторінка планувальника, яку терапевт відкрив за прямим посиланням (AC-HOLD-44, AC-CARD-06): лише відмова PM і його
// навігація — без запитів до бази, тож жодних утримань, імен чи email клієнтів. Відмова — `Alert` з `Lock`, не червона
// помилка (DESIGN.md, розділ 6). Звичайна функція, а не компонент, щоб сторінка повертала готове дерево (тести читають
// його без рендера).
export function staffOnlyPage(email: string | null, title: string, message: string = STAFF_ONLY_PAGE_MESSAGE) {
  return (
    <StaffNav email={email} title={title} role="therapist">
      <Alert data-testid="staff-only">
        <Lock aria-hidden="true" />
        <AlertDescription className="text-foreground">{message}</AlertDescription>
      </Alert>
    </StaffNav>
  );
}
