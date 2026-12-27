// Art direction in local metres. Pigments are sRGB approximations from the
// reference views, not measured water quality or a nautical depth survey.
type Coast = {
  button: string
  title: string
  // Camera target xyz, distance, azimuth, elevation and portrait multiplier
  camera: [number, number, number, number, number, number, number]
  water?: {
    deep: number
    shoal: number
    lip: number
    sand: number
    clarity: number
    reef: number
    surf: number
    fog: number
  }
}
export const coasts: Record<string, Coast> = {
  cloud9: {
    button: 'Tower',
    title: 'Cloud 9 boardwalk',
    camera: [-15, 6, 206, 39, 0.54, 0.31, 1.43],
    water: {
      deep: 0x052956,
      shoal: 0x2db6ac,
      lip: 0x27dec8,
      sand: 0xffe7bf,
      clarity: 0.79,
      reef: 0.85,
      surf: 0.22,
      fog: 0.00089,
    },
  },
  seminyak: {
    button: 'Parasols',
    title: 'Seminyak sunset',
    camera: [-552, 2, 190, 34, 2.2, 0.22, 1.36],
    water: {
      deep: 0x293b59,
      shoal: 0x588a94,
      lip: 0x8ababb,
      sand: 0xbda184,
      clarity: 0.12,
      reef: 0,
      surf: 0.82,
      fog: 0.0012,
    },
  },
  uluwatu: {
    button: 'Cliffs',
    title: 'Suluban cliffs',
    camera: [89, 23, 246, 124, -0.62, 0.24, 1.5],
    water: {
      deep: 0x002d61,
      shoal: 0x1ac1b3,
      lip: 0x48e2c5,
      sand: 0xebce97,
      clarity: 0.9,
      reef: 0.64,
      surf: 0.33,
      fog: 0.00078,
    },
  },
  waikiki: {
    button: 'Pink hotel',
    title: 'Royal Hawaiian beachfront',
    camera: [244, 15, 314, 184, 0.48, 0.18, 1.45],
    water: {
      deep: 0x06447d,
      shoal: 0x5de7e8,
      lip: 0x82eeef,
      sand: 0xffdb97,
      clarity: 0.85,
      reef: 0.38,
      surf: 0.17,
      fog: 0.00037,
    },
  },
  pipeline: {
    button: 'ʻEhukai',
    title: 'ʻEhukai Beach Park',
    camera: [175, 6, 187, 36, -1.03, 0.23, 1.43],
    water: {
      deep: 0x05234f,
      shoal: 0x2e918d,
      lip: 0x2dba98,
      sand: 0xeec285,
      clarity: 0.55,
      reef: 0.69,
      surf: 0.9,
      fog: 0.00069,
    },
  },
  teahupoo: {
    button: 'Tower',
    title: 'Teahupo’o reef pass',
    camera: [-53, 8, 111, 56, 0.13, 0.095, 1.46],
    water: {
      deep: 0x021b46,
      shoal: 0x07adad,
      lip: 0x008fa8,
      sand: 0xa0a18a,
      clarity: 0.94,
      reef: 0.93,
      surf: 0.19,
      fog: 0.00019,
    },
  },
  mavericks: {
    button: 'Bluff',
    title: 'Pillar Point · Half Moon Bay',
    camera: [473, 24, 348, 218, 0.65, 0.31, 1.42],
    water: {
      deep: 0x061f33,
      shoal: 0x3b6969,
      lip: 0x589693,
      sand: 0x978473,
      clarity: 0.16,
      reef: 0.74,
      surf: 0.93,
      fog: 0.00077,
    },
  },
  nazare: {
    button: 'Fort',
    title: 'Forte de São Miguel Arcanjo',
    camera: [-216, 35, 319, 93, 1.52, 0.39, 1.5],
    water: {
      deep: 0x09243a,
      shoal: 0x427476,
      lip: 0x5c9294,
      sand: 0xe3c898,
      clarity: 0.08,
      reef: 0.09,
      surf: 1,
      fog: 0.00083,
    },
  },
  guiuan: {
    button: 'Reef flat',
    title: 'Calicoan · ABCD Beach',
    camera: [17, 3, 183, 96, -1.28, 0.34, 1.3],
    water: {
      deep: 0x0b326b,
      shoal: 0x68978d,
      lip: 0x4ab4cc,
      sand: 0xe7d3ac,
      clarity: 0.8,
      reef: 1,
      surf: 0.48,
      fog: 0.00068,
    },
  },
  sanjuan: {
    button: 'Hangar',
    title: 'Charlie’s Hangar · Urbiztondo',
    camera: [80, 5.7, 191, 35, -0.56, 0.145, 1.51],
    water: {
      deep: 0x163447,
      shoal: 0x428985,
      lip: 0x77c8ae,
      sand: 0xb59577,
      clarity: 0.28,
      reef: 0.21,
      surf: 0.66,
      fog: 0.00096,
    },
  },
  sabang: {
    button: 'Seawall',
    title: 'Sabang Beach · Baler Bay',
    camera: [140, 4, 235, 92, -1.09, 0.255, 1.3],
    water: {
      deep: 0x15374a,
      shoal: 0x5e9686,
      lip: 0x8ec4ae,
      sand: 0x92897e,
      clarity: 0.13,
      reef: 0.02,
      surf: 1,
      fog: 0.00046,
    },
  },
  elnido: {
    button: 'Duli Bay',
    title: 'Duli Beach crescent',
    camera: [-672, 4, 168, 183, 1.09, 0.29, 1.35],
    water: {
      deep: 0x034575,
      shoal: 0x58cdae,
      lip: 0x4ad6b5,
      sand: 0xfadc9e,
      clarity: 0.74,
      reef: 0.24,
      surf: 0.5,
      fog: 0.00055,
    },
  },
  longbeach: {
    button: 'Islet',
    title: 'Alimanguan · Long Beach',
    camera: [-398, 6, 31, 137, 0.94, 0.29, 1.41],
    water: {
      deep: 0x185470,
      shoal: 0x88dfce,
      lip: 0x88e0d8,
      sand: 0xffefcd,
      clarity: 0.65,
      reef: 0.14,
      surf: 0.36,
      fog: 0.00054,
    },
  },
  unstad: {
    button: 'Village',
    title: 'Unstad Bay · Lofoten',
    camera: [410, 26, 520, 300, 0.36, 0.1, 1.3],
    water: {
      deep: 0x072a3e,
      shoal: 0x2f6f74,
      lip: 0x4fb9a6,
      sand: 0x8f8b84,
      clarity: 0.4,
      reef: 0.5,
      surf: 0.6,
      fog: 0.0004,
    },
  },
  bondi: { button: 'Icebergs', title: 'Bondi Icebergs', camera: [353, 4, -24, 82, 0.96, 0.66, 1.65] },
  esperance: {
    button: 'Shallows',
    title: 'West Beach shallows',
    camera: [154, 0, 149, 106, 0.26, 0.89, 1.32],
  },
}
