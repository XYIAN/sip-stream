import type { AppData } from './app-data';

/** Where the app keeps its data. A server would be another implementation of this. */
export interface AppStorage {
  /** Null when there is nothing usable saved. */
  load(): Promise<AppData | null>;
  /** Rejects when the data could not be saved. */
  save(data: AppData): Promise<void>;
  /** Calls back when the data changes elsewhere, such as in another tab. Returns a stop function. */
  subscribe(onChange: (data: AppData) => void): () => void;
}
