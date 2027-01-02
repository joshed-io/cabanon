export type Source = { id: string; imageBlob(path: string): Promise<Blob> };
