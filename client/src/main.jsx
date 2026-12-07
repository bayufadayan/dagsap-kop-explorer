import "bootstrap/dist/css/bootstrap.min.css";
import "./styles/global.css";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createRoot } from "react-dom/client";

import App from "./App";
import IdleLock from "./features/auth/IdleLock";

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
});
createRoot(document.getElementById("root")).render(
  <QueryClientProvider client={queryClient}>
    <IdleLock><App /></IdleLock>
  </QueryClientProvider>,
);
