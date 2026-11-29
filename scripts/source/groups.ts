/**
 * Animal groups for "Name an owl" style prompts. Each group is one or more
 * taxa (by scientific name); an animal is in the group when one of those taxa
 * is among its ancestors on Wikidata (scripts/fetch-enrich.ts). Animals
 * without a Wikidata link can be placed with `byName`: name words that put an
 * editorial animal in the group.
 *
 * `subject` is how the group reads in a prompt: "Name <subject> …".
 */
export interface Group {
  key: string;
  subject: string;
  taxa: string[];
  byName?: string[];
}

export const GROUPS: Group[] = [
  // ---------------------------------------------------------------- birds
  { key: 'owl', subject: 'an owl', taxa: ['Strigiformes'], byName: ['owl'] },
  { key: 'parrot', subject: 'a parrot, macaw or cockatoo', taxa: ['Psittaciformes'], byName: ['parrot', 'macaw', 'cockatoo', 'parakeet', 'lorikeet', 'lovebird'] },
  { key: 'penguin', subject: 'a penguin', taxa: ['Spheniscidae'], byName: ['penguin'] },
  { key: 'hummingbird', subject: 'a hummingbird', taxa: ['Trochilidae'], byName: ['hummingbird'] },
  { key: 'woodpecker', subject: 'a woodpecker', taxa: ['Picidae'], byName: ['woodpecker', 'flicker'] },
  { key: 'waterfowl', subject: 'a duck, goose or swan', taxa: ['Anatidae'], byName: ['duck', 'goose', 'swan', 'teal', 'eider', 'merganser'] },
  { key: 'raptor', subject: 'a bird of prey (an eagle, hawk, falcon, kite or vulture)', taxa: ['Accipitriformes', 'Falconiformes', 'Cathartidae'], byName: ['eagle', 'hawk', 'falcon', 'kite', 'vulture', 'buzzard', 'harrier', 'kestrel', 'osprey', 'condor'] },
  { key: 'heron', subject: 'a heron, egret or bittern', taxa: ['Ardeidae'], byName: ['heron', 'egret', 'bittern'] },
  { key: 'pigeon', subject: 'a pigeon or dove', taxa: ['Columbidae'], byName: ['pigeon', 'dove'] },
  { key: 'gull', subject: 'a gull or tern', taxa: ['Laridae'], byName: ['gull', 'tern'] },
  { key: 'kingfisher', subject: 'a kingfisher', taxa: ['Alcedinidae'], byName: ['kingfisher', 'kookaburra'] },
  { key: 'cuckoo', subject: 'a cuckoo or roadrunner', taxa: ['Cuculidae'], byName: ['cuckoo', 'roadrunner'] },
  { key: 'hornbill', subject: 'a hornbill', taxa: ['Bucerotidae'], byName: ['hornbill'] },
  { key: 'gamebird', subject: 'a game bird (a pheasant, grouse, quail, partridge or turkey)', taxa: ['Galliformes'], byName: ['pheasant', 'grouse', 'quail', 'partridge', 'turkey', 'peafowl', 'ptarmigan'] },
  { key: 'corvid', subject: 'a crow, raven, jay or magpie', taxa: ['Corvidae'], byName: ['crow', 'raven', 'jay', 'magpie', 'rook', 'jackdaw'] },
  { key: 'finch', subject: 'a finch', taxa: ['Fringillidae'], byName: ['finch', 'canary', 'siskin', 'grosbeak'] },
  { key: 'seabird', subject: 'an albatross, petrel or shearwater', taxa: ['Procellariiformes'], byName: ['albatross', 'petrel', 'shearwater', 'fulmar'] },
  { key: 'crane', subject: 'a crane', taxa: ['Gruidae'], byName: ['crane'] },
  { key: 'toucan', subject: 'a toucan or barbet', taxa: ['Ramphastidae'], byName: ['toucan', 'aracari', 'barbet'] },
  { key: 'shorebird', subject: 'a sandpiper, plover or other shorebird', taxa: ['Scolopacidae', 'Charadriidae'], byName: ['sandpiper', 'plover', 'curlew', 'snipe', 'godwit', 'dunlin'] },
  { key: 'thrush', subject: 'a thrush', taxa: ['Turdidae'], byName: ['thrush', 'robin', 'blackbird', 'bluebird'] },
  { key: 'swallow', subject: 'a swallow or martin', taxa: ['Hirundinidae'], byName: ['swallow', 'martin'] },
  { key: 'tit', subject: 'a tit or chickadee', taxa: ['Paridae'], byName: ['tit', 'chickadee'] },
  { key: 'warbler', subject: 'a warbler', taxa: ['Parulidae', 'Sylviidae', 'Phylloscopidae', 'Acrocephalidae'], byName: ['warbler'] },
  { key: 'flycatcher', subject: 'a flycatcher', taxa: ['Muscicapidae', 'Tyrannidae'], byName: ['flycatcher'] },
  { key: 'sunbird', subject: 'a sunbird', taxa: ['Nectariniidae'], byName: ['sunbird'] },
  { key: 'tanager', subject: 'a tanager', taxa: ['Thraupidae'], byName: ['tanager'] },
  { key: 'ratite', subject: 'a flightless ratite (an ostrich, emu, rhea, cassowary or kiwi)', taxa: ['Struthioniformes', 'Casuariiformes', 'Rheiformes', 'Apterygiformes'], byName: ['ostrich', 'emu', 'rhea', 'cassowary', 'kiwi'] },
  // ---------------------------------------------------------------- mammals
  { key: 'primate', subject: 'a primate (a monkey, ape, lemur or loris)', taxa: ['Primates'], byName: ['monkey', 'lemur', 'gibbon', 'macaque', 'baboon', 'tamarin', 'marmoset', 'loris', 'chimpanzee', 'gorilla', 'orangutan'] },
  { key: 'bat', subject: 'a bat', taxa: ['Chiroptera'], byName: ['bat', 'flying fox'] },
  { key: 'rodent', subject: 'a rodent', taxa: ['Rodentia'], byName: ['mouse', 'rat', 'squirrel', 'vole', 'hamster', 'gerbil', 'beaver', 'porcupine', 'chipmunk', 'lemming', 'dormouse'] },
  { key: 'cat', subject: 'a member of the cat family', taxa: ['Felidae'], byName: ['cat', 'lion', 'tiger', 'leopard', 'jaguar', 'cheetah', 'lynx', 'ocelot', 'cougar', 'serval', 'caracal'] },
  { key: 'canid', subject: 'a member of the dog family (a wolf, fox, jackal…)', taxa: ['Canidae'], byName: ['wolf', 'fox', 'jackal', 'coyote', 'dingo', 'dhole'] },
  { key: 'bear', subject: 'a bear', taxa: ['Ursidae'], byName: ['bear'] },
  { key: 'mustelid', subject: 'a weasel, otter, badger or marten', taxa: ['Mustelidae'], byName: ['weasel', 'otter', 'badger', 'marten', 'stoat', 'mink', 'ferret', 'wolverine', 'polecat'] },
  { key: 'marsupial', subject: 'a marsupial', taxa: ['Marsupialia'], byName: ['kangaroo', 'wallaby', 'koala', 'wombat', 'opossum', 'possum', 'bandicoot', 'quoll'] },
  { key: 'cetacean', subject: 'a whale, dolphin or porpoise', taxa: ['Cetacea'], byName: ['whale', 'dolphin', 'porpoise', 'orca', 'narwhal', 'beluga'] },
  { key: 'pinniped', subject: 'a seal, sea lion or walrus', taxa: ['Pinnipedia'], byName: ['seal', 'sea lion', 'walrus'] },
  { key: 'deer', subject: 'a deer', taxa: ['Cervidae'], byName: ['deer', 'elk', 'moose', 'reindeer', 'muntjac'] },
  { key: 'bovid', subject: 'an antelope, wild goat, sheep or buffalo', taxa: ['Bovidae'], byName: ['antelope', 'gazelle', 'goat', 'sheep', 'buffalo', 'bison', 'ibex', 'duiker', 'oryx', 'kudu'] },
  { key: 'pig', subject: 'a pig, hog or peccary', taxa: ['Suidae', 'Tayassuidae'], byName: ['pig', 'hog', 'boar', 'warthog', 'peccary'] },
  { key: 'lagomorph', subject: 'a rabbit, hare or pika', taxa: ['Lagomorpha'], byName: ['rabbit', 'hare', 'pika'] },
  { key: 'shrew', subject: 'a shrew, mole or hedgehog', taxa: ['Eulipotyphla'], byName: ['shrew', 'mole', 'hedgehog'] },
  { key: 'squirrel', subject: 'a squirrel, chipmunk or marmot', taxa: ['Sciuridae'], byName: ['squirrel', 'chipmunk', 'marmot', 'groundhog', 'prairie dog'] },
  { key: 'mongoose', subject: 'a mongoose, civet or genet', taxa: ['Herpestidae', 'Viverridae'], byName: ['mongoose', 'civet', 'genet', 'meerkat'] },
  { key: 'great-ape', subject: 'a great ape or gibbon', taxa: ['Hominoidea'], byName: ['gorilla', 'chimpanzee', 'bonobo', 'orangutan', 'gibbon'] },
  // ---------------------------------------------------------------- reptiles & amphibians
  { key: 'snake', subject: 'a snake', taxa: ['Serpentes'], byName: ['snake', 'cobra', 'viper', 'python', 'boa', 'mamba', 'adder', 'rattlesnake', 'anaconda', 'krait', 'taipan'] },
  { key: 'viper', subject: 'a viper or rattlesnake', taxa: ['Viperidae'], byName: ['viper', 'rattlesnake', 'adder', 'bushmaster', 'copperhead'] },
  { key: 'elapid', subject: 'a cobra, mamba, krait or other elapid snake', taxa: ['Elapidae'], byName: ['cobra', 'mamba', 'krait', 'taipan', 'coral snake'] },
  { key: 'gecko', subject: 'a gecko', taxa: ['Gekkota'], byName: ['gecko'] },
  { key: 'chameleon', subject: 'a chameleon', taxa: ['Chamaeleonidae'], byName: ['chameleon'] },
  { key: 'skink', subject: 'a skink', taxa: ['Scincidae'], byName: ['skink'] },
  { key: 'iguana', subject: 'an iguana or anole', taxa: ['Iguania'], byName: ['iguana', 'anole', 'agama', 'basilisk'] },
  { key: 'monitor', subject: 'a monitor lizard', taxa: ['Varanidae'], byName: ['monitor', 'goanna', 'komodo'] },
  { key: 'turtle', subject: 'a turtle or tortoise', taxa: ['Testudines'], byName: ['turtle', 'tortoise', 'terrapin'] },
  { key: 'crocodilian', subject: 'a crocodile, alligator, caiman or gharial', taxa: ['Crocodilia'], byName: ['crocodile', 'alligator', 'caiman', 'gharial'] },
  { key: 'frog', subject: 'a frog or toad', taxa: ['Anura'], byName: ['frog', 'toad'] },
  { key: 'salamander', subject: 'a salamander or newt', taxa: ['Caudata'], byName: ['salamander', 'newt', 'axolotl'] },
  // ---------------------------------------------------------------- fish
  { key: 'shark', subject: 'a shark', taxa: ['Selachimorpha', 'Selachii'], byName: ['shark'] },
  { key: 'ray', subject: 'a ray, skate or sawfish', taxa: ['Batoidea', 'Batomorphi'], byName: ['ray', 'skate', 'sawfish', 'stingray'] },
  { key: 'catfish', subject: 'a catfish', taxa: ['Siluriformes'], byName: ['catfish'] },
  { key: 'salmonid', subject: 'a salmon, trout or char', taxa: ['Salmonidae'], byName: ['salmon', 'trout', 'char', 'grayling'] },
  { key: 'cichlid', subject: 'a cichlid', taxa: ['Cichlidae'], byName: ['cichlid', 'tilapia', 'oscar', 'discus'] },
  { key: 'cyprinid', subject: 'a carp, minnow or barb', taxa: ['Cyprinidae', 'Cypriniformes'], byName: ['carp', 'minnow', 'barb', 'goldfish', 'koi'] },
  { key: 'eel', subject: 'an eel', taxa: ['Anguilliformes'], byName: ['eel'] },
  { key: 'seahorse', subject: 'a seahorse, pipefish or seadragon', taxa: ['Syngnathidae'], byName: ['seahorse', 'pipefish', 'seadragon'] },
  { key: 'pufferfish', subject: 'a pufferfish, triggerfish or boxfish', taxa: ['Tetraodontiformes'], byName: ['pufferfish', 'triggerfish', 'boxfish', 'sunfish'] },
  { key: 'scombrid', subject: 'a tuna or mackerel', taxa: ['Scombridae'], byName: ['tuna', 'mackerel', 'bonito', 'wahoo'] },
  { key: 'goby', subject: 'a goby', taxa: ['Gobiidae', 'Gobiiformes'], byName: ['goby'] },
  { key: 'wrasse', subject: 'a wrasse or parrotfish', taxa: ['Labridae'], byName: ['wrasse', 'parrotfish'] },
  // ---------------------------------------------------------------- invertebrates
  { key: 'beetle', subject: 'a beetle', taxa: ['Coleoptera'], byName: ['beetle', 'ladybird', 'ladybug', 'weevil'] },
  { key: 'lepidoptera', subject: 'a butterfly or moth', taxa: ['Lepidoptera'], byName: ['butterfly', 'moth', 'swallowtail', 'monarch'] },
  { key: 'odonata', subject: 'a dragonfly or damselfly', taxa: ['Odonata'], byName: ['dragonfly', 'damselfly', 'darner'] },
  { key: 'hymenoptera', subject: 'a bee, wasp or ant', taxa: ['Hymenoptera'], byName: ['bee', 'wasp', 'ant', 'hornet', 'bumblebee', 'yellowjacket'] },
  { key: 'orthoptera', subject: 'a grasshopper, cricket or katydid', taxa: ['Orthoptera'], byName: ['grasshopper', 'cricket', 'katydid', 'locust', 'weta'] },
  { key: 'spider', subject: 'a spider', taxa: ['Araneae'], byName: ['spider', 'tarantula', 'black widow'] },
  { key: 'scorpion', subject: 'a scorpion', taxa: ['Scorpiones'], byName: ['scorpion'] },
  { key: 'cephalopod', subject: 'an octopus, squid or cuttlefish', taxa: ['Cephalopoda'], byName: ['octopus', 'squid', 'cuttlefish', 'nautilus'] },
  { key: 'gastropod', subject: 'a snail or slug', taxa: ['Gastropoda'], byName: ['snail', 'slug', 'whelk', 'conch', 'limpet', 'nudibranch'] },
  { key: 'bivalve', subject: 'a clam, mussel or oyster', taxa: ['Bivalvia'], byName: ['clam', 'mussel', 'oyster', 'scallop', 'cockle'] },
  { key: 'crab', subject: 'a crab', taxa: ['Brachyura', 'Anomura'], byName: ['crab'] },
  { key: 'decapod-lobster', subject: 'a lobster or crayfish', taxa: ['Astacidea', 'Achelata'], byName: ['lobster', 'crayfish', 'crawfish'] },
  { key: 'coral', subject: 'a coral or sea anemone', taxa: ['Anthozoa'], byName: ['coral', 'anemone'] },
  { key: 'jellyfish', subject: 'a jellyfish', taxa: ['Scyphozoa', 'Cubozoa', 'Hydrozoa'], byName: ['jellyfish', 'man o war'] },
  { key: 'starfish', subject: 'a starfish, sea urchin or sea cucumber', taxa: ['Asteroidea', 'Echinoidea', 'Holothuroidea', 'Ophiuroidea'], byName: ['starfish', 'sea star', 'urchin', 'sea cucumber', 'brittle star'] },
];

/** IUCN Red List categories, keyed by their English label on Wikidata (P141). */
export const IUCN: Record<string, { tag: string; phrase: string }> = {
  'critically endangered': { tag: 'status:critically-endangered', phrase: 'is critically endangered' },
  endangered: { tag: 'status:endangered', phrase: 'is classed as Endangered by the IUCN' },
  vulnerable: { tag: 'status:vulnerable', phrase: 'is classed as Vulnerable by the IUCN' },
  'near threatened': { tag: 'status:near-threatened', phrase: 'is classed as Near Threatened' },
  'least concern': { tag: 'status:least-concern', phrase: 'is classed as Least Concern' },
  extinct: { tag: 'status:extinct', phrase: 'went extinct in modern times' },
  'extinct species': { tag: 'status:extinct', phrase: 'went extinct in modern times' },
  'extinct in the wild': { tag: 'status:extinct-in-the-wild', phrase: 'is extinct in the wild' },
};
