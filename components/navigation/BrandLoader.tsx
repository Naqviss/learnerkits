export function BrandLoader({ label = "Loading LearnerKits…" }: { label?: string }) {
  return (
    <div className="brandLoader" role="status">
      <svg className="brandLoaderMark" viewBox="0 0 622 622" width="64" height="64" aria-hidden="true">
        <use className="backPage" href="/learnerkits-mark.svg#back-page" />
        <use className="middlePage" href="/learnerkits-mark.svg#middle-page" />
        <use className="arrowPage" href="/learnerkits-mark.svg#arrow" />
      </svg>
      <span>{label}</span>
    </div>
  );
}
