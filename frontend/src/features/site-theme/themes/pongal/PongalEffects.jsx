import PetalShower from "./PetalShower";
import PongalCorner from "./PongalCorner";

/**
 * Everything the Pongal theme draws on top of the store: a petal shower and the pongal pot scene.
 * `paused` is true for a moment after each page change (see SiteThemeLayer).
 */
export default function PongalEffects({ paused = false }) {
  return (
    <>
      <PetalShower />
      <PongalCorner paused={paused} />
    </>
  );
}
