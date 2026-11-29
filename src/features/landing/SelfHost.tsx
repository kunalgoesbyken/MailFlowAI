import { Button } from '@/components/ui/button';
import { CTA_CLASS } from './cta';
import { CopyButton } from './CopyButton';
import { readEnvTemplate } from './env-example';
import { selfHost } from './content';

export async function SelfHost() {
  const envTemplate = await readEnvTemplate();

  return (
    <section className="band band--dark" id={selfHost.id} aria-labelledby="self-host-title">
      <div className="container split">
        <div className="stack">
          <h2 id="self-host-title">{selfHost.title}</h2>
          {selfHost.paragraphs.map((paragraph) => (
            <p className="body-text" key={paragraph}>
              {paragraph}
            </p>
          ))}
          <div className="actions">
            <Button asChild className={CTA_CLASS}>
              <a href={selfHost.deploy.href}>{selfHost.deploy.label}</a>
            </Button>
            <a className="textlink" href={selfHost.guide.href}>
              {selfHost.guide.label}
            </a>
          </div>
        </div>
        <ol className="steps">
          {selfHost.steps.map((step) => {
            const code = step.code ?? envTemplate;
            return (
              <li className="step" key={step.title}>
                <h3>{step.title}</h3>
                <div className="code">
                  <pre tabIndex={0} aria-label={step.title}>
                    <code>{code}</code>
                  </pre>
                  <CopyButton text={code} label={step.title} />
                </div>
                <p>{step.note}</p>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
