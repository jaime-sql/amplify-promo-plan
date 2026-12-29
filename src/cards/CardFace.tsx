import { bankColor, verifiedFaceSrc } from './faces';

interface CardFaceProps {
  bank: string;
  product: string;
  className: string;
}

export function CardFace({ bank, product, className }: CardFaceProps) {
  const src = verifiedFaceSrc(product);
  if (src) {
    return (
      <span className={`face ${className}`} role="img" aria-label={`Diseño de ${product}`}>
        <img src={src} alt="" />
      </span>
    );
  }

  return (
    <span
      className={`face face-plain ${className}`}
      role="img"
      aria-label={`${bank} ${product}`}
      style={{ background: bankColor(bank) }}
    >
      <span className="plain-bank">{bank}</span>
      <span className="plain-product">{product}</span>
    </span>
  );
}
