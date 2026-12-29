export default function PageHero({
  icon: Icon,
  eyebrow,
  title,
  accent,
  subtitle,
  actions,
  aside,
}) {
  return (
    <section className={`info-hero ${aside ? 'has-aside' : 'no-aside'}`}>
      <span className="info-hero-glow" aria-hidden="true" />
      <span className="info-hero-ring" aria-hidden="true" />
      <span className="info-hero-grid" aria-hidden="true" />
      <div className="info-hero-copy">
        <span className="eyebrow eyebrow-light">
          {Icon ? <Icon size={14} /> : null} {eyebrow}
        </span>
        <h1>
          {title}
          {accent ? <span className="info-hero-accent">{accent}</span> : null}
        </h1>
        {subtitle ? <p className="info-hero-sub">{subtitle}</p> : null}
        {actions ? <div className="info-hero-actions">{actions}</div> : null}
      </div>
      {aside ? <div className="info-hero-aside">{aside}</div> : null}
    </section>
  );
}
