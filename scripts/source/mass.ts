/**
 * Concrete weight classes for "heavier than…" prompts, by animal id, using a
 * typical adult (males where the sexes differ a lot). Size tags in the source
 * files are relative to an animal's group (an eagle is "large" for a bird), so
 * they can't be read as real weights; these lists can.
 *
 * A specific animal split off a generic one (Bengal Tiger -> tiger) inherits
 * its parent's class unless it is listed in NOT_HEAVY.
 */

/** Typical adult weighs more than 1 tonne (1,000 kg). */
export const OVER_1T = [
  'elephant', 'african-bush-elephant', 'forest-elephant', 'woolly-mammoth', 'mastodon',
  'rhinoceros', 'black-rhinoceros', 'white-rhinoceros', 'indian-rhinoceros', 'javan-rhinoceros', 'woolly-rhinoceros',
  'hippopotamus', 'giraffe', 'gaur', 'walrus', 'elephant-seal', 'stellers-sea-cow', 'giant-ground-sloth', 'glyptodon',
  'whale', 'blue-whale', 'bowhead-whale', 'fin-whale', 'gray-whale', 'humpback-whale', 'minke-whale', 'right-whale',
  'sperm-whale', 'beaked-whale', 'orca', 'beluga', 'narwhal', 'pilot-whale', 'steller-sea-lion',
  'whale-shark', 'basking-shark', 'great-white-shark', 'greenland-shark', 'megamouth-shark', 'ocean-sunfish', 'manta-ray',
  'saltwater-crocodile',
];

/** Typical adult is heavier than an adult human (about 70 kg). Includes everything in OVER_1T. */
export const OVER_70KG = [
  ...OVER_1T,
  // big cats, bears, apes
  'lion', 'asiatic-lion', 'tiger', 'jaguar', 'saber-toothed-cat',
  'bear', 'black-bear', 'brown-bear', 'cave-bear', 'polar-bear', 'spectacled-bear', 'sloth-bear', 'moon-bear', 'giant-panda',
  'gorilla', 'eastern-gorilla', 'orangutan', 'bornean-orangutan',
  // farm animals and wild relatives
  'cattle', 'horse', 'donkey', 'mule', 'camel', 'llama', 'pig', 'wild-boar', 'giant-forest-hog', 'babirusa', 'warthog', 'sheep',
  'water-buffalo', 'yak', 'buffalo', 'banteng', 'anoa', 'bison', 'musk-ox', 'takin',
  'bighorn-sheep', 'argali', 'barbary-sheep', 'ibex', 'markhor', 'tahr', 'serow', 'saola',
  // horses, antelope, deer
  'kiang', 'onager', 'quagga', 'zebra', 'grevys-zebra', 'przewalskis-horse',
  'kudu', 'eland', 'bongo', 'nyala', 'sable-antelope', 'roan-antelope', 'oryx', 'addax', 'hartebeest', 'topi', 'waterbuck',
  'wildebeest', 'lechwe', 'sitatunga', 'nilgai', 'okapi',
  'sambar', 'elk', 'moose', 'reindeer', 'barasingha', 'pere-davids-deer', 'irish-elk', 'red-deer', 'white-tailed-deer', 'mule-deer',
  'tapir', 'mountain-tapir', 'malayan-tapir', 'pygmy-hippopotamus', 'kangaroo', 'red-kangaroo',
  // marine mammals
  'dugong', 'manatee', 'seal', 'harbor-seal', 'grey-seal', 'bearded-seal', 'crabeater-seal', 'hooded-seal', 'harp-seal',
  'leopard-seal', 'monk-seal', 'hawaiian-monk-seal', 'weddell-seal', 'fur-seal', 'sea-lion', 'california-sea-lion',
  'dolphin', 'bottlenose-dolphin', 'river-dolphin', 'amazon-river-dolphin', 'baiji', 'ganges-river-dolphin', 'rissos-dolphin',
  'pygmy-sperm-whale',
  // reptiles
  'crocodile', 'nile-crocodile', 'american-crocodile', 'alligator', 'black-caiman', 'gharial', 'komodo-dragon',
  'anaconda', 'green-anaconda', 'burmese-python', 'reticulated-python', 'galapagos-tortoise', 'aldabra-tortoise',
  'african-spurred-tortoise', 'leatherback-turtle', 'green-sea-turtle', 'loggerhead-turtle', 'sea-turtle', 'alligator-snapping-turtle',
  // fish
  'shark', 'bull-shark', 'tiger-shark', 'hammerhead-shark', 'lemon-shark', 'mako-shark', 'thresher-shark', 'nurse-shark',
  'goblin-shark', 'sawfish', 'eagle-ray', 'arapaima', 'sturgeon', 'beluga-sturgeon', 'wels-catfish', 'marlin', 'blue-marlin',
  'black-marlin', 'swordfish', 'sailfish', 'tuna', 'bluefin-tuna', 'oarfish', 'giant-oarfish', 'halibut', 'atlantic-halibut',
  'pacific-halibut', 'grouper', 'giant-grouper', 'coelacanth', 'alligator-gar', 'toothfish', 'patagonian-toothfish',
  // birds and invertebrates
  'ostrich', 'moa', 'giant-moa', 'elephant-bird', 'giant-squid', 'colossal-squid', 'giant-clam',
];

/** Specific animals that should NOT inherit their generic parent's weight class. */
export const NOT_HEAVY = ['spectacled-caiman', 'roe-deer', 'ball-python', 'longnose-gar'];
