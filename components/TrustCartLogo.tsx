interface TrustCartLogoProps {
  size?: number;
  showWordmark?: boolean;
  className?: string;
}

export default function TrustCartLogo({
  size = 32,
  showWordmark = true,
  className = "",
}: TrustCartLogoProps) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <defs>
          <linearGradient id="tcShieldGrad" x1="10" y1="8" x2="52" y2="56" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#061844" />
            <stop offset="55%" stopColor="#0A369D" />
            <stop offset="100%" stopColor="#0057FF" />
          </linearGradient>
          <linearGradient id="tcBlueGrad" x1="28" y1="20" x2="58" y2="48" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0066FF" />
            <stop offset="100%" stopColor="#0044CC" />
          </linearGradient>
        </defs>

        {/* Orbital swoosh */}
        <path
          d="M12 44C7.5 39.5 11.5 31 20 26M42 13C49.5 10.5 56 14 51 22"
          stroke="#0057FF"
          strokeWidth="3"
          strokeLinecap="round"
        />

        {/* Shield outline */}
        <path
          d="M32 7L14 14V29.5C14 41.5 21.8 51.6 32 56C42.2 51.6 50 41.5 50 29.5V14L32 7Z"
          stroke="url(#tcShieldGrad)"
          strokeWidth="3.8"
          strokeLinejoin="round"
          fill="#FFFFFF"
        />

        {/* Bold T */}
        <path
          d="M19 19H38V24.5H31.5V43H25.5V24.5H19V19Z"
          fill="#061844"
        />

        {/* Electric Blue C */}
        <path
          d="M42.5 25.5C39.2 25.5 36.8 27.6 36.8 31C36.8 34.4 39.2 36.5 42.5 36.5H45.5V41H41.8C35.8 41 31.8 36.9 31.8 31C31.8 25.1 35.8 21 41.8 21H45.5V25.5H42.5Z"
          fill="url(#tcBlueGrad)"
        />

        {/* Cart basket + wheels */}
        <path
          d="M43 27.5H57L54.2 36.5H45.2L43 27.5Z"
          fill="#0057FF"
        />
        <circle cx="47" cy="40.5" r="2.2" fill="#061844" />
        <circle cx="53" cy="40.5" r="2.2" fill="#061844" />
      </svg>

      {showWordmark && (
        <span className="font-extrabold text-base tracking-tight text-[#061844]">
          TRUST<span className="text-[#0057FF]">CART</span>
        </span>
      )}
    </span>
  );
}
