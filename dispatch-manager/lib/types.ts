export const STATUSES = ["未手配", "調整中", "手配済"] as const;
export type Status = (typeof STATUSES)[number];

export const SOURCES = ["LINE", "メール", "PDF", "SMS", "手動"] as const;
export type Source = (typeof SOURCES)[number];

export const PARKING = ["あり", "なし", "要確認"] as const;
export type ParkingStatus = (typeof PARKING)[number];

export type Material = { name: string; checked: boolean };

export type Worker = {
  id: string;
  name: string;
  company: string;
  phone: string;
  role: string;
  note: string;
  created_at: string;
};

export type Dispatch = {
  id: string;
  status: Status;
  site_name: string;
  address: string;
  work_date: string | null; // ISO (timestamptz)
  client_name: string;
  source: Source;
  parking_status: ParkingStatus;
  parking_note: string;
  materials: Material[];
  notes: string;
  summary: string;
  assigned_worker_ids: string[];
  created_at: string;
  updated_at: string;
};

export type DispatchInput = Omit<Dispatch, "id" | "created_at" | "updated_at">;
export type WorkerInput = Omit<Worker, "id" | "created_at">;

/** Gemini が返す解析結果（全項目 null 可） */
export type AnalyzeResult = {
  site_name: string | null;
  address: string | null;
  work_date: string | null;
  client_name: string | null;
  source: Source | null;
  parking_status: ParkingStatus | null;
  parking_note: string | null;
  materials: string[];
  notes: string | null;
  summary: string | null;
};
