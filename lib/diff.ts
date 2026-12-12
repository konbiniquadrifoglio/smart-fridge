export type Row = { id: string };

/** 前後の配列を比べて、追加・変更(upserts)と削除(deletes)を返す */
export function diff<T extends Row>(prev: T[], next: T[]) {
  const before = new Map(prev.map((x) => [x.id, JSON.stringify(x)]));
  const upserts = next.filter((x) => before.get(x.id) !== JSON.stringify(x));
  const nextIds = new Set(next.map((x) => x.id));
  const deletes = prev.filter((x) => !nextIds.has(x.id)).map((x) => x.id);
  return { upserts, deletes };
}
