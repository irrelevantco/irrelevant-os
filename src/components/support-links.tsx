import { support } from "@/lib/website/contact";

export function SupportLinks() {
  return (
    <details className="min-w-0 wrap-anywhere">
      <summary className="cursor-pointer py-3 underline">
        Contact iRRELEVANT CO.
      </summary>
      <div className="grid min-w-0 underline">
        <a className="py-3" href={"mailto:" + support.email}>
          {support.email}
        </a>
        <a className="py-3" href={support.tel}>
          {support.phone}
        </a>
        <a
          className="py-3"
          href={support.profile}
          target="_blank"
          rel="noopener noreferrer"
        >
          {support.instagram}
        </a>
      </div>
    </details>
  );
}
