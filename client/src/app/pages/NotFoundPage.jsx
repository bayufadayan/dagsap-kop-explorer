import { FileQuestion } from "lucide-react";

import StatusPage from "../../layouts/StatusLayout";

function NotFoundPage() {
  return (
    <StatusPage
      actionLabel="Ke beranda"
      code="404"
      description="Alamat yang Anda tuju mungkin sudah dipindahkan, dihapus, atau tidak pernah tersedia."
      eyebrow="Halaman tidak ditemukan"
      icon={FileQuestion}
      showBackAction
      title="Sepertinya Anda tersesat"
    />
  );
}

export default NotFoundPage;
