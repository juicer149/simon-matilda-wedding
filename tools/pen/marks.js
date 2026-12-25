// Every mark there is to try: its lines, how it is written with each nib where
// that is not the usual way, and the room it wants.
import * as shapes from './shapes.js'

export const MARKS = {
  ring: {label: 'Ring', lines: r => shapes.ring(146, 56, r), clear: [78, 24], room: [230, 130], text: 'Ja, gärna', size: 19, zoom: 2.6},
  long: {label: 'Ring, längre ord', lines: r => shapes.ring(222, 58, r), clear: [172, 24], room: [306, 132], text: 'Åker med partybussen', size: 19, zoom: 2.3},
  cross: {label: 'Kryss', lines: r => shapes.cross(27, r), flat: {nib: 3.3, angle: 20, catches: .8, splatter: .6}, pointed: {nib: 4.4, catches: .8, splatter: .6}, room: [92, 92], box: true, zoom: 6},
  tick: {label: 'Bock', lines: r => shapes.tick(27, r), flat: {nib: 3.5, angle: 30, catches: .7, splatter: .6}, pointed: {nib: 5.4, catches: .7, splatter: .6}, room: [92, 92], box: true, zoom: 6},
  underline: {label: 'Understrykning', lines: r => shapes.underline(104, r), flat: {nib: 3.8}, pointed: {nib: 5.4}, room: [170, 84], zoom: 4},
  heart: {label: 'Hjärta', lines: r => shapes.heart(58, r), flat: {nib: 4}, room: [130, 120], zoom: 3.4},
  flourish: {label: 'Snirkel', lines: r => shapes.flourish(190, r), flat: {nib: 4}, pointed: {nib: 5.4}, room: [270, 120], zoom: 2.4},
}
