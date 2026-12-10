import React from 'react';

export default function TeacherIcon({ name, className = '' }) {
  return <img
    className={`teacher-illustration-icon ${className}`.trim()}
    src={`/img/icons/${name}.svg`}
    alt=""
    aria-hidden="true"
    decoding="async"
  />;
}
