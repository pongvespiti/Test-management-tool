/**
 * The columns of the list, by the width of the list itself (`@container`), so that topic, sub topic
 * and run rows line up: stacked on a phone; name, tester, due, tested with the state under the last;
 * the state in a column of its own when there is room.
 */
export const TEAM_GRID =
  'flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-2 @xl:grid @xl:grid-cols-[minmax(0,1fr)_120px_84px_124px] @xl:items-center @xl:gap-x-3 @3xl:grid-cols-[minmax(0,1fr)_128px_92px_144px_96px]';

/** The state: under the results, or in its own column; it is drawn once. */
export const STATE_CELL = '@xl:col-start-4 @3xl:col-start-5 @3xl:row-start-1';

/** Targets on a phone are 40 px high. */
export const TOUCH = 'max-md:min-h-10';
export const TOUCH_SQUARE = 'max-md:size-10';

/** A tick box; on a phone the area that takes the tap is 40 px. */
export const TICK =
  'mt-0.5 flex-none max-md:relative max-md:size-5 max-md:after:absolute max-md:after:-inset-2.5';
