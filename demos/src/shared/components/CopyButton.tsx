import { useEffect, useState, useRef } from 'react';
import { CopyIcon } from './ClipboardIcons';
import styles from './CopyButton.module.css';

interface CopyButtonProps {
  text: string;
  title?: string;
}

export function CopyButton({ text, title = 'Copy path' }: CopyButtonProps) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  function handleClick(e: React.MouseEvent) {
    e.stopPropagation();
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setCopied(false), 1200);
    });
  }

  const btnClass = copied ? `${styles.copyBtn} ${styles.copied}` : styles.copyBtn;

  return (
    <button className={btnClass} onClick={handleClick} title={copied ? 'Copied!' : title}>
      {copied ? (
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="3.5 8.5 6.5 11.5 12.5 4.5" />
        </svg>
      ) : (
        <CopyIcon />
      )}
    </button>
  );
}
