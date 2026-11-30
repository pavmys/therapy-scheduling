"use client";

import type { ComponentProps } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";

/**
 * Кнопка відправлення форми з дією сервера без useActionState (вхід, вихід): стан `pending` бере з useFormStatus
 * найближчої `<form>`. Форми з useActionState передають `pending` у `Button` самі.
 */
function SubmitButton(props: Omit<ComponentProps<typeof Button>, "type" | "pending">) {
  const { pending } = useFormStatus();
  return <Button type="submit" pending={pending} {...props} />;
}

export { SubmitButton };
