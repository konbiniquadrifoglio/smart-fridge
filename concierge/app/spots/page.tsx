"use client";
import { Header } from "@/components/Header";
import { SpotsCard } from "@/components/HomeParts";

export default function Spots() {
  return (
    <>
      <Header />
      <main className="px-4 py-4">
        <SpotsCard />
      </main>
    </>
  );
}
