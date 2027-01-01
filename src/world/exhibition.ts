// The order within an airy wall is the visitor's left to right.
export const ground = {
  title: 'Looking at light',
  welcome: 'Impressionism on three floors, from the Salon to the Water Lilies.',
  visit: 'E opens a work. M shows the map.\nTake the door by the entrance to go up.',
  credits: 'Open the catalogue for dates, collections and public-domain image sources.',
  salon: {
    name: 'The Salon',
    walls: [
      'm435831 m435832 m435752 m435753 m435754 m437050 m437051 m437052',
      'm436482 m440723 162261 231331 92234 m437846',
      '30230 43430 46028 46583 35087 66408',
    ],
    text: 'A jury chose the Paris Salon. To be “skied” meant hanging so high that your work might go unseen. Look up, then try to read a face.',
    caption: 'Salon painters, imagined together here. Cabanel’s Venus is a later version of his 1863 success.',
  },
  refused: {
    name: 'The refused',
    walls: ['Le_D1 Oly1 The_F1', '43624 46637', '52156 136018 35086'],
    text: 'In 1863 the emperor let the public judge rejected works. Manet’s picnic hung in that show. Two years later Olympia caused a scandal inside the Salon itself.',
    artist: 'Édouard Manet',
    portrait: '40237',
    life: 'Manet knew the Louvre well. His picnic borrows a group of figures from a Renaissance print, but the men wear the clothes of contemporary Paris. The woman on the grass meets your eye. What part do you play in this gathering?\n\nAcross the room, the girl in *The Railway* turns away. The engine is hidden too. A fence, a cloud of steam and the direction of her gaze do the work of a train.\n\nYounger painters gathered around Manet in Paris. He continued to seek recognition at the Salon and never exhibited with the Impressionists. The beach and river views here suggest another route away from the studio, through the practice of painting in the open air.',
  },
  opening: {
    name: 'Boulevard des Capucines, 1874',
    walls: ['Bou1 Imp1 The_C1', 'loge1 46599', 'frost1 66436 Paul_C10'],
    text: 'In Nadar’s former studio, artists hung their own show. On 25 April 1874 Louis Leroy mocked Monet’s “impression” in Le Charivari. The nickname stuck.',
    caption:
      'Works from the exhibition and its circle. Find the orange sun, then follow the broken marks straight down into the water.',
  },
  guide: 'Six rooms, six viewpoints. Turn back towards each door for the portrait and open it to meet the painter.',
  gardenImage: '74796',
  garden:
    'Watch the gaps between branches. At Giverny, Monet planted a garden that would give him new pictures for decades.',
};

export const painters = [
  {
    id: 'monet',
    name: 'Monet',
    portrait: '66433',
    wallColour: '#afaa94',
    sound: 'bells',
    frame: 'oak',
    walls: ['61374 52188', '61379 52189', '66425 46652'],
    quote: '“Know that I am absorbed by my work.”\nMonet to Gustave Geffroy, on the lilies',
    source:
      'https://www.artic.edu/digital-publications/48/monet-paintings-and-drawings-at-the-art-institute-of-chicago-2/418/cat-44-water-lilies-1906',
    life: `Claude Monet grew up in Le Havre. He drew caricatures before Eugène Boudin encouraged him to paint outdoors. In the summer of 1869 he worked beside Renoir at La Grenouillère, a swimming spot on the Seine. The tiny strokes that describe ripples there would serve him for a lifetime.

In Argenteuil, a train ride from Paris, he had a floating studio. Compare the bridges here. Look at how much of each canvas he gives to the air above the bridge and the moving water below.

The man with the pipe on this card is Monet as Renoir saw him in 1872. In 1883 he settled at Giverny. The door beside this portrait jumps ahead to the pond he made there.`,
    table: 'Two bridges',
    kind: 'photobook',
    pictures: ['61374', '52188'],
  },
  {
    id: 'renoir',
    name: 'Renoir',
    portrait: 'Pie73',
    wallColour: '#88998f',
    sound: 'marimba',
    frame: 'oak',
    walls: ['46681 52204 46533', '39759 42935', '52205 52207'],
    quote: '“I am still going through an experimental stage.”\nRenoir to Durand-Ruel, 21 November 1881',
    source: 'https://en.wikiquote.org/wiki/Pierre-Auguste_Renoir',
    life: `As a boy in Paris, Pierre-Auguste Renoir worked as a porcelain painter. The quick touch that could put a flower on a curved surface found another use in the flickering patches of light on a dress.

He met Monet in the studio of Charles Gleyre. In the 1870s both went looking for pictures along the Seine. Here you can follow Renoir’s gaze from the boats at Chatou to people at work on the shore. In the portraits, find the point where a sharply drawn eye gives way to a cheek made of loose colour.

Travel in Italy in the early 1880s renewed his interest in drawing. Compare the edges of the two girls’ dresses across the back wall. Which figure could you trace with one continuous line?`,
    table: 'Who painted it?',
    kind: 'flashcards',
    recall: ['loge1', 'Imp1', 'The_C1', 'frost1'],
  },
  {
    id: 'degas',
    name: 'Degas',
    portrait: '73867',
    wallColour: '#788692',
    sound: 'piano',
    frame: 'black',
    walls: ['52169 93045', '52170 52171', '53532 57514'],
    quote: '“Manet still refuses to join us.”\nDegas, letter of 1874',
    source: 'https://www.metmuseum.org/exhibitions/manet-degas/visiting-guide',
    life: `Edgar Degas trained in drawing, copied old masters and spent time in Italy. He brought a history painter’s patience to the rehearsal room. A dancer bends, waits or adjusts a shoe. The audience would have missed most of what interested him.

Degas helped organise the independent exhibitions. He preferred to call himself a realist. Where Monet followed changes in daylight, Degas could return to a gesture in the studio, tracing and reusing a figure in a different arrangement.

Look for the strongest diagonal in *The Dance Lesson*. Follow it past the figures to the edge of the picture. The view feels accidental, as if you had just arrived. How many decisions did it take to put you in that precise spot?`,
    table: 'Pastel and paper',
    kind: 'photobook',
    pictures: ['66488', '45976', '93011'],
  },
  {
    id: 'rivers',
    name: 'Pissarro and Sisley',
    label: 'Pissarro',
    portrait: '42668',
    wallColour: '#9ca58a',
    sound: 'flute',
    frame: 'wood',
    walls: ['46674 66429', '72886 46689', '62641 52227'],
    quote: '“I am hard at work, at least I work as much as the weather permits.”\nPissarro to Lucien, 11 October 1883',
    source: 'https://en.wikiquote.org/wiki/Camille_Pissarro',
    life: `Camille Pissarro, shown here in a self-portrait, was born on St Thomas in the Caribbean. In France he painted fields, roads and the people who worked them. He showed at all eight independent exhibitions. Cézanne worked beside him near Pontoise, and later Pissarro himself tried the small divided touches of Seurat.

Alfred Sisley was born in Paris to British parents. He made his life’s work out of landscape. On the banks of the Seine and its tributaries he could watch a familiar road vanish under floodwater or snow.

Try covering the sky in one of Sisley’s pictures with your hand. Can you still tell what the weather is doing? Then look for the human signs of a working day in Pissarro’s fields.`,
    table: 'Weather report',
    kind: 'flashcards',
    riddle: ['Which painter showed all eight times?', 'Camille Pissarro'],
  },
  {
    id: 'gaze',
    name: 'Morisot and Cassatt',
    label: 'Morisot',
    portrait: 'Ber7',
    wallColour: '#b49b95',
    sound: 'harp',
    frame: 'white',
    walls: ['46660 52163 61368', '66426 52193', '46571 46570'],
    quote:
      '“I saw art then as I wanted to see it.”\nMary Cassatt on seeing Degas’s pastels, quoted by N. M. Mathews, A Life, p. 114',
    source: 'https://en.wikiquote.org/wiki/Mary_Cassatt',
    life: `Berthe Morisot and her sister Edma studied painting together. Corot encouraged their work outdoors. Manet painted the portrait on this card, but walk back to *The Cradle* downstairs to see Morisot looking at Edma. One sister paints the other watching her child.

Mary Cassatt left the United States to study in Europe. Invited by Degas, she joined the independent exhibitions in 1879. In her theatre pictures a woman can be a spectator herself, with a view that we cannot share.

Women had less freedom than their male colleagues to wander Paris alone. These artists made interiors into complicated spaces. Look at how much room Cassatt gives the chair around a small girl. How would the room feel from the child’s height?`,
    table: 'Sight lines',
    kind: 'flashcards',
    recall: ['66426', '61368', '46571', '52193'],
  },
  {
    id: 'caillebotte',
    name: 'Caillebotte',
    portrait: 'Gus4',
    wallColour: '#829597',
    sound: 'strings',
    frame: 'none',
    walls: ['Gus7 Gus9', 'Gus8 66404', '110067 m671456'],
    quote:
      'Caillebotte asked for his pictures to hang in public, first at the Luxembourg and later at the Louvre.\nFrom his will, paraphrased',
    source: 'https://en.wikipedia.org/wiki/Gustave_Caillebotte#Legacy',
    life: `Gustave Caillebotte studied law before turning to painting. An inheritance gave him the means to work, buy his friends’ pictures and help pay for exhibitions. In 1876 he showed his floor scrapers at the second independent show. Their bent backs repeat across a floor that seems to slide towards us.

In the rainy street beside them, the paving stones perform a similar trick. Follow the joints between them. The city pulls away into the distance while a stranger passes almost close enough to brush your shoulder.

Later he devoted much of his time to boating and gardening at Petit Gennevilliers. The flowers here are among the last things he painted. At the table, follow the journey of the pictures he owned after his death in 1894.`,
    table: 'A collection for Paris',
    kind: 'book',
    pages: [
      [
        'Buying from friends',
        'Buying a Monet or a Renoir put money in a working painter’s hands. Lending pictures brought them back together on exhibition walls.',
      ],
      [
        'The will',
        'Caillebotte left his collection to the French state with a condition about public display. Renoir was his executor.',
      ],
      [
        'A partial gift',
        'After negotiations, France accepted only part of the collection. Pictures once shown outside the official system entered the Musée du Luxembourg in 1897. Many are now at Orsay.',
      ],
    ],
  },
];

export const late = {
  arrival: 'Start with the series. Walk the length of the room and let your eye adjust to each change in light.',
  series: ['Hou8 46523', 'Hay1 Hay15 Pop1 Pop6', '46524 46654'],
  seriesText:
    'Follow a single edge from one picture to the next. Where does a stack turn into sky? Where does stone dissolve in light?',
  bridge: ['46658', '61378', '61377'],
  lilies: ['Wat160', 'Wat143', 'Wat27'],
  quiet: 'Begin at the bridge. Follow its reflection until the horizon disappears.',
  after: ['A_S1 Pau11', 'm435878 m436535', '46623'],
  dots: 'Move back until the dots begin to merge. Seurat showed La Grande Jatte at the last group exhibition in 1886.',
  directions: 'Open each picture for a clue. Which painter makes a mountain feel solid? Which one makes the sky move?',
  paths: {
    'A_S1': 'Seurat holds on to Sunday leisure. His measured dots slow a passing moment almost to a standstill.',
    'Pau11': 'Signac keeps the river light and separates its colours into touches your eye can mix at a distance.',
    'm435878': 'Cézanne returns to one mountain. Patches of colour build its weight as well as its light.',
    'm436535': 'Van Gogh keeps the visible stroke and bends the sky into the rhythm of the cypresses.',
    '46623': 'Gauguin keeps the outdoor motif but gathers the flickering colours into broad, bounded shapes.',
  } as Record<string,string>,
  visits: [
    ['Musée d’Orsay', 'Stand in front of the floor scrapers. How close are your feet to the boards?'],
    ['Musée de l’Orangerie', 'Walk the oval rooms in both directions. Where does one panel end?'],
    ['Musée Marmottan Monet', 'Look for the orange sun and its broken path on the water.'],
    ['Giverny · outside Paris', 'Visit Monet’s garden. Compare the view from the bridge with the bridge seen from shore.'],
  ],
  shows: [
    [
      '1874 · Boulevard des Capucines',
      'The artists rent Nadar’s former premises and bypass the Salon jury. A critic seizes on the word Impression in Monet’s title.',
    ],
    [
      '1876 · Rue Le Peletier',
      'At the galleries of Paul Durand-Ruel, a newcomer gives everyday labour the scale of a grand subject. Caillebotte shows the floor scrapers.',
    ],
    [
      '1877 · Rue Le Peletier',
      'Caillebotte helps organise the show and exhibits his rainy Paris street. Compare the paving stones with the floorboards of the previous year.',
    ],
    [
      '1879 · Avenue de l’Opéra',
      'Mary Cassatt makes her debut with the group. Morisot misses this exhibition, the only one of the eight that she skips.',
    ],
    [
      '1880 · Rue des Pyramides',
      'Monet, Renoir and Sisley are absent. A shared exhibition never meant an agreement to show only here.',
    ],
    [
      '1881 · Boulevard des Capucines',
      'Degas shows the Little Dancer Aged Fourteen in wax, dressed in real fabric. The girl steps out of the flat rehearsal rooms you saw downstairs.',
    ],
    [
      '1882 · Rue Saint-Honoré',
      'The landscapes are back. Monet and Sisley show again, while Degas and Cassatt stay away. Try making a list of the people you would call Impressionists now.',
    ],
    [
      '1886 · Rue Laffitte',
      'Pissarro brings a new generation into the last exhibition. Seurat shows La Grande Jatte. Its small, deliberate marks suggest a future for broken colour.',
    ],
  ],
  questions: [
    ['Why did the painters rent rooms in 1874?', 'To exhibit on their own terms without a Salon jury.'],
    ['Which picture gave a critic his joke?', 'Monet’s Impression, Sunrise.'],
    ['Who exhibited all eight times?', 'Camille Pissarro.'],
    ['Who brought dots to the last show?', 'Seurat and Signac.'],
  ],
  recall: ['Gus9', '53532', 'The_C1', '52163', 'loge1', 'frost1', '62641', 'Imp1'],
  goodbye: 'Which picture stayed with you?',
};

// Short readings for the panel. Collection names follow public/museum/credits.md.
export const descriptions: Record<string, string> = {
  Le_D1: 'Two men in contemporary dress sit on the grass beside a woman looking straight out of the picture. Manet borrowed the arrangement of the three figures from a Renaissance print.\n\nThe painting hung in the Salon des Refusés in 1863.\n\n*Musée d’Orsay*',
  Oly1: 'Manet painted this canvas in 1863. Two years later it caused a scandal at the Paris Salon.\n\nAt the foot of the bed a black cat arches its back. Behind the bed a woman carries a bouquet wrapped in paper.\n\n*Musée d’Orsay*',
  The_F1: 'A young musician in uniform plays a fife. Against the grey ground, a small shadow at his feet is one of the few clues to where the floor begins.\n\n*Musée d’Orsay*',
  Imp1: 'An orange sun hangs over the port of Le Havre. Below it, short strokes of orange break up the reflection on the water.\n\nMonet showed this painting in 1874. The critic Louis Leroy picked up the word “impression” in its title, giving the group its nickname.\n\n*Musée Marmottan Monet*',
  Bou1: 'Monet looked down on this Paris boulevard from the studio of the photographer Nadar. The people on the pavement appear as short dark strokes between the trees.\n\nThe studio housed the first Impressionist exhibition in 1874.\n\n*Nelson-Atkins Museum of Art*',
  loge1: 'Two people share a theatre box. The woman has lowered her opera glasses. Behind her, the man raises his to look up across the theatre.\n\n*The Courtauld*',
};
