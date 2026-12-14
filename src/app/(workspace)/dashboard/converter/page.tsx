import { PageHeading } from "@/components/page-heading";
import { ConverterWorkspace } from "@/components/converter/workspace";
export const metadata = { title: "Data converter" };
export default function Converter() {
  return (
    <>
      <PageHeading
        chapters={[
          {
            label: "Convert",
            detail: "Prepare your data for import",
            action: "Open converter",
            href: "#page-tools",
          },
          {
            label: "Imports",
            detail: "Review a prepared file",
            action: "Open Imports",
            href: "/dashboard/imports",
          },
        ]}
        eyebrow="Migration / Review before transfer"
        title="Bring your information forward."
        description="Convert XLSX and CSV exports into reviewed, consistent records. Choose the template that fits the information; original files stay unchanged."
      />
      <ConverterWorkspace />
    </>
  );
}
