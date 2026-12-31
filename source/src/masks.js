// Solder mask colors, as a board factory would offer them.
// field: page background. mask/trace: the board and its copper. silk: printing on it.
export const MASKS = {
  red: { label: 'Red', field: '#a30d1a', deep: '#7c0812', mask: '#b80f1f', trace: '#d62230', silk: '#fff6ee', ink: '#ffffff', soft: '#ffdcd6', key: '#ffffff', keyInk: '#7c0812' },
  blue: { label: 'Blue', field: '#0b3aa8', deep: '#082a7c', mask: '#0c3fbd', trace: '#2257dc', silk: '#f4f7ff', ink: '#ffffff', soft: '#d3e0ff', key: '#ffffff', keyInk: '#082a7c' },
  green: { label: 'Green', field: '#07593a', deep: '#043f29', mask: '#07633f', trace: '#0f8155', silk: '#f3fbf5', ink: '#ffffff', soft: '#cdeedd', key: '#ffffff', keyInk: '#043f29' },
  purple: { label: 'Purple', field: '#43207f', deep: '#30155f', mask: '#4a228f', trace: '#6335b3', silk: '#f8f3ff', ink: '#ffffff', soft: '#e2d5fb', key: '#ffffff', keyInk: '#30155f' },
  white: { label: 'White', field: '#e4e5e6', deep: '#d3d5d7', mask: '#e2e3e4', trace: '#f6f7f7', silk: '#1b1c1f', ink: '#141518', soft: '#3b3d42', key: '#141518', keyInk: '#ffffff' },
};
export const DEFAULT_MASK = 'red';
