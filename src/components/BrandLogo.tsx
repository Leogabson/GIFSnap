interface BrandLogoProps {
  variant?: "icon" | "lockup";
  size?: "sm" | "md" | "lg";
  className?: string;
}

const ICON_PX: Record<NonNullable<BrandLogoProps["size"]>, number> = {
  sm: 22,
  md: 32,
  lg: 44,
};

const LOCKUP_DIMENSIONS: Record<
  NonNullable<BrandLogoProps["size"]>,
  { width: number; height: number }
> = {
  sm: { width: 86, height: 30 },
  md: { width: 110, height: 38 },
  lg: { width: 138, height: 48 },
};

export function BrandLogo({
  variant = "icon",
  size = "md",
  className = "",
}: BrandLogoProps) {
  if (variant === "lockup") {
    const dims = LOCKUP_DIMENSIONS[size];
    return (
      <span className={`inline-flex items-center shrink-0 ${className}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/brand/gifsnap-lockup-light.svg"
          alt="GIFSnap"
          width={dims.width}
          height={dims.height}
          className="block h-auto dark:hidden"
        />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/brand/gifsnap-lockup-dark.svg"
          alt="GIFSnap"
          width={dims.width}
          height={dims.height}
          className="hidden h-auto dark:block"
        />
      </span>
    );
  }

  const px = ICON_PX[size];
  return (
    <span className={`inline-flex items-center shrink-0 ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/brand/gifsnap-icon-lightbg.svg"
        alt="GIFSnap"
        width={px}
        height={px}
        className="block rounded-lg dark:hidden"
      />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/brand/gifsnap-icon.svg"
        alt="GIFSnap"
        width={px}
        height={px}
        className="hidden rounded-lg dark:block"
      />
    </span>
  );
}
