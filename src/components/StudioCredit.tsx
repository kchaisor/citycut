const linkProps = { target: "_blank" as const, rel: "noopener noreferrer" };

export const FEEDBACK_HREF = "mailto:feedback@kchaisor.com?subject=CityCut%20feedback";
export const STUDIO_HREF = "https://kelvinchai.com";

export function StudioCredit() {
  return (
    <span className="studio-credit">
      <a href={FEEDBACK_HREF} {...linkProps}>
        Feedback
      </a>
      <span aria-hidden="true"> · </span>
      <a href={STUDIO_HREF} {...linkProps}>
        by kchaisor
      </a>
    </span>
  );
}
