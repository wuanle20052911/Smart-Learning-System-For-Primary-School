import React from 'react';

export function LessonDetailCornerArt() {
  return (
    <svg className="lesson-frame-deco lesson-detail-corner-art" viewBox="0 0 180 110" aria-hidden="true" focusable="false">
      <circle cx="146" cy="24" r="22" fill="currentColor" opacity=".12" />
      <circle cx="110" cy="18" r="7" fill="#ffbf43" opacity=".32" />
      <path d="m145 36 3.5 9.5 9.5 3.5-9.5 3.5-3.5 9.5-3.5-9.5-9.5-3.5 9.5-3.5z" fill="#ffbd3e" opacity=".68" />
      <path d="m88 42 2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#63c596" opacity=".55" />
      <g stroke="currentColor" strokeWidth="3" strokeLinecap="round" opacity=".22" fill="none">
        <path d="M118 68h14m-7-7v14" />
        <path d="m62 24 10 10m0-10-10 10" />
        <polygon points="164,74 174,90 154,90" strokeLinejoin="round" />
      </g>
    </svg>
  );
}

export function LessonContentSticker() {
  return (
    <svg className="lesson-frame-deco lesson-content-sticker" viewBox="0 0 120 90" aria-hidden="true" focusable="false">
      {/* Subtle ruler */}
      <g transform="rotate(14 82 46)">
        <rect x="44" y="34" width="62" height="18" rx="5" fill="#ffe29a" stroke="#e4a93b" strokeWidth="2.5" />
        <path d="M54 35v6m9-6v4m9-4v6m9-6v4m9-4v6" stroke="#c98821" strokeWidth="2" strokeLinecap="round" />
      </g>
      {/* Cute pencil */}
      <g transform="rotate(-24 62 42)">
        <rect x="26" y="34" width="48" height="14" rx="4" fill="#ff8f6b" stroke="#d95c3c" strokeWidth="2.4" />
        <rect x="20" y="34" width="10" height="14" rx="3" fill="#ffd2dc" stroke="#d95c3c" strokeWidth="2.4" />
        <rect x="28" y="34" width="5" height="14" fill="#e6ecf5" stroke="#99adc4" strokeWidth="1.8" />
        <polygon points="74,34 88,41 74,48" fill="#ffe9c2" stroke="#d95c3c" strokeWidth="2.4" strokeLinejoin="round" />
        <polygon points="83,38.5 88,41 83,43.5" fill="#465872" />
      </g>
      {/* Sparkles */}
      <path d="m100 14 2.2 5.8 5.8 2.2-5.8 2.2-2.2 5.8-2.2-5.8-5.8-2.2 5.8-2.2z" fill="#59b9e6" opacity=".8" />
      <circle cx="24" cy="20" r="3.5" fill="#ffbf43" opacity=".8" />
    </svg>
  );
}

export function LessonContentBottomArt() {
  return (
    <svg className="lesson-frame-deco lesson-content-bottom-art" viewBox="0 0 150 68" aria-hidden="true" focusable="false">
      <path d="M12 52c22-14 44-10 62-22 14-9 24-12 36-8" fill="none" stroke="#e5b970" strokeWidth="2.5" strokeDasharray="5 6" strokeLinecap="round" opacity=".55" />
      <path d="m118 22 24-9-9 25-5-9-10-7z" fill="#7fc8f8" stroke="#3687c7" strokeWidth="2.2" strokeLinejoin="round" opacity=".78" />
      <path d="m142 13-14 16" stroke="#3687c7" strokeWidth="2" strokeLinecap="round" opacity=".78" />
      <path d="m88 46 2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#f3b24a" opacity=".6" />
    </svg>
  );
}

export function LessonContentHeadingIcon() {
  return (
    <svg className="lesson-content-heading-icon" viewBox="0 0 36 36" aria-hidden="true" focusable="false">
      <rect x="6" y="5" width="24" height="26" rx="6" fill="#fff" stroke="#e09a35" strokeWidth="2.5" />
      <path d="M11 12h14M11 18h14M11 24h9" stroke="#5b8fd9" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="27" cy="26" r="6" fill="#ffcf56" stroke="#df9824" strokeWidth="2" />
      <path d="m27 23 1 2 2 1-2 1-1 2-1-2-2-1 2-1z" fill="#fff" />
    </svg>
  );
}

export function StoryCornerArt() {
  return (
    <svg className="lesson-frame-deco lesson-story-corner-art" viewBox="0 0 130 72" aria-hidden="true" focusable="false">
      <path d="m94 12 3 8 8 3-8 3-3 8-3-8-8-3 8-3z" fill="#ffbe3d" opacity=".82" />
      <path d="m64 26 2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#f0894b" opacity=".62" />
      <circle cx="114" cy="44" r="5" fill="#76c596" opacity=".52" />
      <circle cx="42" cy="18" r="3.5" fill="#6ab5ea" opacity=".55" />
    </svg>
  );
}
