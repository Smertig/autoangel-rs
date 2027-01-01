import { useEffect, useRef, useState } from 'react';
import { connectAgent, type AgentTool } from './connect';
import styles from './AgentButton.module.css';

interface AgentButtonProps {
  tools: AgentTool[];
  onError: (message: string) => void;
}

/** Gives AI agents on this computer access to the page's tools, only while it is pressed. */
export function AgentButton({ tools, onError }: AgentButtonProps) {
  const [enabled, setEnabled] = useState(false);
  const accessRef = useRef<AbortController | null>(null);

  useEffect(() => () => accessRef.current?.abort(), []);

  function disable() {
    accessRef.current?.abort();
    accessRef.current = null;
    setEnabled(false);
  }

  async function enable() {
    const access = new AbortController();
    accessRef.current = access;
    setEnabled(true);
    try {
      await connectAgent(tools, access.signal);
    } catch (e) {
      if (access.signal.aborted) return;
      disable();
      onError(`Agent access: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  return (
    <button
      type="button"
      className={styles.button}
      aria-pressed={enabled}
      onClick={enabled ? disable : () => void enable()}
      title={enabled
        ? 'AI agents on this computer can use this tab. Click to stop.'
        : 'Let AI agents on this computer use this tab'}
    >
      {enabled ? 'Agent access on' : 'Connect agent'}
    </button>
  );
}
