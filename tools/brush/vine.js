// The proof: a vine with a few leaves.
// Made of the same strokes as anybody can paint with, so the whole picture is
// numbers. In px, 190 wide and 340 high.
import {createRandom} from '../../static/js/pen/random.js'
import {curve} from '../../static/js/pen/shapes.js'
import {leaf, place, stalk, touch} from '../../static/js/brush/shapes.js'

export const VINE = {width: 190, height: 340}
export function vine(seed = 5) {
  const random = createRandom(seed), strokes = []
  const put = (x, y, turn, list) => strokes.push(...place(list, x, y, {turn}))
  const OCHRE = {colour: [230, 174, 92], dark: [190, 132, 56]}, SAGE = {colour: [172, 152, 80], dark: [118, 104, 40]}
  // The main stalk, and what leaves it: two twigs from behind the large leaf,
  // and the stem of the other one.
  strokes.push(...stalk([...curve([13, 2], [4, 60], [16, 90], [26, 130]), ...curve([26, 130], [36, 180], [54, 200], [72, 236]).slice(1)], random, {broad: 1.5}))
  strokes.push(...stalk(curve([71, 234], [96, 262], [118, 270], [127, 322]), random, {broad: 1.9}))
  strokes.push(...stalk([...curve([63, 219], [47, 196], [38, 170], [50, 136], 24), ...curve([50, 136], [58, 112], [68, 88], [74, 62], 30).slice(1)], random, {broad: 1.5}))
  strokes.push(...stalk(curve([64, 134], [80, 94], [104, 74], [152, 50]), random, {broad: 1.5}))
  strokes.push(...stalk(curve([73, 238], [79, 252], [76, 264], [71, 283]), random, {broad: 1.5}))
  // Small leaves, each a touch or two of the brush.
  put(74, 63, -66, touch(24, random, OCHRE)); put(73, 65, -150, touch(22, random, {...OCHRE, pigment: .28})); put(71, 73, -28, touch(13, random, OCHRE))
  put(118, 68, -58, touch(15, random, SAGE)); put(120, 67, 10, touch(20, random, {...SAGE, pigment: .31}))
  put(134, 59, -62, touch(19, random, {...OCHRE, pigment: .31})); put(152, 50, -20, touch(13, random, OCHRE))
  put(86, 97, 4, touch(20, random, {...OCHRE, pigment: .31})); put(84, 99, -84, touch(11, random, OCHRE))
  put(24, 122, -66, touch(19, random, {...OCHRE, pigment: .3})); put(26, 129, -34, touch(20, random, {...OCHRE, pigment: .31})); put(26, 132, 148, touch(22, random, {...SAGE, pigment: .18}))
  put(44, 185, 165, touch(18, random, {...OCHRE, pigment: .29})); put(47, 190, 100, touch(12, random, OCHRE))
  // And the two that catch the eye.
  put(74, 137, 66, leaf(62, random))
  put(70, 285, 92, leaf(44, random, {lobes: 3, spread: 200}))
  return {seed, strokes}
}
