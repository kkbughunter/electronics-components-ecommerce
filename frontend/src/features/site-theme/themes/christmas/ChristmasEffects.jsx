import SantaCorner from "./SantaCorner";
import Snowfall from "./Snowfall";

/**
 * Everything the Christmas theme draws on top of the store: falling snow and Santa with a gift.
 * `paused` is true for a moment after each page change (see SiteThemeLayer).
 */
export default function ChristmasEffects({ paused = false }) {
  return (
    <>
      <Snowfall />
      <SantaCorner paused={paused} />
    </>
  );
}
