import { Wrench } from "lucide-react";

import StatusPage from "../../layouts/StatusLayout";

function MaintenancePage() {
  return (
    <StatusPage
      actionLabel="Coba lagi"
      description="KOP Explorer sedang menjalani pemeliharaan singkat agar layanan tetap cepat dan andal. Silakan kembali beberapa saat lagi."
      eyebrow="Pemeliharaan sistem"
      icon={Wrench}
      onAction={() => window.location.reload()}
      title="Kami segera kembali"
      tone="amber"
    />
  );
}

export default MaintenancePage;
