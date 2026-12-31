import { PLAIN_FACE, verifiedFaceSrc } from './faces';

interface CardFaceProps {
  bank: string;
  product: string;
  className: string;
  designLabel?: string;
}

let plainSeq = 0;

export function CardFace({ bank, product, className, designLabel }: CardFaceProps) {
  const src = verifiedFaceSrc(bank, product);
  if (src) {
    return (
      <span className={`face ${className}`} role="img" aria-label={designLabel ?? `Diseño de ${product}`}>
        <img src={src} alt="" />
      </span>
    );
  }

  const gradientId = `plain-${++plainSeq}`;
  return (
    <span className={`face face-plain ${className}`} role="img" aria-label={`${bank} ${product}`}>
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 317.2 200" aria-hidden="true">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={PLAIN_FACE.c1} />
            <stop offset="1" stopColor={PLAIN_FACE.c2} />
          </linearGradient>
        </defs>
        <rect width="317.2" height="200" rx="14" fill={`url(#${gradientId})`} />
        <rect x="26" y="78" width="40" height="30" rx="6" fill="#d9d4c7" opacity=".9" />
        <text x="24" y="44" fontFamily="Plus Jakarta Sans, system-ui, sans-serif" fontSize="19" fontWeight="800" fill={PLAIN_FACE.fg}>
          {bank}
        </text>
        <text x="24" y="172" fontFamily="Plus Jakarta Sans, system-ui, sans-serif" fontSize="15" fontWeight="600" fill={PLAIN_FACE.fg} opacity=".9">
          {product}
        </text>
      </svg>
    </span>
  );
}
