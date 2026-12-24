import { useState } from 'react';
import './game-first.css';

const identities = [
  { name: 'Vanguard', color: '#fca5a5', mark: 'V' },
  { name: 'Cipher', color: '#6ee7b7', mark: 'C' },
  { name: 'Spectre', color: '#c4b5fd', mark: 'S' },
] as const;

function readIdentity(key: string) {
  try {
    const saved = localStorage.getItem(key);
    return identities.find((item) => item.name === saved) ?? identities[0];
  } catch {
    return identities[0];
  }
}

export function RunnerIdentity({ username, displayName, editable = false }: {
  username: string;
  displayName: string;
  editable?: boolean;
}) {
  const key = `cte-runner-identity:${username}`;
  const [identity, setIdentity] = useState(() => readIdentity(key));
  return (
    <div className="cte-identity">
      <div className="cte-emblem" style={{ color: identity.color }} role="img" aria-label={`${displayName}, ${identity.name} emblem`}>
        <span aria-hidden="true">{identity.mark}</span>
      </div>
      <strong>{identity.name}</strong>
      {editable && (
        <div className="cte-identity-options">
          <label htmlFor="runner-identity">Runner emblem</label>
          <select id="runner-identity" value={identity.name} onChange={(event) => {
            const choice = identities.find((item) => item.name === event.target.value);
            if (!choice) return;
            setIdentity(choice);
            try { localStorage.setItem(key, choice.name); } catch { /* Session-only preference. */ }
          }}>
            {identities.map((item) => <option key={item.name}>{item.name}</option>)}
          </select>
          <small>Cosmetic preference on this device only.</small>
        </div>
      )}
    </div>
  );
}
