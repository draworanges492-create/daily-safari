/**
 * Extra names players type for animals already in the dataset: breeds count
 * as their animal, nicknames and colour forms count as the species. Applied by
 * derive-tags. A name may only belong to one animal (validation checks), so
 * "black panther" goes to the leopard, the usual black panther.
 */
export const EXTRA_ALIASES: Record<string, string[]> = {
  Dog: [
    'golden retriever', 'labrador', 'labrador retriever', 'lab', 'poodle', 'bulldog', 'french bulldog', 'beagle', 'pug', 'corgi',
    'rottweiler', 'german shepherd', 'husky', 'siberian husky', 'chihuahua', 'dachshund', 'sausage dog', 'boxer', 'dalmatian',
    'great dane', 'border collie', 'collie', 'shih tzu', 'yorkshire terrier', 'yorkie', 'terrier', 'jack russell', 'pit bull',
    'pitbull', 'doberman', 'greyhound', 'whippet', 'spaniel', 'cocker spaniel', 'cavalier king charles spaniel', 'schnauzer',
    'pomeranian', 'maltese', 'bichon frise', 'samoyed', 'akita', 'shiba inu', 'saint bernard', 'st bernard', 'bernese mountain dog',
    'newfoundland', 'mastiff', 'labradoodle', 'cockapoo', 'basset hound', 'bloodhound', 'pointer', 'setter', 'malamute',
    'alaskan malamute', 'chow chow', 'sheepdog', 'mutt', 'mongrel', 'wolfdog', 'wolf dog', 'puppy dog', 'doggo',
  ],
  Cat: [
    'siamese cat', 'siamese', 'persian cat', 'persian', 'maine coon', 'sphynx', 'sphynx cat', 'tabby', 'tabby cat', 'ragdoll',
    'bengal cat', 'british shorthair', 'scottish fold', 'russian blue', 'abyssinian', 'burmese cat', 'calico', 'tomcat', 'tom cat',
    'alley cat', 'tuxedo cat', 'ginger cat', 'norwegian forest cat', 'savannah cat', 'tortoiseshell cat', 'tortoiseshell', 'tortie', 'kitty',
  ],
  Horse: ['thoroughbred', 'arabian horse', 'mustang', 'clydesdale', 'shetland pony', 'mare', 'stallion', 'foal', 'colt', 'filly', 'gelding', 'appaloosa', 'palomino', 'pinto', 'quarter horse', 'shire horse', 'racehorse', 'race horse'],
  Leopard: ['black panther'],
  'Bengal Tiger': ['white tiger'],
  'Grey Parrot': ['african grey', 'african gray', 'african grey parrot'],
  Kangaroo: ['joey'],
  Cattle: ['bullock', 'heifer', 'steer', 'calf', 'zebu', 'longhorn', 'texas longhorn', 'highland cow', 'highland cattle', 'holstein', 'jersey cow', 'dairy cow'],
  Pig: ['piglet', 'hog', 'swine', 'sow'],
  Sheep: ['ewe', 'ram'],
  Frog: ['tadpole', 'froglet'],
  Chicken: ['cock', 'bantam', 'pullet'],
  Fly: ['maggot', 'maggots'],
  "Death's-head Hawkmoth": ["death's head moth", 'deaths head moth', "death's-head moth"],
  Cardinal: ['cardinal bird', 'northern cardinal bird'],
  'Saber-toothed Cat': ['sabertooth', 'sabretooth', 'saber tooth', 'sabre tooth', 'saber-tooth', 'sabre-toothed cat'],
  'Honey Bee': ['killer bee', 'killer bees', 'africanized bee', 'africanised bee', 'honeybees'],
};
