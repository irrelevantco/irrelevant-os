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
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4 sm:mb-8">
        <div className="min-w-0">
          <p className="eyebrow mb-3 text-muted-foreground">{eyebrow}</p>
          <h1 className="break-words text-[28px] font-bold leading-tight tracking-[-.04em] sm:text-[34px]">
            {title}
          </h1>
          {!chapters && description && (
            <p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground">
              {description}
            </p>
          )}
        </div>
        {!chapters && action}
      </div>
      {chapters && (
        <>
          <Recap chapters={chapters} />
          <div id="page-tools" tabIndex={-1} className="walkthrough-intro">
            {description && <p>{description}</p>}
            {action}
          </div>
        </>
      )}
    </>
  );
}
