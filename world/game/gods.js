// The four altars that offer gifts and what they watch.
export const GODS = {
  hermes: { name: 'Hermes', altar: 'a-cross', deed: 'slipped' },
  poseidon: { name: 'Poseidon', altar: 'a-bay', deed: 'jumped' },
  zeus: { name: 'Zeus', altar: 'a-temple', deed: 'turned' },
  hephaestus: { name: 'Hephaestus', altar: 'a-watch', deed: 'blocked' },
};

export const WORDS = {
  hermes: {
    name: 'Unseen',
    watches: 'Hermes watches the blows you slip past, rolling or stepping aside.',
    voice: 'Hermes has watched you slip past their blows, and he is pleased.',
    gifts: [
      'A foe whose blow you slip loses sight of you: strike him then, as if from behind.',
      'He loses you for longer, and a foe who has not seen you hears you only from close by.',
      'When you slip a blow, every foe near you loses sight of you.',
    ],
  },
  poseidon: {
    name: 'Light limbs',
    watches: 'Poseidon watches the low blows you leap over.',
    voice: 'Poseidon has watched you leap the low blows, as his horses leap the waves.',
    gifts: [
      'After you leap a low blow, the blow you bring down from the air strikes harder.',
      'That blow strikes harder still, and every jump tires you less.',
      'Leap a low blow, and your blow from the air brings even a bronze-shield to his knees.',
    ],
  },
  zeus: {
    name: 'The dread',
    watches: 'Zeus watches the blows you turn aside with your shield.',
    voice: 'Zeus has watched you turn their blows aside. Far off, his thunder answers.',
    gifts: [
      'When you turn a blow, the foes close beside you flinch, and your favour grows faster.',
      'The dread reaches further, and your favour grows faster still.',
      'Turn one blow soon after another, and the foes around you lose heart and stand open.',
    ],
  },
  hephaestus: {
    name: 'The tempered shield',
    watches: 'Hephaestus watches the blows your shield holds.',
    voice: 'Hephaestus has watched your shield hold, as the shields he forges hold.',
    gifts: [
      "Your shield holds a blow for less strength, and the striker's arm is jarred.",
      'It holds for less still, and the blow jars him harder.',
      'A blow your shield holds is caught there: he stands open for your answer.',
    ],
  },
  progress: ['He has seen nothing yet.', 'He has seen a little.', 'He has seen much.', 'He is close to answering.'],
  kin: 'He knows you now. He does not say whose son you are.',
  warning: 'Only one god will know you. The others will stop at two gifts.',
  capped: "He watches still, but you walk another's road.",
  wait: 'It will wait for your next rest here.',
  elsewhere: altar => `At the ${altar.name}, something waits for you.`,
  hestia: 'Hestia takes no side. She counts how you fight. Each other god watches for one thing.',
  count: d => d.slipped + d.jumped + d.turned + d.blocked + d.finished ? `Blows slipped ${d.slipped}. Leapt ${d.jumped}. Turned ${d.turned}. Held ${d.blocked}. Foes finished ${d.finished}.` : 'So far there is nothing to count.',
  take: 'Take it', later: 'Not yet', sure: 'Yes, take it',
  heading: 'Gifts of the gods',
  row: (god, step) => `${GODS[god].name}, ${['first', 'second', 'third'][step - 1]} gift`,
};
