// @ts-check
import { FileQuestion } from "lucide-react";
import StatusLayout from "@/layouts/StatusLayout";

export default function NotFoundPage() {
  return (
    <StatusLayout
      actionLabel="Ke beranda"
      code="404"
      description="Alamat yang Anda tuju mungkin sudah dipindahkan, dihapus, atau tidak pernah tersedia."
      icon={FileQuestion}
      isLoading={false}
      onAction={null}
      showBackAction={true}
      title="Halaman tidak ditemukan"
      tone="green"
    />
  );
}
