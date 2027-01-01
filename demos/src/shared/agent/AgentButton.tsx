import { useEffect, useRef, useState } from 'react';
import { CopyButton } from '@shared/components/CopyButton';
import { useDismiss } from '@shared/hooks/useDismiss';
import { connectAgent, type AgentTool, type ConnectedRelay } from './connect';
import styles from './AgentButton.module.css';

interface AgentButtonProps {
  tools: AgentTool[];
  /** What agents can do with the tools, to continue “Agents can”. */
  abilities: string;
  /** Whether agents may also change files, where the page lets them. */
  changes?: { allowed: boolean; onAllow: (allowed: boolean) => void };
  onError: (message: string) => void;
}

/** Lets the user give AI agents on this computer access to the page's tools. */
export function AgentButton({ tools, abilities, changes, onError }: AgentButtonProps) {
  const [open, setOpen] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [relay, setRelay] = useState<ConnectedRelay | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const accessRef = useRef<AbortController | null>(null);

  useDismiss(wrapRef, open, () => setOpen(false));

  useEffect(() => () => accessRef.current?.abort(), []);

  function disable() {
    accessRef.current?.abort();
    accessRef.current = null;
    setEnabled(false);
    setRelay(null);
  }

  function stop() {
    disable();
    changes?.onAllow(false);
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
  let status = 'Let AI agents on this computer use this tab';
  if (relay) {
    state = 'connected';
    status = `${relay.label ?? 'An agent'} is connected to this tab`;
  } else if (enabled) {
    state = 'waiting';
    status = 'Waiting for an agent on this computer';
  }
  // Every demo is one level below the file.
  const guideUrl = new URL('../llms.txt', location.href).href;

  return (
    <div className={styles.wrap} ref={wrapRef} data-state={state}>
      <button
        type="button"
        className={styles.button}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span className={styles.dot} />
        Agent
      </button>
      {open && (
        <div className={styles.popover} role="dialog" aria-label="Agent access">
          <div className={styles.statusRow}>
            <span className={styles.status}>{status}</span>
            {enabled ? (
              <button type="button" className={styles.stop} onClick={stop}>Stop</button>
            ) : (
              <button type="button" className={styles.allow} onClick={() => void enable()}>Allow access</button>
            )}
          </div>
          <p className={styles.hint}>
            Agents can {abilities}. Give yours this link: it tells how to connect.
          </p>
          {changes && (
            <label
              className={styles.changes}
              title="Changes are in the edit history, where you can undo them. Only you can save packages."
            >
              <input
                type="checkbox"
                checked={changes.allowed}
                onChange={(e) => changes.onAllow(e.target.checked)}
              />
              Let agents change files
            </label>
          )}
          <div className={styles.linkRow}>
            <input
              type="text"
              readOnly
              value={guideUrl}
              className={styles.link}
              aria-label="Link for the agent"
              onFocus={(e) => e.currentTarget.select()}
            />
            <CopyButton text={guideUrl} title="Copy link" />
          </div>
        </div>
      )}
    </div>
  );
}
