import React, { useEffect, useState } from 'react';

interface NotivaCatProps {
  celebrateNonce: number;
  size?: number;
}

export const NotivaCat: React.FC<NotivaCatProps> = ({ celebrateNonce, size = 64 }) => {
  const [happy, setHappy] = useState(false);

  useEffect(() => {
    if (celebrateNonce === 0) return;
    setHappy(true);
    const timer = setTimeout(() => setHappy(false), 600);
    return () => clearTimeout(timer);
  }, [celebrateNonce]);

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      shapeRendering="crispEdges"
      className={happy ? 'cat-celebrate' : ''}
      aria-label="Notiva Cat Mascot"
    >
      {/* Ears */}
      <rect x="6" y="4" width="4" height="4" fill="#F59E0B" />
      <rect x="7" y="5" width="2" height="2" fill="#FDA4AF" />
      <rect x="22" y="4" width="4" height="4" fill="#F59E0B" />
      <rect x="23" y="5" width="2" height="2" fill="#FDA4AF" />
      {/* Head */}
      <rect x="6" y="8" width="20" height="14" fill="#F59E0B" />
      <rect x="8" y="6" width="16" height="2" fill="#F59E0B" />
      {/* Tabby forehead stripes */}
      <rect x="13" y="7" width="2" height="4" fill="#B45309" />
      <rect x="17" y="7" width="2" height="4" fill="#B45309" />
      {/* Eyes */}
      {happy ? (
        <>
          <rect x="10" y="13" width="3" height="1" fill="#102A43" />
          <rect x="19" y="13" width="3" height="1" fill="#102A43" />
        </>
      ) : (
        <>
          <rect x="10" y="12" width="3" height="3" fill="#102A43" />
          <rect x="10" y="12" width="1" height="1" fill="#FFFFFF" />
          <rect x="19" y="12" width="3" height="3" fill="#102A43" />
          <rect x="19" y="12" width="1" height="1" fill="#FFFFFF" />
        </>
      )}
      {/* Cheeks & Nose */}
      <rect x="8" y="16" width="2" height="2" fill="#FB7185" />
      <rect x="22" y="16" width="2" height="2" fill="#FB7185" />
      <rect x="15" y="15" width="2" height="2" fill="#D92B6B" />
      <rect x="14" y="17" width="4" height="1" fill="#102A43" />
      {/* Body & collar */}
      <rect x="8" y="22" width="16" height="2" fill="#C81E5B" />
      <rect x="15" y="22" width="2" height="2" fill="#B8EF43" />
      <rect x="9" y="24" width="14" height="6" fill="#F59E0B" />
      <rect x="12" y="25" width="8" height="5" fill="#FEF3C7" />
    </svg>
  );
};
