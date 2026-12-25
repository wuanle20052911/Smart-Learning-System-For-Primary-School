import React from 'react';

// Nền phòng thay đồ 3D lung linh: tủ quần áo gỗ bên trái, cửa sổ vòm hoàng hôn bên phải, sàn gỗ và ánh sao lấp lánh.
export default function DressingRoomBackdrop() {
  return (
    <svg
      className="studio-room-backdrop"
      viewBox="0 0 560 660"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="dr-wall" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#35366B" />
          <stop offset="55%" stopColor="#4F5294" />
          <stop offset="100%" stopColor="#6D69AB" />
        </linearGradient>
        <linearGradient id="dr-sky" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#6D86D8" />
          <stop offset="52%" stopColor="#B8BCEF" />
          <stop offset="100%" stopColor="#F8D9D6" />
        </linearGradient>
        <linearGradient id="dr-floor" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#B78972" />
          <stop offset="50%" stopColor="#9A6D5C" />
          <stop offset="100%" stopColor="#7A566B" />
        </linearGradient>
        <linearGradient id="dr-wood" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#744636" />
          <stop offset="50%" stopColor="#8E5942" />
          <stop offset="100%" stopColor="#62382B" />
        </linearGradient>
        <linearGradient id="dr-curtain" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#E6DDFB" stopOpacity="0.82" />
          <stop offset="100%" stopColor="#B9B2EC" stopOpacity="0.48" />
        </linearGradient>
        <radialGradient id="dr-spotlight" cx="50%" cy="76%" r="55%">
          <stop offset="0%" stopColor="#F3E7FF" stopOpacity="0.45" />
          <stop offset="55%" stopColor="#B49BFF" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#6A5ACD" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Tường phòng tông tím xanh hoàng hôn */}
      <rect width="560" height="515" fill="url(#dr-wall)" />

      {/* Các ngôi sao lấp lánh trang trí tường */}
      <g fill="#FFF5C8" opacity="0.82">
        <path d="M98 46 L101 54 L109 57 L101 60 L98 68 L95 60 L87 57 L95 54 Z" />
        <circle cx="48" cy="96" r="3" opacity="0.65" />
        <circle cx="152" cy="76" r="2.6" opacity="0.6" />
        <circle cx="510" cy="64" r="3.2" opacity="0.7" />
        <path d="M466 36 L468 41 L473 43 L468 45 L466 50 L464 45 L459 43 L464 41 Z" opacity="0.75" />
      </g>

      {/* Cửa sổ vòm cao mộng mơ bên phải */}
      <g>
        <path d="M268 186 C268 106, 330 68, 404 68 C478 68, 522 106, 522 186 L522 465 L268 465 Z" fill="url(#dr-sky)" />
        {/* Mây hoàng hôn ngoài cửa sổ */}
        <ellipse cx="362" cy="348" rx="68" ry="22" fill="#FFE8E6" opacity="0.75" />
        <ellipse cx="456" cy="368" rx="54" ry="18" fill="#FFF0E8" opacity="0.7" />
        {/* Khung cửa sổ chia ô */}
        <path d="M268 186 C268 106, 330 68, 404 68 C478 68, 522 106, 522 186 L522 465 L268 465 Z" fill="none" stroke="#6E6599" strokeWidth="14" />
        <line x1="395" y1="72" x2="395" y2="465" stroke="#7A72A6" strokeWidth="8" />
        <line x1="268" y1="265" x2="522" y2="265" stroke="#7A72A6" strokeWidth="8" />
        {/* Rèm voan tím pastel rủ mềm hai bên */}
        <path d="M262 110 C292 175, 294 275, 276 472 L248 472 L248 110 Z" fill="url(#dr-curtain)" />
        <path d="M524 110 C494 175, 492 275, 512 472 L542 472 L542 110 Z" fill="url(#dr-curtain)" />
      </g>

      {/* Tủ quần áo gỗ ấm áp bên trái */}
      <g>
        <rect x="-12" y="132" width="144" height="365" rx="8" fill="url(#dr-wood)" />
        <rect x="6" y="154" width="110" height="236" rx="4" fill="#513128" />
        {/* Thanh treo & quần áo pastel */}
        <rect x="10" y="178" width="102" height="6" rx="3" fill="#C9A27E" />
        <path d="M20 186 L46 186 L50 288 L16 288 Z" fill="#F2C85B" opacity="0.92" />
        <path d="M50 186 L82 186 L88 278 L46 278 Z" fill="#6AA8E8" opacity="0.9" />
        <path d="M84 186 L112 186 L114 272 L82 272 Z" fill="#9280E8" opacity="0.88" />
        {/* Ngăn kéo dưới tủ */}
        <rect x="8" y="402" width="106" height="38" rx="4" fill="#8A5741" stroke="#5E372A" strokeWidth="2" />
        <circle cx="61" cy="421" r="4.5" fill="#E8C289" />
        <rect x="8" y="446" width="106" height="38" rx="4" fill="#8A5741" stroke="#5E372A" strokeWidth="2" />
        <circle cx="61" cy="465" r="4.5" fill="#E8C289" />
      </g>

      {/* Đường chân tường + Sàn gỗ ấm */}
      <rect x="0" y="488" width="560" height="16" fill="#D5C8E4" opacity="0.8" />
      <rect x="0" y="502" width="560" height="158" fill="url(#dr-floor)" />
      <g stroke="#6D4A43" strokeWidth="2" opacity="0.28">
        <line x1="0" y1="538" x2="560" y2="538" />
        <line x1="0" y1="582" x2="560" y2="582" />
        <line x1="0" y1="628" x2="560" y2="628" />
      </g>

      {/* Luồng ánh sáng sân khấu dịu từ bục phát sáng */}
      <ellipse cx="285" cy="445" rx="220" ry="200" fill="url(#dr-spotlight)" />
    </svg>
  );
}
