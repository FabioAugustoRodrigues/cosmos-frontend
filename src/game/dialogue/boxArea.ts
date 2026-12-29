import type { Area } from '../rooms/room';
import { SCREEN_HEIGHT, SCREEN_WIDTH } from '../screen';

const MARGIN = 12;
const HEIGHT = 84;
/** The name stays above the box. */
const NAME_SPACE = 22;

/**
 * The dialogue box stays at the bottom, or at the top when it would cover Rember (RF51). Its size
 * is the same in any window, so that the pages of a text never change.
 */
export function boxArea(
  personY = 0,
  view: Pick<Area, 'width' | 'height'> = { width: SCREEN_WIDTH, height: SCREEN_HEIGHT },
): Area {
  const bottom = view.height - MARGIN - HEIGHT;
  const width = SCREEN_WIDTH - MARGIN * 2;

  return {
    x: Math.round((view.width - width) / 2),
    y: personY > bottom ? MARGIN + NAME_SPACE : bottom,
    width,
    height: HEIGHT,
  };
}
