// The nibs there are. A nib is an object that says what is its own, and the
// rest of the pen is the same for them all: the hand and its motion, the
// drops, how ink dries, chance, freehand (tools/pen/) and export. To make another one,
// write such an object and add it here.
//
//   usual      its size, in px, and the angle it is held at, in degrees
//   often      how many catches it makes, against the flat one
//   gap        how far it jumps when it lets go, in nibs: least, and more by force
//   taper      how gently it is lifted where the pen stops, against the flat one
//   risk       (p, sharp) how readily it catches at a point, 0 for never;
//              sharp is how sharply the line turns there
//   hold       (p, {...}) how it sits on the paper there: sets p.ink, p.press,
//              p.load, p.off and whatever lay() wants
//   caught     (p, {...}) what a catch nearby does to that
//   lay        (points, {...}) the marks, one step at a time: {t, pieces, wet}
//   spray      (random, {...}) which way the ink is thrown, and how: see
//              splatter.js
//   rest       how often a bead is left where a stroke starts and ends, how
//              large, and how far out on the nib
import {flat} from './flat.js'
import {pointed} from './pointed.js'

export const TIPS = {flat, pointed}
export const tipOf = tip => typeof tip === 'string' ? TIPS[tip] : tip
