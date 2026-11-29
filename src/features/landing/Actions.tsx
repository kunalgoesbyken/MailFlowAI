import { ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CTA_CLASS } from './cta';
import { GitHubLink } from './GitHubLink';
import { repo, type Link } from './content';

export function Actions({ demo }: { demo: Link }) {
  return (
    <div className="actions">
      <Button asChild className={CTA_CLASS}>
        <a href={demo.href}>
          {demo.label}
          <ArrowRight className="action__arrow" />
        </a>
      </Button>
      <Button asChild variant="outline" className={CTA_CLASS}>
        <GitHubLink>{repo.label}</GitHubLink>
      </Button>
    </div>
  );
}
