"use client";
import { Header } from "@/components/Header";
import { ShoppingCard } from "@/components/HomeParts";
import { SpotsCard } from "@/components/HomeParts";

export default function Shopping() {
  return (
    <>
      <Header />
      <main className="space-y-4 px-4 py-4">
        <ShoppingCard />
        <SpotsCard />
      </main>
    </>
  );
}
