import { PanelsTopLeft } from "lucide-react";

import StatusPage from "../../layouts/StatusLayout";

function PlaceHolderPage() {
  return (
    <StatusPage
      actionLabel="Kembali ke beranda"
      description="Halaman ini sudah mendapat tempatnya, tetapi kontennya masih dalam proses penyusunan."
      eyebrow="Ruang baru"
      icon={PanelsTopLeft}
      title="Konten akan hadir di sini"
      tone="blue"
    />
  );
}

export default PlaceHolderPage;
