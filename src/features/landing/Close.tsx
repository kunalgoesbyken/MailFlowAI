import { Actions } from './Actions';
import { close, tryDemo } from './content';

export function Close() {
  return (
    <section className="section" aria-labelledby="close-title">
      <div className="container close">
        <div className="close__text">
          <h2 id="close-title">{close.title}</h2>
          <p className="lead">{close.lead}</p>
        </div>
        <div className="dialog" role="group" aria-labelledby="close-dialog-title">
          <h3 id="close-dialog-title">{close.dialogTitle}</h3>
          <p>{close.dialogBody}</p>
          <Actions primary={tryDemo} secondary={close.source} />
        </div>
      </div>
    </section>
  );
}
