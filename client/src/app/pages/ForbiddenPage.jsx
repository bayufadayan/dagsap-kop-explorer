import { ShieldX } from "lucide-react";

import StatusPage from "../../layouts/StatusLayout";

function ForbiddenPage() {
  return (
    <StatusPage
      actionLabel="Ke beranda"
      code="403"
      description="Akun Anda tidak memiliki izin untuk membuka halaman ini. Hubungi administrator jika Anda merasa seharusnya memiliki akses."
      eyebrow="Akses ditolak"
      icon={ShieldX}
      showBackAction
      title="Area ini terbatas"
      tone="red"
    />
  );
}

export default ForbiddenPage;
