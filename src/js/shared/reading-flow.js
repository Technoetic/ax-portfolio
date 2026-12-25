// Up to this window width the whole deck is one page that is read by scrolling: phones, tablets and narrow windows.
// Wider windows show one slide at a time. The build writes the same number into the style sheets.
// The phone layout is another border: it stays at 760px and below in the style sheets.
export const FLOW_WIDTH = 1050;
export const FLOW_QUERY = `(max-width: ${FLOW_WIDTH}px)`;
