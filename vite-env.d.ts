/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly API_KEY: string;
  [key: string]: string | boolean | undefined;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
