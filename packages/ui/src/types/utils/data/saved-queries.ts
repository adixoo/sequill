export interface SavedQuery {
  id: string;
  name: string;
  sql: string;
  /** Epoch ms of the last save; the list is newest first. */
  updatedAt: number;
  /** The folder it is in; missing (or a folder that is gone) means in no folder. */
  folderId?: string | null;
  /** Its place in its folder; missing until someone orders the queries by hand. */
  position?: number | null;
}

/** A folder of saved queries. Folders aren't nested. */
export interface QueryFolder {
  id: string;
  name: string;
  position: number;
}

/** One line of the sidebar's list: a folder, or a query with the folder it is shown in. */
export type QueryRow =
  | { kind: "folder"; folder: QueryFolder; count: number }
  | { kind: "query"; query: SavedQuery; folderId: string | null };
