export const getMobileHeaderVisibility = ({
  currentY,
  previousY,
  isHidden,
  topBoundary = 24,
  movementThreshold = 8,
}) => {
  if (currentY <= topBoundary) return false;

  const movement = currentY - previousY;
  if (Math.abs(movement) <= movementThreshold) return isHidden;

  return movement > 0;
};

export const getNextMobileHeaderState = ({
  isMobile,
  hasHeaderFocus,
  ...scrollState
}) => {
  if (!isMobile || hasHeaderFocus) return false;
  return getMobileHeaderVisibility(scrollState);
};
