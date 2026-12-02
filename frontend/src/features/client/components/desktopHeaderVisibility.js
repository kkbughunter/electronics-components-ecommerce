export const getDesktopHeaderCompact = ({ isDesktop, currentY, isCompact, hasCategoryFocus = false }) => {
  if (!isDesktop || hasCategoryFocus || currentY <= 24) return false;
  // Separate thresholds prevent shrinking the sticky header from toggling it back.
  if (currentY > 160) return true;
  return isCompact;
};
