// @ts-check
import { LoaderCircle } from "lucide-react";
import StatusLayout from "@/layouts/StatusLayout";

export default function LoadingPage() {
  return (
    <StatusLayout
      actionLabel={null}
      code={null}
      description="Mohon tunggu sebentar. Kami sedang menyiapkan data dan merapikan tampilan untuk Anda."
      icon={LoaderCircle}
      isLoading={true}
      onAction={null}
      showBackAction={false}
      title="Sedang menyiapkan..."
      tone="blue"
    />
  );
}