// Homepage content from the Home v4 design. Festival dates move with the lunar calendar,
// so they are shown as approximate ("≈") until the festival calendar feature confirms them.

export const MONTHS = {
  oct: {
    en: 'Oct',
    ne: 'असोज',
    name: 'October',
    number: 10,
    tip: 'Kathmandu empties for Dashain as everyone goes home. Shops close and buses fill, so book travel early.',
    list: [
      {
        when: '≈ Oct',
        name: 'Dashain',
        who: 'Across Nepal · 15 days',
        line: 'Tika and blessings from the elders, kites on every roof.',
      },
      {
        when: 'Late Oct',
        name: 'Tihar',
        who: 'Across Nepal · 5 days',
        line: 'Lamps on every step, and sisters’ tika for brothers.',
      },
    ],
  },
  nov: {
    en: 'Nov',
    ne: 'कात्तिक',
    name: 'November',
    number: 11,
    tip: 'For Chhath, go south to the Terai. The ponds of Janakpur fill before dawn.',
    list: [
      {
        when: 'Early Nov',
        name: 'Mha Puja',
        who: 'Newar · Kathmandu Valley',
        line: 'Worship of the self, on the Nepal Sambat new year.',
      },
      {
        when: '≈ Nov',
        name: 'Chhath',
        who: 'Maithil and Bhojpuri · Madhesh',
        line: 'Offerings to the setting and rising sun, standing in the water.',
      },
    ],
  },
  dec: {
    en: 'Dec',
    ne: 'मंसिर',
    name: 'December',
    number: 12,
    tip: 'Mangsir nights are cold, so pack layers. Yomari kitchens fill up fast, so ask early.',
    list: [
      {
        when: '≈ 23 Dec',
        name: 'Yomari Punhi',
        who: 'Newar · Kathmandu Valley',
        line: 'Rice-flour dumplings for the harvest full moon.',
      },
      {
        when: '≈ 23 Dec',
        name: 'Udhauli',
        who: 'Kirat Rai, Limbu, Yakkha · Eastern hills',
        line: 'Sakela dances as the season turns.',
      },
      {
        when: '30 Dec',
        name: 'Tamu Losar',
        who: 'Gurung · Pokhara and Gandaki',
        line: 'Gurung new year in traditional dress.',
      },
    ],
  },
  jan: {
    en: 'Jan',
    ne: 'माघ',
    name: 'January',
    number: 1,
    tip: 'When the hills are cold, the western Terai is warm. Maghi is the Tharu new year.',
    list: [
      {
        when: '≈ 15 Jan',
        name: 'Maghi',
        who: 'Tharu · Western Terai',
        line: 'River baths, dhikri and the year planned together.',
      },
      {
        when: 'Jan–Feb',
        name: 'Sonam Losar',
        who: 'Tamang · Hills around the valley',
        line: 'Tamang new year, with Tamang Selo music.',
      },
    ],
  },
  apr: {
    en: 'Apr',
    ne: 'बैशाख',
    name: 'April',
    number: 4,
    tip: 'Bisket Jatra in Bhaktapur gets crowded around the chariots. Your host knows the safe spots.',
    list: [
      {
        when: '≈ 14 Apr',
        name: 'Bisket Jatra',
        who: 'Newar · Bhaktapur',
        line: 'Chariots pulled through the old city for the new year.',
      },
      {
        when: 'Apr–May',
        name: 'Buddha Jayanti',
        who: 'Buddhist communities · Lumbini, Swayambhu',
        line: 'The Buddha’s birth, on the Baisakh full moon.',
      },
    ],
  },
};

export const FESTIVAL_STORIES = {
  dashain: {
    name: 'Dashain',
    accent: '#D9E36A',
    kind: 'jamara',
    chapters: [
      ['Ghatasthapana', 'Choose a family'],
      ['Fulpati', 'Choose your days'],
      ['Asthami · Navami', 'Get ready'],
      ['Vijaya Dashami', 'Receive tika'],
    ],
  },
  tihar: {
    name: 'Tihar',
    accent: '#FFB224',
    kind: 'diyo',
    chapters: [
      ['Kag Tihar', 'Choose a family'],
      ['Kukur Tihar', 'Choose your days'],
      ['Laxmi Puja', 'Get ready'],
      ['Mha Puja', 'Say namaste'],
      ['Bhai Tika', 'Confirm and pay'],
    ],
  },
  chhath: {
    name: 'Chhath',
    accent: '#FF7A3D',
    kind: 'sun',
    chapters: [
      ['Nahay Khay', 'Choose a family'],
      ['Kharna', 'Choose your days'],
      ['Sandhya Arghya', 'Get ready'],
      ['Usha Arghya', 'Confirm and pay'],
    ],
  },
  yomari: {
    name: 'Yomari Punhi',
    accent: '#F2E3B3',
    kind: 'moon',
    chapters: [
      ['Harvest', 'Choose a kitchen'],
      ['Folding', 'Get ready'],
      ['Full moon', 'Confirm and pay'],
    ],
  },
};

export const JOURNEY = [
  { left: '30%', top: 168, labelTop: 186, date: '18 Dec', title: 'Arrive in Kathmandu' },
  { left: '50%', top: 140, labelTop: 158, date: '19 Dec', title: 'A pot of your own, Bhaktapur' },
  {
    left: '68%',
    top: 84,
    labelTop: 106,
    date: '≈ 23 Dec · full moon',
    title: 'Yomari Punhi with a Newar family',
    highlight: true,
  },
  { left: '86%', top: 128, labelTop: 146, date: '26 Dec', title: 'Langtang, up to 4,773 m' },
];
