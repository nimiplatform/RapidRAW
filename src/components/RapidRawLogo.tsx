import React from 'react';

interface RapidRawLogoProps {
  readonly size?: number;
  readonly className?: string;
}

export const RapidRawLogo: React.FC<RapidRawLogoProps> = ({
  size = 26,
  className = '',
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 256 256"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <rect width="256" height="256" rx="56" fill="#18191C" stroke="#323640" strokeWidth="6" />
    <g fill="#F4F4F6">
      <path d="M172 35 L218 32 L216 78 L205 68 L178 122 L159 66 L183 45 Z" />
      <path d="M80 48 A92 92 0 0 1 141 36 L158 83 L113 68 Z" />
      <path d="M38 107 A92 92 0 0 1 73 53 L118 74 L67 95 Z" />
      <path d="M47 166 A92 92 0 0 1 36 115 L82 96 L69 144 Z" />
      <path d="M107 218 A92 92 0 0 1 52 174 L74 132 L95 184 Z" />
      <path d="M167 210 A92 92 0 0 1 115 220 L95 174 L144 188 Z" />
      <path d="M204 83 A92 92 0 0 1 217 144 L170 159 L186 112 Z" />
      <path d="M214 152 A92 92 0 0 1 175 204 L133 181 L184 162 Z" />
      <path d="M98 90 H136 C152 90 162 99 162 113 C162 124 156 131 146 134 L164 166 H141 L126 137 H117 V166 H98 V90 Z M117 106 V123 H133 C139 123 143 119 143 114.5 C143 110 139 106 133 106 H117 Z" />
    </g>
  </svg>
);
