import { useEffect, useId, useRef, useState } from 'react';
import { connectAgent, type AgentTool, type ConnectedRelay } from './connect';
import styles from './AgentButton.module.css';

interface AgentButtonProps {
  tools: AgentTool[];
  onError: (message: string) => void;
}

/** Gives AI agents on this computer access to the page's tools, only while it is pressed. */
export function AgentButton({ tools, onError }: AgentButtonProps) {
  const [enabled, setEnabled] = useState(false);
  const [relay, setRelay] = useState<ConnectedRelay | null>(null);
  const tooltipId = useId();
  const accessRef = useRef<AbortController | null>(null);

  useEffect(() => () => accessRef.current?.abort(), []);

  function disable() {
    accessRef.current?.abort();
    accessRef.current = null;
    setEnabled(false);
    setRelay(null);
  }

  async function enable() {
    const access = new AbortController();
    accessRef.current = access;
    setEnabled(true);
    try {
      await connectAgent(tools, access.signal, setRelay);
    } catch (e) {
      if (access.signal.aborted) return;
      disable();
      onError(`Agent access: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  let state = 'off';
  let tooltip = 'Let AI agents on this computer\nuse this tab';
  if (relay) {
    state = 'connected';
    tooltip = `${relay.label ?? 'An agent'} is connected to this tab.\nClick to disconnect.`;
  } else if (enabled) {
    state = 'waiting';
    tooltip = 'Waiting for an agent on this computer.\nClick to stop.';
  }

  return (
    <span className={styles.wrap}>
      <button
        type="button"
        className={styles.button}
        aria-pressed={enabled}
        aria-describedby={tooltipId}
        onClick={enabled ? disable : () => void enable()}
        data-state={state}
      >
        <span className={styles.dot} />
        Agent
      </button>
      <span id={tooltipId} role="tooltip" className={styles.tooltip}>{tooltip}</span>
    </span>
  );
}
