"use client";
import { PageHeader } from "@/components/page-header";
import { DispatchForm } from "@/components/dispatch-form";
import { useWorkers } from "@/lib/use-data";

export default function NewDispatchPage() {
  const { data: workers } = useWorkers();
  return (
    <>
      <PageHeader title="手配を登録" back="/" />
      <DispatchForm workers={workers} />
    </>
  );
}
