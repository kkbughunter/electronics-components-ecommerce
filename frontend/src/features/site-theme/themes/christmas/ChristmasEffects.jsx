import SantaCorner from "./SantaCorner";
import Snowfall from "./Snowfall";

/** Everything the Christmas theme draws on top of the store: falling snow and Santa with a gift. */
export default function ChristmasEffects() {
  return (
    <>
      <Snowfall />
      <SantaCorner />
    </>
  );
}
