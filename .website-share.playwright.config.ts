import { defineConfig } from "@playwright/test";
import config from "./playwright.config";

export default defineConfig({
  ...config,
  projects: config.projects?.map((project) => ({
    ...project,
    use: { ...project.use, channel: "chrome" },
  })),
  webServer: config.webServer && !Array.isArray(config.webServer)
    ? { ...config.webServer, command: "npm.cmd run start -- --port 54903",
      url: "http://localhost:54903", reuseExistingServer: false } : config.webServer,
});
