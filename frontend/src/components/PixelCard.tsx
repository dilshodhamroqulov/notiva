import React, { useRef } from 'react';

interface PixelCardProps {
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
  style?: React.CSSProperties;
}

export const PixelCard: React.FC<PixelCardProps> = ({
  children,
  className = '',
  bodyClassName = '',
  style,
}) => {
  const ref = useRef<HTMLDivElement>(null);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${e.clientX - rect.left}px`);
    el.style.setProperty('--my', `${e.clientY - rect.top}px`);
  };

  return (
    <div
      ref={ref}
      onMouseMove={handleMouseMove}
      className={`px-frame ${className}`}
      style={style}
    >
      <div className={`px-frame-body ${bodyClassName}`}>{children}</div>
    </div>
  );
};
