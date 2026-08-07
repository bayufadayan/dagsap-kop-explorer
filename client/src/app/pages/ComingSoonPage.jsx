// @ts-check
import { Sparkles } from "lucide-react";
import StatusLayout from "@/layouts/StatusLayout";

function ComingSoonPage() {
  return (
    <StatusLayout
      actionLabel="Kembali ke beranda"
      code = {null}
      description="Kami sedang menyiapkan sesuatu yang baru untuk membuat pengalaman eksplorasi data Anda menjadi lebih baik."
      icon={Sparkles}
      isLoading={false}
      onAction={null}
      showBackAction={false}
      title="Fitur baru sedang disiapkan"
      tone="green"
    />
  );
}

export default ComingSoonPage;