import type { Link } from './content';

export function Actions({ primary, secondary }: { primary: Link; secondary: Link }) {
  return (
    <div className="actions">
      <a className="key key--primary" href={primary.href}>
        {primary.label}
      </a>
      <a className="key" href={secondary.href}>
        {secondary.label}
      </a>
    </div>
  );
}
