'use client';
import { useState } from 'react';

export default function ActionBar({ title, getText, onReset }: { title: string; getText: () => string; onReset?: () => void }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    const text = getText();
    try { await navigator.clipboard.writeText(text); } catch {
      const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove();
    }
    setCopied(true); setTimeout(() => setCopied(false), 1800);
  };
  const href = `/contact?topic=${encodeURIComponent('Something else')}&message=${encodeURIComponent(`I used the ${title} and would like a consultation.`)}#enquire`;
  return (
    <div className="flex flex-wrap gap-2">
      {onReset && <button type="button" className="btn-ghost" onClick={onReset}>Reset</button>}
      <button type="button" className="btn-ghost" onClick={copy} aria-live="polite">{copied ? 'Copied ✓' : 'Copy result'}</button>
      <a className="btn-primary" href={href}>Talk to an expert</a>
    </div>
  );
}
