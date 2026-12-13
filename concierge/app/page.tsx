"use client";
import { AdviceCard, AgendaCard, ShoppingCard, SpotsCard } from "@/components/HomeParts";
import { Header } from "@/components/Header";
import { useConcierge } from "@/components/ConciergeProvider";

export default function Home() {
  const { data, error, loading } = useConcierge();
  return (
    <>
      <Header />
      <main className="space-y-4 px-4 py-4">
        {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-600">{error}</p>}
        {!data && loading && <p className="py-16 text-center text-sm text-slate-400">コンシェルジュが状況を確認中…</p>}
        <AdviceCard />
        <AgendaCard />
        <SpotsCard />
        <ShoppingCard />
      </main>
    </>
  );
}
