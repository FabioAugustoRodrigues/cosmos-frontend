import type { Area } from '../rooms/room';
import { SCREEN_HEIGHT, SCREEN_WIDTH } from '../screen';

const MARGIN = 12;
const HEIGHT = 84;
/** The name stays above the box. */
const NAME_SPACE = 22;

/** The dialogue box stays at the bottom, or at the top when it would cover Rember (RF51). */
export function boxArea(personY = 0): Area {
  const bottom = SCREEN_HEIGHT - MARGIN - HEIGHT;

  return {
    x: MARGIN,
    y: personY > bottom ? MARGIN + NAME_SPACE : bottom,
    width: SCREEN_WIDTH - MARGIN * 2,
    height: HEIGHT,
  };
}
