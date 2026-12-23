/// <reference types="vite/client" />

interface RuntimeConfig {
  apiBaseUrl?: string;
}

interface Window {
  __TLMC_CONFIG__?: RuntimeConfig;
}
