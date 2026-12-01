import React from 'react';
import './SystemIcon.css';

export default function SystemIcon({ name, className = '', alt = '' }) {
  return <img
    className={`system-icon ${className}`.trim()}
    src={`/img/icons/${name}.svg`}
    alt={alt}
    aria-hidden={alt ? undefined : 'true'}
  />;
}
