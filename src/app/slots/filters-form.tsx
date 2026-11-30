"use client";

import type { ChangeEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";

type Therapist = { id: string; full_name: string | null; email: string | null };

// Зміна терапевта чи дня одразу оновлює список; «Show» — для пошуку клієнта і без JS (план UI, 3.1).
const submitOnChange = (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
  if (e.currentTarget.value) e.currentTarget.form?.requestSubmit();
};

export function SlotsFilters({
  therapists,
  therapistId,
  date,
  clientQuery,
}: {
  therapists: Therapist[];
  therapistId: string;
  date: string;
  clientQuery: string;
}) {
  return (
    <form className="flex flex-wrap items-end gap-3">
      <div className="flex flex-col gap-2">
        <Label htmlFor="slots-therapist">Therapist</Label>
        <NativeSelect id="slots-therapist" name="therapist" defaultValue={therapistId} onChange={submitOnChange}>
          {therapists.map((t) => (
            <NativeSelectOption key={t.id} value={t.id}>
              {t.full_name ?? t.email}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="slots-date">Day</Label>
        <Input
          id="slots-date"
          name="date"
          type="date"
          defaultValue={date}
          onChange={submitOnChange}
          className="w-auto tabular-nums"
        />
      </div>
      <div className="flex min-w-56 flex-1 flex-col gap-2">
        <Label htmlFor="slots-client-q">Find a client</Label>
        <Input id="slots-client-q" name="client_q" type="search" defaultValue={clientQuery} placeholder="Name or email" />
      </div>
      <Button type="submit" variant="outline">
        Show
      </Button>
    </form>
  );
}
