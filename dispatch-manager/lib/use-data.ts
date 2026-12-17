"use client";
import { useCallback, useEffect, useState } from "react";
import { listDispatches, listWorkers, onChanged } from "./db";
import type { Dispatch, Worker } from "./types";

function useList<T>(loader: () => Promise<T[]>) {
  const [data, setData] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      setData(await loader());
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "読み込みに失敗しました");
    } finally {
      setLoading(false);
    }
  }, [loader]);

  useEffect(() => {
    reload();
    return onChanged(reload);
  }, [reload]);

  return { data, loading, error, reload };
}

export const useDispatches = () => useList<Dispatch>(listDispatches);
export const useWorkers = () => useList<Worker>(listWorkers);
