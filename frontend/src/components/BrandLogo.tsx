import Image from 'next/image';

type BrandLogoProps = {
  className?: string;
  imageClassName?: string;
  textClassName?: string;
  showText?: boolean;
  imageSize?: number;
};

export default function BrandLogo({
  className = '',
  imageClassName = '',
  textClassName = '',
  showText = true,
  imageSize = 52,
}: BrandLogoProps) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`.trim()}>
      <Image
        src="/logo.png"
        alt="Semestra logo"
        width={imageSize}
        height={imageSize}
        style={{ width: 'auto', height: 'auto' }}
        className={`rounded-md ${imageClassName}`.trim()}
        priority
      />
      {showText && <span className={textClassName}>Semestra</span>}
    </span>
  );
}