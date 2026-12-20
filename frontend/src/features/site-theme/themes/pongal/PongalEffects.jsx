import PetalShower from "./PetalShower";
import PongalCorner from "./PongalCorner";

/** Everything the Pongal theme draws on top of the store: a petal shower and the pongal pot scene. */
export default function PongalEffects() {
  return (
    <>
      <PetalShower />
      <PongalCorner />
    </>
  );
}
