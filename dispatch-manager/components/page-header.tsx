import Link from "next/link";
import { ChevronLeft } from "lucide-react";

export function PageHeader({ title, back, right }: { title: string; back?: string; right?: React.ReactNode }) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur pt-safe">
      <div className="mx-auto flex h-14 max-w-[480px] items-center gap-1 px-3">
        {back && (
          <Link href={back} className="grid h-11 w-11 place-items-center rounded-full text-slate-600 hover:bg-slate-100" aria-label="戻る">
            <ChevronLeft className="h-6 w-6" />
          </Link>
        )}
        <h1 className="flex-1 truncate px-1 text-lg font-bold text-slate-900">{title}</h1>
        {right}
      </div>
    </header>
  );
}
