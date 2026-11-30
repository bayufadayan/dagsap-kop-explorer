import react from "@vitejs/plugin-react";
import { createServer } from "vite";

const server = await createServer({
  configFile: false,
  plugins: [react()],
  server: { host: "127.0.0.1", port: 5174, strictPort: true },
});
await server.listen();
console.log("Import UI regression: http://127.0.0.1:5174/tests/importReview.browser.html");
