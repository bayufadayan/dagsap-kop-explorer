import { Sparkles } from "lucide-react";

import StatusPage from "../../layouts/StatusLayout";

function ComingSoonPage() {
  return (
    <StatusPage
      actionLabel="Kembali ke beranda"
      description="Kami sedang menyiapkan sesuatu yang baru untuk membuat pengalaman eksplorasi data Anda menjadi lebih baik."
      eyebrow="Segera hadir"
      icon={Sparkles}
      title="Fitur baru sedang disiapkan"
    />
  );
}

export default ComingSoonPage;
