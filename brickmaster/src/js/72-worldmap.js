// ---------- stage map (v3.12): a dotted world map, a pin per stage and a postcard of the chosen one ----------
// The campaign is a trip around the world: each stage is a real place (LAND_GEO). Flown legs light up in
// the colour of their zone, the next leg is a moving dashed line and the rest are faint. The map is wider
// than the screen and glides sideways to the chosen stage; tap near a pin or use the postcard's arrows.
// Past the 40-stage campaign the map shows the lap of 40 stages that holds the chosen one.
const WM = { W: 1000, H: 340, N: 74, S: -72 }; // map units, and the band of latitudes shown
const wmX = lon => (lon + 180) / 360 * WM.W, wmY = lat => (WM.N - lat) / (WM.N - WM.S) * WM.H;
// Rough coastlines as (lon, lat) polygons, only as fine as the dot grid (about 2° a dot); WATER cuts back out.
const WORLD = [
  [[-168, 66], [-162, 70], [-156, 71.3], [-140, 69.6], [-128, 70], [-115, 68.5], [-100, 68], [-95, 72], [-82, 73], [-80, 70], [-88, 64], [-94, 59], [-87, 55], [-82, 52.5], [-79, 55], [-77, 60], [-72, 62], [-65, 60], [-61, 56], [-56, 52], [-60, 47], [-66, 45], [-70, 43], [-74, 40.5], [-76, 38], [-76, 35], [-81, 31], [-80, 25.5], [-82, 27], [-84, 30], [-89, 30], [-94, 29.5], [-97.5, 27], [-97.5, 22], [-96, 19], [-91, 18.5], [-90.5, 21], [-87, 21.5], [-88, 16], [-84, 15.8], [-83.3, 11], [-81.5, 9], [-79, 9.5], [-77.5, 8], [-80, 7.5], [-83, 8.5], [-86, 11.5], [-88, 13.3], [-92, 14.5], [-95, 16], [-98, 16.5], [-102, 18], [-105.5, 20.5], [-106, 23], [-109, 26], [-112.5, 29.5], [-114.5, 31.5], [-117, 32.5], [-120.5, 34.5], [-122.5, 37.7], [-124, 40.5], [-124.5, 43], [-124, 46], [-124.7, 48.4], [-123, 49], [-127.5, 51], [-130, 54.5], [-133, 57.5], [-137, 59], [-141, 60], [-147, 60.8], [-152, 59], [-154, 57.5], [-158, 57], [-162, 55.5], [-158, 58.5], [-162, 60], [-165, 62.5], [-164.5, 64.5], [-166, 65.3]], // North America
  [[-80, 73], [-72, 71], [-62, 67], [-64, 63], [-72, 64], [-78, 64], [-82, 68], [-88, 70]], // Baffin
  [[-73, 78], [-60, 82], [-30, 83], [-20, 80], [-18, 75], [-22, 70], [-32, 68], [-40, 65], [-43, 60], [-48, 61], [-52, 64], [-54, 67], [-55, 71], [-60, 76], [-68, 77]], // Greenland
  [[-24, 64.8], [-22, 63.8], [-18, 63.4], [-14, 64.3], [-13.5, 65.3], [-15, 66.5], [-18, 66.2], [-22.5, 66.4], [-24, 65.5]], // Iceland
  [[-85, 21.9], [-82, 23.1], [-77, 22.3], [-74.2, 20.2], [-77.7, 19.9], [-80.5, 22], [-84.4, 21.8]], [[-74.5, 18.5], [-72.5, 19.9], [-69.2, 19.1], [-68.4, 18.6], [-71, 17.6], [-74.4, 18]], // Cuba, Hispaniola
  [[-160.5, 22.2], [-159.3, 22.3], [-157.6, 21.5], [-155.9, 20.9], [-154.8, 19.5], [-155.9, 18.9], [-156.1, 19.8], [-157.5, 21], [-159.8, 21.8]], // Hawaii
  [[-77.5, 8], [-75, 10.8], [-71.5, 12.4], [-68, 10.5], [-62, 10.7], [-60, 8.5], [-57, 6], [-52, 5], [-50, 1.5], [-48, -1], [-44, -2.5], [-39, -3.5], [-35, -5.5], [-35, -9], [-37.5, -12], [-39, -15], [-39.5, -19], [-41, -22], [-44, -23], [-48, -25.5], [-48.5, -28], [-51, -31], [-53, -33.7], [-55, -35], [-57.5, -36], [-57, -38.5], [-62, -39], [-62.5, -41], [-65, -42.5], [-65, -45], [-67.5, -46.5], [-66, -48], [-68.5, -50.5], [-68.5, -52.5], [-68, -55], [-71, -55], [-74, -52.5], [-75.5, -48], [-74, -44], [-73.5, -40], [-73.5, -37], [-71.5, -32], [-71.3, -28], [-70.5, -24], [-70.2, -18.5], [-72, -17], [-75.5, -15], [-77, -12], [-79, -8], [-81.2, -5.5], [-80, -2], [-81, -0.5], [-80, 1], [-78.8, 1.8], [-77.5, 4], [-77.4, 6.5]], // South America
  [[-9.5, 37], [-9, 39], [-9.3, 43], [-8, 43.7], [-2, 43.4], [-1.3, 44.5], [-1.2, 46], [-2.5, 47.3], [-4.7, 48], [-1.5, 48.7], [1.5, 50], [3, 51.2], [4.5, 52.8], [7, 53.5], [8.7, 53.9], [8.5, 55], [8.2, 56.6], [10.5, 57.6], [10.6, 56], [12.5, 55.5], [11, 54], [13.5, 54.3], [18, 54.8], [21, 55.5], [21, 57.5], [23.5, 59], [28, 59.5], [30, 60], [30, 62], [34, 64.5], [37, 66], [41, 66.5], [44, 68.5], [60, 69], [60, 52], [48, 47], [40, 47], [38, 47], [35, 45.3], [33, 44.5], [30.5, 46.5], [29.7, 45.2], [28.5, 43.5], [28, 41.8], [29, 41], [26.2, 40.5], [26, 40.8], [22.8, 40.5], [24, 38], [22.5, 36.5], [21.6, 37.5], [21, 39], [19.5, 40], [19.4, 41.8], [16, 43.3], [13.7, 45.2], [12.3, 45.4], [12.5, 44], [14, 42], [16, 41.3], [18.5, 40.2], [16.5, 39.5], [16, 38], [15.7, 40], [14, 40.8], [12, 42], [10.5, 43], [9, 44.4], [7.5, 43.8], [5, 43.3], [3.2, 43], [3, 42], [0.8, 41], [-0.3, 39.5], [0, 38.7], [-0.7, 37.6], [-2, 36.7], [-4.5, 36.6], [-5.6, 36], [-6.3, 36.8], [-7.5, 37.1], [-8.9, 37]], // Europe
  [[5, 58], [5, 62], [8, 63.5], [12, 65.5], [14, 67.8], [17, 69], [20, 70], [25, 71], [28, 71], [31, 70], [30, 69], [28, 68.5], [26, 65.8], [22, 65.5], [21, 64], [18, 62.5], [17.5, 61], [19, 59.8], [18, 59], [16.5, 57], [16, 56], [13, 55.5], [12.5, 56.5], [11, 58.5], [8, 58], [6, 58]], // Scandinavia
  [[22, 60], [25, 60.3], [28.5, 60.7], [30, 61.5], [30, 64], [29.5, 66.5], [30, 69], [28, 70], [26, 65.8], [24.5, 64.8], [21.5, 63], [21.5, 61]], // Finland
  [[-5.7, 50], [1.4, 51.2], [1.7, 52.7], [0, 53.5], [-1.5, 55], [-2, 57], [-3.5, 58.6], [-5, 58.6], [-6, 57], [-5.5, 55.5], [-3.2, 54.5], [-4.5, 53.2], [-3, 51.6], [-5.2, 51.7]], [[-10, 51.5], [-6, 52], [-6, 54], [-7.5, 55.3], [-10, 54.2]], // Britain, Ireland
  [[12.4, 38], [15.6, 38.3], [15.1, 36.7], [12.5, 37.6]], [[8.4, 39], [9.6, 39.1], [9.8, 41], [8.2, 41]], // Sicily, Sardinia
  [[-17.1, 14.7], [-16.7, 13], [-15.5, 11], [-13.3, 9], [-11.5, 6.9], [-7.5, 4.4], [-4, 5.2], [-1, 5], [2, 6.3], [4.5, 6.3], [6.5, 4.3], [8.5, 4.5], [9.6, 3.8], [9.8, 2], [9.3, 0], [8.8, -1], [11.8, -4.6], [13.4, -8.8], [12.4, -13.7], [11.8, -17.8], [14.5, -22.9], [15.2, -26.6], [16.5, -28.6], [18.2, -31.8], [18.4, -34.2], [20, -34.8], [22.5, -34], [25.6, -34], [28, -33], [30.5, -31], [32.5, -28.5], [32.8, -26], [35.5, -24], [35.4, -21.5], [34.8, -19.8], [36.8, -17.8], [40.5, -15], [40.6, -11], [39.3, -8], [39.5, -5], [41.5, -1.8], [43.5, 0.9], [46.5, 3.5], [48.6, 6.5], [51.2, 11.5], [48.5, 11.3], [44.5, 10.5], [43.3, 11.8], [42.5, 13], [40.2, 15.6], [38.5, 18], [37.3, 21], [35.5, 24], [34, 27], [32.6, 29.9], [32.3, 31.3], [29, 30.9], [25, 31.6], [20, 32], [19, 30.3], [15.5, 31.5], [11.5, 33], [10.2, 34.5], [11, 37], [9.8, 37.3], [8.6, 36.9], [3, 36.8], [-1, 35.4], [-2, 35.2], [-5.3, 35.9], [-6.2, 35.8], [-6.8, 34], [-9.6, 30.5], [-9.8, 29.3], [-13.2, 27.7], [-14.5, 26], [-16, 23.8], [-17, 21], [-16.3, 19.5], [-16.5, 16.5]], // Africa
  [[32.6, 29.9], [34.3, 27.7], [35, 29.5], [34.2, 31.3], [32.3, 31.3]], // Sinai
  [[49.3, -12], [50.5, -15.5], [49.4, -17.5], [48, -21.5], [47, -25], [45.2, -25.6], [43.7, -23.5], [43.4, -21.4], [44.4, -19.8], [44, -17], [46.2, -15.8], [48.5, -13.4]], // Madagascar
  [[44, 68.5], [50, 68], [54, 69], [60, 69.5], [66, 69], [68, 72.5], [72, 72.5], [75, 72], [80, 73.5], [87, 74], [95, 76], [105, 77.5], [112, 74], [120, 73], [130, 71], [140, 72.5], [150, 71], [160, 70], [170, 70], [180, 69], [180, 65], [178, 64.5], [175, 62.5], [170, 60], [163, 60], [162, 57.5], [163, 56], [160.5, 54], [158, 52], [156.5, 51], [155.5, 55], [156, 57.8], [153, 59], [148, 59.3], [143, 59.3], [141, 58.5], [137, 54.5], [140.5, 53.5], [141.3, 52], [140.5, 48.5], [138, 46], [135, 43.5], [132, 43], [130.7, 42.3], [129.7, 41], [129.4, 38], [129.4, 35.5], [128.5, 35], [126.5, 34.4], [126.4, 36.5], [126.6, 37.7], [125.3, 37.9], [124.8, 39.6], [122.3, 40.5], [121.2, 40.9], [121.7, 39], [119, 39.2], [117.7, 38.6], [118.8, 37.5], [119.5, 37.1], [121, 37.7], [122.5, 37.2], [120.5, 36], [119.2, 34.8], [120.5, 33.5], [121.9, 31.7], [121.9, 30.8], [121.9, 29.5], [121.4, 28], [120.3, 26.7], [119.5, 25.3], [118, 24.4], [116.5, 23], [114.2, 22.3], [113, 21.9], [110.5, 21.2], [110.2, 20.3], [109.7, 21.5], [108, 21.6], [106.7, 20.8], [105.8, 19], [106.6, 17.5], [108.3, 15.4], [109.3, 13], [109, 11.4], [107, 10.4], [105, 8.7], [104.8, 10.5], [103, 10.6], [102.3, 12.2], [100.9, 12.7], [100.1, 13.5], [99.2, 10.4], [100.2, 8.4], [100.4, 6.9], [101.3, 6.9], [102.2, 6.2], [103.4, 4.9], [103.5, 2.7], [104.2, 1.4], [103.5, 1.3], [101.4, 2.8], [100.4, 4.5], [100.3, 6.4], [98.3, 8], [98.6, 10.2], [98.6, 13.5], [97.8, 16.4], [96.4, 16.8], [94.5, 16], [94.3, 18.8], [92.4, 20.6], [91.8, 22.3], [90.4, 22], [88.2, 21.6], [86.9, 21], [85, 19.5], [82.3, 16.6], [80.2, 15.5], [80.3, 13], [79.8, 10.3], [78.2, 8.9], [77.5, 8.1], [76.5, 8.9], [75.7, 11.4], [74.5, 14.6], [73.4, 16.5], [72.8, 19], [72.8, 21], [70.4, 20.9], [68.9, 22.3], [70.2, 22.8], [68.8, 23.8], [67.4, 23.9], [66.5, 25.4], [64.5, 25.2], [61.6, 25.2], [57.3, 25.8], [56.4, 27.1], [54.7, 26.5], [52, 27.8], [50.3, 29.8], [48.6, 30], [47.9, 29.7], [48.4, 28.5], [49.6, 27], [50.2, 26.2], [50.9, 25], [51.6, 25.8], [51.6, 24.4], [54, 24.1], [55.4, 25.3], [56.3, 26.4], [56.4, 24.9], [57.4, 23.9], [58.7, 23.6], [59.8, 22.5], [58.5, 20.4], [57.7, 19.1], [55.3, 17.4], [52.2, 15.9], [49.5, 14.6], [45, 12.8], [43.5, 12.7], [42.7, 15.7], [42.7, 16.9], [41.2, 19], [39.1, 21.4], [38.5, 23.6], [37.2, 25], [35.6, 27.4], [34.6, 28.1], [35, 29.5], [34.2, 31.3], [34.9, 32.8], [35.5, 34], [35.9, 35.5], [36.2, 36.6], [34.6, 36.8], [32.5, 36.1], [30.5, 36.3], [29, 36.7], [27.3, 37.4], [26.3, 38.3], [26.7, 39.4], [26.2, 40.1], [27.3, 40.4], [29, 41], [31.2, 41.1], [33.5, 42], [36, 41.7], [38.4, 40.9], [41.5, 41.5], [41.7, 42.7], [39.9, 43.4], [38.2, 44.4], [37.3, 45.3], [40, 47], [44, 55]], // Asia
  [[130.9, 34], [132.5, 35.4], [135.3, 35.6], [136.8, 37.2], [138.5, 37.9], [140, 39.8], [140, 41.4], [141.5, 41.4], [142, 39.5], [141, 38], [140.8, 36], [140, 35], [139.5, 34.9], [138.8, 34.6], [137, 34.6], [135.5, 33.5], [134.5, 34], [132.5, 34], [131, 33.9]], // Honshu
  [[129.7, 33.2], [131.9, 33.9], [131.6, 31.4], [130.2, 31.2], [129.8, 32.7]], [[140, 41.5], [141.5, 42.6], [143.3, 42], [145.8, 43.3], [145, 44.3], [141.8, 45.4], [141.4, 43.5], [140, 42.5]], // Kyushu, Hokkaido
  [[142, 46], [143.5, 46.5], [143, 49], [144.5, 49], [143, 53], [142.5, 54.3], [141.8, 52], [142.1, 48]], // Sakhalin
  [[120.1, 23], [121, 25.2], [122, 25], [121.5, 23], [120.8, 22]], [[108.6, 19.2], [110.5, 20.1], [111, 19.6], [110, 18.3], [108.7, 18.5]], // Taiwan, Hainan
  [[79.8, 6.2], [79.9, 9.6], [81.4, 8.5], [81.9, 7], [81.3, 6.2], [80.2, 5.9]], // Sri Lanka
  [[120, 16], [120.5, 18.5], [122.3, 18.5], [122.2, 16.3], [121.5, 15.3], [122, 14], [124, 12.8], [124.1, 12.5], [121, 13.5], [120.6, 14.2], [120, 14.8]], [[122, 11.8], [123.5, 10], [125, 11.2], [124.3, 12.3], [122.5, 12.3]], [[122, 7], [125, 9.8], [126.5, 8], [126, 6.3], [125.3, 5.6], [124, 7.4], [122.2, 6.9]], // Philippines
  [[95.3, 5.6], [97.5, 5.2], [100.4, 2.2], [104, -1], [106, -3], [105.8, -5.8], [104.5, -5.9], [102.3, -4], [100.3, -1], [98.6, 1.7], [95.5, 4.5]], // Sumatra
  [[105.2, -6.8], [106, -6], [108.3, -6.3], [110.4, -6.9], [112.7, -6.9], [114.5, -7.7], [114.4, -8.7], [111, -8.2], [108.5, -7.8], [106.4, -7.4]], // Java
  [[114.5, -8.2], [115.7, -8.4], [116.3, -8.9], [119, -8.7], [121, -8.5], [123, -8.3], [124.5, -9.2], [123.5, -10.4], [121, -10], [118, -9], [115.2, -8.85], [114.4, -8.6]], // Bali and the Lesser Sundas
  [[109, 1.5], [109.6, 2], [111.3, 2.6], [113, 3.2], [115.5, 5.3], [117.2, 6.9], [119.2, 5.3], [118.2, 4.4], [117.6, 3.5], [118, 1], [117, -1], [116.5, -3.6], [114.5, -4], [111.8, -3.3], [110.2, -2.9], [110, -1], [109, 0]], // Borneo
  [[119.4, -5.5], [120.4, -5.5], [120.3, -3], [121.5, -4.6], [122.8, -4.8], [121.3, -1.5], [123.3, -0.9], [121, 0.6], [124.5, 1], [125, 1.5], [120, 1], [119.7, -0.5], [118.8, -2.6]], // Sulawesi
  [[131, -1.3], [134, -1], [138, -1.6], [141, -2.6], [145.7, -4.5], [147.8, -6], [147.5, -8], [150, -10.5], [146, -8.5], [143.7, -8.4], [142.5, -9.3], [141, -9.1], [139, -8.1], [138.3, -8.4], [137.6, -5.3], [135.2, -4.4], [132.4, -4], [132, -2.8]], // New Guinea
  [[113.4, -22], [114.2, -26.2], [115, -30], [115, -34], [118, -35], [121, -33.8], [124, -33], [127, -32.3], [131, -31.5], [134, -32.6], [135.8, -34.8], [137.8, -32.7], [137.5, -35], [139.5, -35.7], [140.6, -38], [144, -38.3], [146.3, -39], [148, -37.8], [150, -37.4], [151, -34], [152.5, -32], [153.6, -28.5], [153, -25.3], [150.8, -22.6], [149, -20.3], [146.3, -19], [145.4, -16], [143.5, -14], [142.5, -10.8], [141.6, -12.8], [141.5, -15.5], [140.5, -17.6], [139, -17.3], [136.7, -15.8], [135.5, -14.9], [136.8, -12.2], [133, -11.2], [131.2, -12.2], [130, -13.3], [129.5, -14.9], [127, -13.8], [125.3, -14.6], [123.6, -16.3], [122.2, -18], [121.1, -19.4], [118.8, -20.3], [116.7, -20.6], [114.6, -21.8]], // Australia
  [[144.6, -40.7], [148.3, -40.9], [148, -43.2], [146, -43.6], [145.2, -42.2]], // Tasmania
  [[172.7, -34.4], [174.5, -35.8], [175.9, -37.3], [178.5, -37.7], [177.9, -39.2], [176.9, -39.7], [175.3, -41.6], [174.6, -41.3], [175.2, -40], [173.8, -39.2], [174.6, -38], [174.4, -36.7]], // New Zealand
  [[172.7, -40.5], [174.3, -41.7], [173.2, -43], [171.2, -44.5], [170.6, -45.9], [169.2, -46.7], [166.5, -46.1], [166.8, -45.2], [168.4, -44], [170.8, -42.7], [172.1, -41.4]],
  [[-180, -77], [-160, -77], [-150, -76], [-140, -75], [-120, -74], [-100, -73], [-80, -73], [-75, -70], [-68, -67], [-62, -64.5], [-57, -63.3], [-58, -64.5], [-62, -66.5], [-65, -69], [-62, -72], [-60, -75], [-40, -78], [-20, -74], [0, -70], [20, -70], [40, -69], [60, -67], [80, -67], [100, -66], [120, -66.5], [140, -66.5], [160, -70], [170, -72], [180, -75], [180, -90], [-180, -90]], // Antarctica
];
const WATER = [[[47, 44.5], [49, 46.5], [53, 47], [53.5, 45], [51, 44.5], [52.5, 41.5], [54, 40.5], [53.8, 37.3], [51, 36.7], [49, 37.6], [49.5, 40.2], [47.5, 42.5]]]; // Caspian
// The land as one path of dots on a staggered grid (round caps on zero-length strokes), built once:
// each row of dots is filled between the crossings of that latitude with the coastlines (scanline).
let wmDotPath = '';
function wmDots() {
  if (wmDotPath) return wmDotPath;
  const spans = (A, lat) => { const out = [];
    for (const P of A) { const xs = [];
      for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > lat) !== (yj > lat)) xs.push((xj - xi) * (lat - yi) / (yj - yi) + xi); }
      xs.sort((a, b) => a - b); for (let k = 0; k + 1 < xs.length; k += 2) out.push([xs[k], xs[k + 1]]); }
    return out; };
  const inS = (S, x) => S.some(([a, b]) => x > a && x < b);
  const st = 6, out = [];
  for (let r = 0, y = 2.5; y < WM.H; r++, y += st * 0.87) {
    const lat = WM.N - y / WM.H * (WM.N - WM.S), land = spans(WORLD, lat), water = spans(WATER, lat);
    if (!land.length) continue;
    for (let x = r % 2 ? st : st / 2; x < WM.W; x += st) { const lon = x / WM.W * 360 - 180; if (inS(land, lon) && !inS(water, lon)) out.push(`M${x} ${y.toFixed(1)}h0`); }
  }
  return (wmDotPath = out.join(''));
}
// Pins of one lap (40 stages from s0): their true spots, nudged apart so none overlap at this zoom
// (gap in map units); a pin that had to move keeps a short leader line to its true spot.
let wmPinCache = null;
function wmPins(s0, gap) {
  const key = s0 + ':' + gap.toFixed(2);
  if (wmPinCache && wmPinCache.key === key) return wmPinCache.P;
  const P = [];
  for (let i = 0; i < MAIN_STAGES; i++) {
    const [la, lo] = LAND_GEO[landOf(s0 + i).R.key] || [0, 0];
    P.push({ s: s0 + i, ax: wmX(lo), ay: wmY(la), x: wmX(lo), y: wmY(la) });
  }
  for (let it = 0; it < 160; it++) {
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
      const a = P[i], b = P[j]; let dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      if (d >= gap) continue;
      if (d < 0.01) { dx = 0.8; dy = 0.6; d = 1; }
      const m = (gap - d) / 2 / d; a.x -= dx * m; a.y -= dy * m; b.x += dx * m; b.y += dy * m;
    }
    for (const p of P) { p.x = clamp(p.x + (p.ax - p.x) * 0.05, 6, WM.W - 6); p.y = clamp(p.y + (p.ay - p.y) * 0.05, 6, WM.H - 6); }
  }
  wmPinCache = { key, P };
  return P;
}
const stageOpen = s => s * LEVELS_PER_STAGE <= SAVE.unlocked;
const stageDone = s => (s + 1) * LEVELS_PER_STAGE <= SAVE.unlocked;
const stageCol = s => zoneOf(s).pals[0][0];
// how far ahead the map lets you look: the whole campaign, and past it two stages beyond where you are
const lastMapStage = () => Math.max(MAIN_STAGES - 1, Math.floor(SAVE.unlocked / LEVELS_PER_STAGE) + 2);
let wmShown = null; // { s0, k, P } of the map on screen, for taps
function renderWorld(sel, smooth) {
  const box = $('mapWorld'), inner = $('mapInner');
  const h = box.clientHeight || 300, k = h / WM.H, s0 = Math.floor(sel / MAIN_STAGES) * MAIN_STAGES;
  const P = wmPins(s0, 17 * scale / k), px = v => (v / WM.W * 100).toFixed(3) + '%', py = v => (v / WM.H * 100).toFixed(3) + '%';
  const sw = w => (w * scale).toFixed(2); // stroke widths in CSS px (they don't scale with the map)
  let routes = '', leads = '', pins = '';
  // a leg bows north like a flight path; a leg across more than half the world goes round the back
  const arc = (a, b) => { const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, d = Math.hypot(b.x - a.x, b.y - a.y);
    return `M${a.x.toFixed(1)} ${a.y.toFixed(1)}Q${mx.toFixed(1)} ${(my - Math.min(d * 0.22, 46)).toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`; };
  for (let i = 0; i + 1 < P.length; i++) {
    // flown legs stay faint except the one into the chosen stage; the next leg to fly is a moving dashed line
    const a = P[i], b = P[i + 1], s = b.s, cls = stageOpen(s) ? (s === sel || (sel === a.s && !stageOpen(sel + 1)) ? 'fl hi' : 'fl') : stageOpen(a.s) ? 'nx' : 'fu';
    let d;
    if (Math.abs(b.x - a.x) <= WM.W / 2) d = arc(a, b);
    else { const sh = b.x > a.x ? -WM.W : WM.W; d = arc(a, { x: b.x + sh, y: b.y }) + arc({ x: a.x - sh, y: a.y }, b); }
    routes += `<path class="${cls}" d="${d}" style="--pc:${stageCol(s)}" stroke-width="${sw(cls === 'fl hi' ? 1.8 : 1.2)}"/>`;
  }
  for (const p of P) {
    if (Math.hypot(p.x - p.ax, p.y - p.ay) > 2.5 / k * scale) leads += `<path d="M${p.ax.toFixed(1)} ${p.ay.toFixed(1)}L${p.x.toFixed(1)} ${p.y.toFixed(1)}"/><circle cx="${p.ax.toFixed(1)}" cy="${p.ay.toFixed(1)}" r="${(1.3 * scale / k).toFixed(2)}"/>`;
    const st = stageDone(p.s) ? 'done' : stageOpen(p.s) ? 'cur' : 'lock';
    pins += `<i class="wpin ${st}${p.s === sel ? ' sel' : ''}" style="left:${px(p.x)};top:${py(p.y)};--pc:${stageCol(p.s)}"></i>`;
  }
  const cp = P[sel - s0], R = landOf(sel).R, right = cp.x < WM.W * 0.8;
  const call = `<div class="wcall${right ? '' : ' left'}" style="left:${px(cp.x)};top:${py(cp.y)};--pc:${stageCol(sel)}"><b>${R.place}</b><small>STAGE ${sel + 1}${stageAll(sel) ? ' · ALL-OUT' : ''}${stageOpen(sel) && !stageDone(sel) ? ' · NOW' : ''}</small></div>`;
  // the land and grid only change with the zoom; the routes, pins and label are redrawn on every pick
  inner.style.width = (WM.W * k).toFixed(1) + 'px';
  box.style.setProperty('--wa', stageCol(sel));
  if (inner.dataset.k !== k.toFixed(3)) {
    inner.dataset.k = k.toFixed(3);
    inner.innerHTML = `<svg class="wbase" viewBox="0 0 ${WM.W} ${WM.H}" preserveAspectRatio="none" aria-hidden="true">`
      + `<g class="wgrat">${[60, 30, 0, -30, -60].map(la => `<path d="M0 ${wmY(la).toFixed(1)}H${WM.W}"/>`).join('')}${[-120, -60, 0, 60, 120].map(lo => `<path d="M${wmX(lo)} 0V${WM.H}"/>`).join('')}</g>`
      + `<path class="wland" d="${wmDots()}"/></svg><div class="wdyn"></div>`;
  }
  inner.lastChild.innerHTML = `<svg viewBox="0 0 ${WM.W} ${WM.H}" preserveAspectRatio="none" aria-hidden="true"><g class="wroute">${routes}</g><g class="wlead" stroke-width="${sw(0.8)}">${leads}</g></svg>${pins}${call}`;
  wmShown = { s0, P, h };
  const cx = cp.x * k - box.clientWidth / 2;
  if (smooth && box.scrollTo) box.scrollTo({ left: cx, behavior: 'smooth' }); else box.scrollLeft = cx;
}
// a tap picks the nearest pin within reach
function mapTap(e) {
  if (!wmShown) return;
  const r = $('mapInner').getBoundingClientRect(), k = r.width / WM.W, x = e.clientX - r.left, y = e.clientY - r.top;
  let best = null, bd = 30 * scale;
  for (const p of wmShown.P) { const d = Math.hypot(p.x * k - x, p.y * k - y); if (d < bd) { bd = d; best = p; } }
  if (best) pickStage(best.s);
}
// Choosing a stage selects its most useful level: where you are, else the first one short of 3 stars.
function pickStage(s) {
  s = Math.max(0, s);
  const g0 = s * LEVELS_PER_STAGE;
  let g = g0;
  if (SAVE.unlocked >= g0 && SAVE.unlocked < g0 + LEVELS_PER_STAGE) g = SAVE.unlocked;
  else if (stageDone(s)) { g = g0 + LEVELS_PER_STAGE - 1; for (let l = 0; l < LEVELS_PER_STAGE; l++) if ((SAVE.stars[g0 + l] || 0) < 3) { g = g0 + l; break; } }
  if (s > lastMapStage() || Math.floor(mapSel / LEVELS_PER_STAGE) === s) return;
  mapSel = g; sfx.pick(); renderMap(true);
}
// The postcard: a wide crop of the place's scene (around its landmark), name, rule, stars and the 5 levels.
// The crop is drawn to a canvas that is shown at once; a JPEG of it is made off the main thread
// (toBlob) and kept, so a stage seen before costs nothing and the canvases don't pile up in memory.
const cardCache = {}, CARD_BAND = 172; // field units of the scene shown (the card picture is 372x148)
// Where the postcard looks: the band with the most of the place's neon lines (its landmark, skyline,
// hills, and above all its landmark), counting the part under the title less. A recipe can set cardY (0..1).
const focusCache = {};
function cardFocus(Ld) {
  const R = Ld.R;
  if (R.cardY != null) return R.cardY * H;
  if (focusCache[Ld.key] != null) return focusCache[Ld.key];
  const q = 4, c = document.createElement('canvas'); c.width = Math.round(W / q); c.height = Math.round(H / q);
  const rows = new Float32Array(c.height), g = c.getContext('2d');
  const add = (paint, wt) => { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.scale(1 / q, 1 / q); paint(g);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    for (let y = 0; y < c.height; y++) { let e = 0; for (let i = y * c.width * 4, n = i + c.width * 4; i < n; i += 4) e += (d[i] + d[i + 1] + d[i + 2]) * d[i + 3]; rows[y] += e * wt; } };
  add(g => neonStatic(g, R, Ld.pal), 1);
  const marks = (R.extras || []).filter(e => e.k === 'mark'); // the landmark counts most: it is the postcard
  if (marks.length) add(g => { for (const e of marks) extraPaint(g, e, Ld.pal); }, 5);
  const V = Math.round(CARD_BAND / q); let best = -1, by = 0;
  for (let y = Math.round(TOP / q); y + V <= c.height; y++) { let e = 0; for (let k = 0; k < V; k++) e += rows[y + k] * (k < V * 0.66 ? 1 : 0.45); if (e > best) { best = e; by = y; } }
  return (focusCache[Ld.key] = (by + V / 2) * q);
}
function landCard(s, fy) { // fy: a test override of the focus (0..1), not cached
  const Ld = landOf(s), R = Ld.R;
  if (fy == null && cardCache[Ld.key]) return cardCache[Ld.key];
  const f = clamp(scale * dpr, 1.5, 2.5), bh = CARD_BAND, y0 = clamp((fy != null ? fy * H : cardFocus(Ld)) - bh / 2, 0, H - bh);
  const c = document.createElement('canvas'); c.width = Math.round(W * f); c.height = Math.round(bh * f);
  const g = c.getContext('2d'); g.fillStyle = '#04050a'; g.fillRect(0, 0, c.width, c.height);
  g.setTransform(f, 0, 0, f, 0, -y0 * f);
  sceneSky(g, R, Ld.pal, Ld.Z); sceneHero(g, R, Ld.pal, Ld.Z, 0, 0); sceneShapes(g, R, Ld.pal); sceneFront(g, R, Ld.pal, Ld.Z, 0, 0);
  const edge = document.createElement('canvas'); edge.width = c.width; edge.height = c.height;
  const eg = edge.getContext('2d'); eg.setTransform(f, 0, 0, f, 0, -y0 * f); neonStatic(eg, R, Ld.pal);
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.8; g.drawImage(edge, 0, 0);
  if (fy != null) return c;
  cardCache[Ld.key] = c;
  if (c.toBlob && window.URL) c.toBlob(b => { if (b) cardCache[Ld.key] = URL.createObjectURL(b); }, 'image/jpeg', 0.86);
  return c;
}
function cardPic(s) {
  const pic = landCard(s);
  if (typeof pic !== 'string') return pic;
  const im = new Image(); im.alt = ''; im.src = pic; return im;
}
const LOCK_SVG = '<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
function renderCard(s) {
  const Ld = landOf(s), R = Ld.R, Z = Ld.Z, G = { text: stageText(s) }, open = stageOpen(s), card = $('mapCard');
  let got = 0;
  for (let l = 0; l < LEVELS_PER_STAGE; l++) got += SAVE.stars[s * LEVELS_PER_STAGE + l] || 0;
  card.className = 'pcard' + (open ? '' : ' locked');
  card.style.cssText = `--wa:${Z.pals[0][0]};--wb:${Z.pals[0][1]}`;
  let nodes = '';
  for (let l = 0; l < LEVELS_PER_STAGE; l++) {
    const lv = levelInfo(s * LEVELS_PER_STAGE + l), lock = lv.g > SAVE.unlocked, stars = SAVE.stars[lv.g] || 0;
    nodes += (l ? '<i class="ln"></i>' : '') + `<button type="button" class="lvn${lock ? ' lock' : ''}${lv.g === SAVE.unlocked && !lock ? ' cur' : ''}${lv.g === mapSel ? ' sel' : ''}${lv.stageBoss ? ' boss' : ''}${lv.trick ? ' trick' : ''}" data-g="${lv.g}">`
      + `<span class="dot">${lock ? LOCK_SVG : lv.id}</span><span class="st">${[0, 1, 2].map(k => `<i class="${k < stars ? 'on' : ''}">★</i>`).join('')}</span></button>`;
  }
  card.innerHTML = `<div class="pimg"><span class="stamp${stageAll(s) ? ' hard' : ''}">STAGE ${s + 1}${stageAll(s) ? ' · ALL-OUT' : ''}</span><span class="cty">${R.place}</span>`
    + `<button type="button" class="pnav prev" aria-label="${L('이전 스테이지', 'Previous stage')}"${s > 0 ? '' : ' disabled'}>‹</button><button type="button" class="pnav next" aria-label="${L('다음 스테이지', 'Next stage')}"${s < lastMapStage() ? '' : ' disabled'}>›</button>`
    + `${open ? '' : `<span class="plock">${LOCK_SVG}</span>`}</div>`
    + `<div class="ptxt"><b>${Ld.name}</b><small><em>${Z.title}</em> · ${G.text}</small><span class="pst">★ ${got}/${LEVELS_PER_STAGE * 3}</span></div>`
    + `<div class="plv">${nodes}</div>`;
  card.querySelector('.pimg').prepend(cardPic(s));
  card.querySelector('.prev').onclick = () => pickStage(s - 1);
  card.querySelector('.next').onclick = () => pickStage(s + 1);
  for (const b of card.querySelectorAll('.lvn')) b.onclick = () => { mapSel = +b.dataset.g; sfx.pick(); renderMap(); };
}
function renderMap(smooth) {
  $('mapInfo').textContent = `${L('보유 골드', 'Gold')} ${fmtGold(SAVE.gold)}`;
  renderStarStrip();
  const lv = levelInfo(mapSel), lock = lv.g > SAVE.unlocked, first = !(SAVE.stars[lv.g] > 0);
  applyTheme(lv.land);
  const turns = lv.stageBoss ? BAL.stageBossTurns : BAL.bossTurns;
  const skTxt = sk => sk.length ? ' ' + sk.map(k => `<span style="color:${BOSS_SKILLS[k].col}">${BOSS_SKILLS[k].name}</span>`).join('+') : ''; // v3.30 boss skills
  $('mapSelInfo').innerHTML = `<b>LEVEL ${lv.id}</b> · ${lv.trick ? L(`트릭샷 · 금고 속 보스를 샷 ${TRICK_SHOTS}번 안에`, `Trick shot · crack the vault in ${TRICK_SHOTS} shots`) : lv.bossList.map((r, i) => `${r === 'main' ? L('메인 보스', 'Main boss') : r === 'stage' ? L('스테이지 보스', 'Stage boss') : L('보스', 'Boss')}${skTxt(lv.bossSkills[i])}${L(`(${turns[i]}턴 무렵)`, ` (~turn ${turns[i]})`)}`).join(' → ')}<br>`
    + `${L('벽돌 체력', 'Brick HP')} ×${fmtMul(lv.hpMul)} · ${L('내 화력', 'Your power')} ×${fmtMul(dmgMult(SAVE.meta.power))} · ${first ? L('첫 클리어 보상', 'First clear') : L('클리어 보상', 'Clear reward')} ${fmtGold(clearBonus(lv, first) * lv.gold)}`;
  $('mapPlay').disabled = lock;
  $('mapPlay').textContent = lock ? 'LOCKED' : `PLAY ${lv.id}`;
  renderCard(lv.s); // the card and the text first: the map takes the height they leave
  renderWorld(lv.s, smooth);
}
// ---------- all stages at once (the map's list button) ----------
// Every stage of the campaign (and past it, up to two stages beyond yours) as small tiles grouped by
// zone: a crop of the place, its number and name, stars, a bar of the levels cleared, NOW or a lock.
// Tapping one picks it on the map. The pictures are drawn a few at a time after the list opens.
const landShort = s => { const n = LAND_SHORT[landOf(s).R.key]; return n ? L(n[0], n[1]) : landOf(s).name; };
const tileCache = {};
function landTile(s) {
  const Ld = landOf(s), R = Ld.R;
  if (tileCache[Ld.key]) return tileCache[Ld.key];
  const tw = 164, th = 138; // field units shown, about the tile's shape
  const mk = (R.extras || []).filter(e => e.k === 'mark').sort((a, b) => (b.s || 1) - (a.s || 1))[0];
  const x0 = clamp((mk ? mk.x * W : W / 2) - tw / 2, 0, W - tw), y0 = clamp(cardFocus(Ld) - th * 0.56, 0, H - th);
  const f = clamp(76 * scale * dpr / tw, 0.5, 1.6);
  const c = document.createElement('canvas'); c.width = Math.round(tw * f); c.height = Math.round(th * f);
  const g = c.getContext('2d'); g.fillStyle = '#04050a'; g.fillRect(0, 0, c.width, c.height);
  g.setTransform(f, 0, 0, f, -x0 * f, -y0 * f);
  sceneSky(g, R, Ld.pal, Ld.Z); sceneHero(g, R, Ld.pal, Ld.Z, 0, 0); sceneShapes(g, R, Ld.pal); sceneFront(g, R, Ld.pal, Ld.Z, 0, 0);
  const edge = document.createElement('canvas'); edge.width = c.width; edge.height = c.height;
  const eg = edge.getContext('2d'); eg.setTransform(f, 0, 0, f, -x0 * f, -y0 * f); neonStatic(eg, R, Ld.pal);
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.8; g.drawImage(edge, 0, 0);
  return (tileCache[Ld.key] = c.toDataURL('image/jpeg', 0.82));
}
let slJob = 0;
function openStageList() {
  const last = lastMapStage(), selS = Math.floor(mapSel / LEVELS_PER_STAGE);
  let html = '', done = 0, stars = 0;
  for (let s = 0; s <= last; s++) {
    if (s % STAGES_PER_ZONE === 0) {
      const Z = zoneOf(s); let zs = 0;
      for (let g = s * LEVELS_PER_STAGE; g < (s + STAGES_PER_ZONE) * LEVELS_PER_STAGE; g++) zs += SAVE.stars[g] || 0;
      html += (s ? '</div>' : '') + `<div class="slz" style="--wa:${Z.pals[0][0]}"><b>ZONE ${Z.n + 1} · ${Z.title}</b><span>${LANG === 'ko' ? Z.ko : ''}</span><em>★ ${zs}/${STAGES_PER_ZONE * LEVELS_PER_STAGE * 3}</em></div><div class="slrow">`;
    }
    let got = 0, cleared = 0;
    for (let l = 0; l < LEVELS_PER_STAGE; l++) { const g = s * LEVELS_PER_STAGE + l; got += SAVE.stars[g] || 0; if (g < SAVE.unlocked) cleared++; }
    if (s < MAIN_STAGES) { stars += got; if (stageDone(s)) done++; }
    const st = stageDone(s) ? 'done' : stageOpen(s) ? 'cur' : 'lock';
    const badge = st === 'done' ? `<em>★${got}</em>` : st === 'cur' ? '<em class="now">NOW</em>' : `<em class="lk">${LOCK_SVG}</em>`;
    html += `<button type="button" class="slt ${st}${s === selS ? ' sel' : ''}${stageAll(s) ? ' hard' : ''}" data-s="${s}" style="--wa:${stageCol(s)}"><i class="tp"></i><b>${s + 1}</b>${badge}<span>${landShort(s)}</span><u style="width:${cleared * 100 / LEVELS_PER_STAGE}%"></u></button>`;
  }
  const grid = $('slGrid');
  grid.innerHTML = html + '</div>';
  $('slSum').textContent = L(`클리어 ${done}/${MAIN_STAGES} 스테이지 · ★ ${stars}/${MAIN_STAGES * LEVELS_PER_STAGE * 3}`, `${done}/${MAIN_STAGES} stages cleared · ★ ${stars}/${MAIN_STAGES * LEVELS_PER_STAGE * 3}`);
  for (const b of grid.querySelectorAll('.slt')) b.onclick = () => { closeStageList(); pickStage(+b.dataset.s); };
  $('stageList').hidden = false; sfx.pick();
  const sel = grid.querySelector('.slt.sel');
  if (sel) sel.scrollIntoView({ block: 'center' });
  // pictures: a few per frame, nearest the chosen stage first
  const job = ++slJob, todo = [...grid.querySelectorAll('.slt')].sort((a, b) => Math.abs(a.dataset.s - selS) - Math.abs(b.dataset.s - selS));
  const step = () => {
    if (job !== slJob || $('stageList').hidden) return;
    const t0 = performance.now();
    while (todo.length && performance.now() - t0 < 10) { const el = todo.shift(), tp = el.firstChild; tp.style.backgroundImage = `url(${landTile(+el.dataset.s)})`; tp.classList.add('on'); }
    if (todo.length) setTimeout(step, 16);
  };
  setTimeout(step, 30);
}
function closeStageList() { $('stageList').hidden = true; slJob++; }
// The map follows its box: a late font, a rotation or a resize changes the height it gets.
if (window.ResizeObserver) new ResizeObserver(() => { const b = $('mapWorld'); if (!$('map').hidden && wmShown && b.clientHeight !== wmShown.h) renderWorld(levelInfo(mapSel).s); }).observe($('mapWorld'));
// a new zoom after a resize or rotation (after the stage has been refitted)
addEventListener('resize', () => requestAnimationFrame(() => { if (!$('map').hidden) renderMap(); }));
