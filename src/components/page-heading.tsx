import { Recap, type Chapter } from "./workspace/recap";
export function PageHeading({
  chapters,
  eyebrow,
  title,
  description,
  action,
}: {
  chapters?: Chapter[];
  eyebrow: string;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <>
      <div
        id="page-tools"
        tabIndex={-1}
        className="mb-3 flex flex-wrap items-end justify-between gap-3"
      >
        <div className="min-w-0">
          <p className="eyebrow mb-1 text-muted-foreground">{eyebrow}</p>
          <h1 className="break-words text-[28px] font-bold leading-tight tracking-[-.04em] sm:text-[34px]">
            {title}
          </h1>
          {description && (
            <p className="mt-1 max-w-3xl text-sm leading-6 text-muted-foreground">
              {description}
            </p>
          )}
        </div>
        {action}
      </div>
      {chapters && (
        <>
          <Recap chapters={chapters} />
        </>
      )}
    </>
  );
}
