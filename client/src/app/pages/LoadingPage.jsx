import { LoaderCircle } from "lucide-react";

import StatusPage from "../../layouts/StatusLayout";

function LoadingPage() {
  return (
    <StatusPage
      description="Mohon tunggu sebentar. Kami sedang menyiapkan data dan merapikan tampilan untuk Anda."
      eyebrow="Memuat data"
      icon={LoaderCircle}
      isLoading
      title="Menyiapkan ruang kerja Anda"
      tone="blue"
    />
  );
}

export default LoadingPage;
