/**
 * The marker below the last built step of a rolled-back history, with a way back to the full
 * model. Steps added meanwhile go above it.
 */
import { Button } from '@bezier/ui/system';

interface Props {
  paused: number;
  onResume: () => void;
}

export function HistoryMarker({ paused, onResume }: Props) {
  return (
    <div className="history-marker" role="status">
      <span>
        Rolled back · {paused === 1 ? '1 later step paused' : `${paused} later steps paused`}
      </span>
      <Button className="history-marker__resume" onClick={onResume} variant="quiet">
        Roll forward
      </Button>
    </div>
  );
}
