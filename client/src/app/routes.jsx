import { Route, Routes } from "react-router-dom";

import ComingSoonPage from "@/app/pages/ComingSoonPage";
import ForbiddenPage from "@/app/pages/ForbiddenPage";
import LoadingPage from "@/app/pages/LoadingPage";
import MaintenancePage from "@/app/pages/MaintenancePage";
import NotFoundPage from "@/app/pages/NotFoundPage";
import PlaceHolderPage from "@/app/pages/PlaceHolderPage";
import ServerErrorPage from "@/app/pages/ServerErrorPage";

import KopExplorerPage from "@/features/kop/pages/KopExplorerPage";

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<KopExplorerPage />} />

      <Route path="/coming-soon" element={<ComingSoonPage />} />
      <Route path="/forbidden" element={<ForbiddenPage />} />
      <Route path="/loading" element={<LoadingPage />} />
      <Route path="/maintenance" element={<MaintenancePage />} />
      <Route path="/not-found" element={<NotFoundPage />} />
      <Route path="/placeholder" element={<PlaceHolderPage />} />
      <Route path="/server-error" element={<ServerErrorPage />} />
      
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
