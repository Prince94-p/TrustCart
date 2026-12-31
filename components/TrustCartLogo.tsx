import Image from "next/image";

interface TrustCartLogoProps {
  size?: number;
  showWordmark?: boolean;
  className?: string;
}

export default function TrustCartLogo({
  size = 36,
  showWordmark = true,
  className = "",
}: TrustCartLogoProps) {
  const width = Math.round(size * (799 / 567));

  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <Image
        src="/logo-mark.png"
        alt="TrustCart Logo"
        width={width}
        height={size}
        unoptimized
        priority
        className="shrink-0 object-contain"
        style={{ height: size, width: "auto" }}
      />

      {showWordmark && (
        <span className="font-extrabold text-base tracking-tight text-[#061844]">
          TRUST<span className="text-[#0057FF]">CART</span>
        </span>
      )}
    </span>
  );
}
