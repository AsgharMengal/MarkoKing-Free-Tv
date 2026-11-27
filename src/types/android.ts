export interface AndroidSourceFile {
  path: string;
  category: string;
  language: string;
  size: number;
  content: string;
}

export interface AndroidProjectResponse {
  appName: string;
  packageId: string;
  targetUrl: string;
  compileSdk: number;
  minSdk: number;
  zipDownloadUrl: string;
  zipSizeBytes: number;
  files: AndroidSourceFile[];
}
