export interface Cie10Entry {
  code: string;
  desc: string;
}

export interface Cie10CatalogFile {
  v: number;
  generatedAt: string;
  count: number;
  entries: [string, string][];
}