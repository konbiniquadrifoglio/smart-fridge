"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { DispatchForm } from "@/components/dispatch-form";
import { getDispatch } from "@/lib/db";
import { useWorkers } from "@/lib/use-data";
import type { DispatchInput } from "@/lib/types";

export default function EditDispatchPage() {
  const { id } = useParams<{ id: string }>();
  const { data: workers } = useWorkers();
  const [init, setInit] = useState<DispatchInput | null | undefined>(undefined);

  useEffect(() => {
    getDispatch(id).then((d) => {
      if (!d) return setInit(null);
      const { id: _i, created_at: _c, updated_at: _u, ...rest } = d;
      setInit(rest);
    });
  }, [id]);

  return (
    <>
      <PageHeader title="手配の詳細" back="/" />
      {init === undefined ? (
        <p className="py-10 text-center text-sm text-slate-400">読み込み中…</p>
      ) : init === null ? (
        <p className="py-10 text-center text-sm text-slate-500">案件が見つかりません</p>
      ) : (
        <DispatchForm id={id} initial={init} workers={workers} />
      )}
    </>
  );
}
