import { GitHubLink } from './GitHubLink';
import { repo, type Link } from './content';

export function Actions({ demo }: { demo: Link }) {
  return (
    <div className="actions">
      <a className="btn btn--primary" href={demo.href}>
        {demo.label}
      </a>
      <GitHubLink className="btn">{repo.label}</GitHubLink>
    </div>
  );
}
