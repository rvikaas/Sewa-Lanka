import React from 'react';

export default function Spinner({ label, inline = false }) {
  return (
    <span className={inline ? 'loading-inline' : 'loading-state'} role="status">
      <span className="spinner" aria-hidden="true" />
      {label && <span>{label}</span>}
    </span>
  );
}