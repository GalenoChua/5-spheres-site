// Hand-written content for the countries tool. Everything here is either a
// correction to the generated data or a fact a person chose and sourced.
// Translations other than English are drafts for a native speaker to check.

// The 195: the 193 UN member states, plus the two UN observer states.
export const UN193 = `AD AE AF AG AL AM AO AR AT AU AZ BA BB BD BE BF BG BH BI BJ BN BO BR BS BT
BW BY BZ CA CD CF CG CH CI CL CM CN CO CR CU CV CY CZ DE DJ DK DM DO DZ EC EE EG ER ES ET FI FJ
FM FR GA GB GD GE GH GM GN GQ GR GT GW GY HN HR HT HU ID IE IL IN IQ IR IS IT JM JO JP KE KG KH
KI KM KN KP KR KW KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MG MH MK ML MM MN MR MT MU MV
MW MX MY MZ NA NE NG NI NL NO NP NR NZ OM PA PE PG PH PK PL PT PW PY QA RO RS RU RW SA SB SC SD
SE SG SI SK SL SM SN SO SR SS ST SV SY SZ TD TG TH TJ TL TM TN TO TR TT TV TZ UA UG US UY UZ VC
VE VN VU WS YE ZA ZM ZW`.split(/\s+/);
export const OBSERVERS = ['PS', 'VA'];

// Country names come from the browser's own list (CLDR). These replace the ones
// that read badly to a child: "&", "St.", brackets, "Territories".
export const NAME_FIX = {
  CG: { en: 'Republic of the Congo', pl: 'Kongo', zh: '刚果共和国', id: 'Republik Kongo', fr: 'République du Congo' },
  CD: { en: 'DR Congo', pl: 'Demokratyczna Republika Konga', zh: '刚果民主共和国', id: 'Republik Demokratik Kongo', fr: 'République démocratique du Congo' },
  MM: { en: 'Myanmar', pl: 'Mjanma', fr: 'Myanmar', id: 'Myanmar' },
  PS: { en: 'Palestine', pl: 'Palestyna', zh: '巴勒斯坦', id: 'Palestina', fr: 'Palestine' },
  VA: { fr: 'Vatican' },
  ST: { en: 'São Tomé and Príncipe' },
};

// One capital per country. Where Wikidata lists several, this is the one most
// school atlases teach. Israel and Palestine get no capital question at all:
// the status of Jerusalem is disputed and a seven-year-old's quiz is not the
// place to settle it.
export const NO_CAPITAL = ['IL', 'PS'];
export const CAPITAL_PICK = {
  BJ: 'Porto-Novo', BO: 'Sucre', ID: 'Jakarta', LK: 'Sri Jayawardenepura Kotte', MY: 'Kuala Lumpur',
  NL: 'Amsterdam', SZ: 'Mbabane', YE: 'Sanaa', ZA: 'Pretoria',
};
// Filled where Wikidata has no label in that language, or a label with extra words.
export const CAPITAL_FIX = {
  AG: { en: "Saint John's", zh: '圣约翰斯', id: "Saint John's" }, BB: { zh: '布里奇敦' }, BF: { zh: '瓦加杜古' },
  BO: { zh: '苏克雷', id: 'Sucre' }, CI: { zh: '亚穆苏克罗' }, DJ: { zh: '吉布提市', id: 'Djibouti' },
  EC: { zh: '基多' }, FM: { zh: '帕利基尔' }, GD: { en: "Saint George's", zh: '圣乔治', id: "Saint George's" },
  // Wikidata has Ciudad de la Paz, which is still being built. The government sits in Malabo.
  GQ: { en: 'Malabo', pl: 'Malabo', zh: '马拉博', id: 'Malabo', fr: 'Malabo' },
  GY: { zh: '乔治敦' }, HT: { zh: '太子港' }, IE: { zh: '都柏林' }, KM: { zh: '莫罗尼' }, KN: { zh: '巴斯特尔' },
  MA: { zh: '拉巴特' }, MR: { zh: '努瓦克肖特' }, MU: { zh: '路易港' }, MW: { zh: '利隆圭' },
  NO: { pl: 'Oslo', id: 'Oslo', fr: 'Oslo' }, OM: { zh: '马斯喀特' }, QA: { zh: '多哈' }, SC: { zh: '维多利亚', id: 'Victoria' },
  SO: { zh: '摩加迪沙' }, SR: { zh: '帕拉马里博' }, ST: { zh: '圣多美' }, TG: { zh: '洛美' }, TT: { zh: '西班牙港' },
  TV: { zh: '富纳富提' }, TZ: { zh: '多多马' }, VC: { zh: '金斯敦' }, YE: { zh: '萨那', id: 'Sanaa' }, NG: { id: 'Abuja' },
  BD: { zh: '达卡' }, CN: { zh: '北京' }, JP: { zh: '东京' }, LU: { zh: '卢森堡' }, TN: { zh: '突尼斯' },
  US: { zh: '华盛顿' }, NR: { en: 'Yaren', zh: '亚伦' }, BE: { id: 'Brussel' }, CR: { id: 'San José' }, SS: { id: 'Juba' },
  LK: { fr: 'Sri Jayawardenapura Kotte' }, MX: { fr: 'Mexico' },
};

// One continent each, as children are taught it.
export const CONTINENT_PICK = { RU: 'europe', TR: 'asia', KZ: 'asia', CY: 'europe', GE: 'asia', AM: 'asia', AZ: 'asia', EG: 'africa' };

// Only where the number is clear and official. Countries not listed get no line.
export const STATES = {
  US: { en: '50 states', pl: '50 stanów', zh: '50个州', id: '50 negara bagian', fr: '50 États' },
  DE: { en: '16 states', pl: '16 krajów związkowych', zh: '16个州', id: '16 negara bagian', fr: '16 Länder' },
  AU: { en: '6 states', pl: '6 stanów', zh: '6个州', id: '6 negara bagian', fr: '6 États' },
  IN: { en: '28 states', pl: '28 stanów', zh: '28个邦', id: '28 negara bagian', fr: '28 États' },
  BR: { en: '26 states', pl: '26 stanów', zh: '26个州', id: '26 negara bagian', fr: '26 États' },
  MY: { en: '13 states', pl: '13 stanów', zh: '13个州', id: '13 negara bagian', fr: '13 États' },
  MX: { en: '31 states', pl: '31 stanów', zh: '31个州', id: '31 negara bagian', fr: '31 États' },
  NG: { en: '36 states', pl: '36 stanów', zh: '36个州', id: '36 negara bagian', fr: '36 États' },
  AT: { en: '9 states', pl: '9 krajów związkowych', zh: '9个州', id: '9 negara bagian', fr: '9 Länder' },
  CA: { en: '10 provinces', pl: '10 prowincji', zh: '10个省', id: '10 provinsi', fr: '10 provinces' },
  AR: { en: '23 provinces', pl: '23 prowincje', zh: '23个省', id: '23 provinsi', fr: '23 provinces' },
  CH: { en: '26 cantons', pl: '26 kantonów', zh: '26个州', id: '26 kanton', fr: '26 cantons' },
};

// World records and big facts. One line, a child can say it back.
// src is where a parent can check it.
const W = 'https://en.wikipedia.org/wiki/';
export const RECORDS = {
  RU: [{ en: 'Russia is the biggest country in the world.', pl: 'Rosja to największy kraj na świecie.', zh: '俄罗斯是世界上面积最大的国家。', id: 'Rusia adalah negara terbesar di dunia.', fr: 'La Russie est le plus grand pays du monde.', src: W + 'List_of_countries_and_dependencies_by_area' },
       { en: 'Lake Baikal in Russia is the deepest lake in the world.', pl: 'Bajkał w Rosji to najgłębsze jezioro na świecie.', zh: '俄罗斯的贝加尔湖是世界上最深的湖。', id: 'Danau Baikal di Rusia adalah danau terdalam di dunia.', fr: 'Le lac Baïkal, en Russie, est le lac le plus profond du monde.', src: W + 'Lake_Baikal' }],
  VA: [{ en: 'Vatican City is the smallest country in the world.', pl: 'Watykan to najmniejszy kraj na świecie.', zh: '梵蒂冈是世界上面积最小的国家。', id: 'Vatikan adalah negara terkecil di dunia.', fr: 'Le Vatican est le plus petit pays du monde.', src: W + 'Vatican_City' }],
  VE: [{ en: 'Angel Falls in Venezuela is the highest waterfall in the world.', pl: 'Salto Ángel w Wenezueli to najwyższy wodospad na świecie.', zh: '委内瑞拉的天使瀑布是世界上最高的瀑布。', id: 'Air Terjun Angel di Venezuela adalah air terjun tertinggi di dunia.', fr: 'Le Salto Ángel, au Venezuela, est la plus haute chute d’eau du monde.', src: W + 'Angel_Falls' }],
  NP: [{ en: 'Mount Everest, the highest mountain in the world, is on the border of Nepal and China.', pl: 'Mount Everest, najwyższa góra świata, leży na granicy Nepalu i Chin.', zh: '世界最高峰珠穆朗玛峰位于尼泊尔和中国的边境上。', id: 'Gunung Everest, gunung tertinggi di dunia, ada di perbatasan Nepal dan Tiongkok.', fr: 'L’Everest, la plus haute montagne du monde, est à la frontière du Népal et de la Chine.', src: W + 'Mount_Everest' }],
  CN: [{ en: 'Mount Everest, the highest mountain in the world, is on the border of China and Nepal.', pl: 'Mount Everest, najwyższa góra świata, leży na granicy Chin i Nepalu.', zh: '世界最高峰珠穆朗玛峰位于中国和尼泊尔的边境上。', id: 'Gunung Everest, gunung tertinggi di dunia, ada di perbatasan Tiongkok dan Nepal.', fr: 'L’Everest, la plus haute montagne du monde, est à la frontière de la Chine et du Népal.', src: W + 'Mount_Everest' }],
  IN: [{ en: 'More people live in India than in any other country.', pl: 'W Indiach mieszka więcej ludzi niż w jakimkolwiek innym kraju.', zh: '印度是世界上人口最多的国家。', id: 'India adalah negara dengan penduduk terbanyak di dunia.', fr: 'L’Inde est le pays le plus peuplé du monde.', src: W + 'List_of_countries_by_population_(United_Nations)' }],
  ZM: [{ en: 'Victoria Falls, between Zambia and Zimbabwe, is the biggest curtain of falling water in the world.', pl: 'Wodospad Wiktorii, między Zambią a Zimbabwe, to największa ściana spadającej wody na świecie.', zh: '位于赞比亚和津巴布韦之间的维多利亚瀑布，是世界上最大的连续水帘。', id: 'Air Terjun Victoria, di antara Zambia dan Zimbabwe, adalah tirai air terjun terbesar di dunia.', fr: 'Les chutes Victoria, entre la Zambie et le Zimbabwe, forment le plus grand rideau d’eau du monde.', src: W + 'Victoria_Falls' }],
  ZW: [{ en: 'Victoria Falls, between Zimbabwe and Zambia, is the biggest curtain of falling water in the world.', pl: 'Wodospad Wiktorii, między Zimbabwe a Zambią, to największa ściana spadającej wody na świecie.', zh: '位于津巴布韦和赞比亚之间的维多利亚瀑布，是世界上最大的连续水帘。', id: 'Air Terjun Victoria, di antara Zimbabwe dan Zambia, adalah tirai air terjun terbesar di dunia.', fr: 'Les chutes Victoria, entre le Zimbabwe et la Zambie, forment le plus grand rideau d’eau du monde.', src: W + 'Victoria_Falls' }],
  JO: [{ en: 'The shore of the Dead Sea, on the edge of Jordan, is the lowest place on land.', pl: 'Brzeg Morza Martwego, przy Jordanii, to najniżej położone miejsce na lądzie.', zh: '约旦边上的死海湖岸是陆地上最低的地方。', id: 'Tepi Laut Mati, di Yordania, adalah tempat terendah di daratan.', fr: 'La rive de la mer Morte, en Jordanie, est l’endroit le plus bas sur la terre ferme.', src: W + 'Dead_Sea' }],
  CL: [{ en: 'The Atacama Desert in Chile is one of the driest places on Earth.', pl: 'Pustynia Atakama w Chile to jedno z najsuchszych miejsc na Ziemi.', zh: '智利的阿塔卡马沙漠是地球上最干燥的地方之一。', id: 'Gurun Atacama di Chili adalah salah satu tempat terkering di Bumi.', fr: 'Le désert d’Atacama, au Chili, est l’un des endroits les plus secs de la Terre.', src: W + 'Atacama_Desert' }],
  AU: [{ en: 'Australia is the only country that covers a whole continent.', pl: 'Australia to jedyny kraj, który zajmuje cały kontynent.', zh: '澳大利亚是唯一占据整个大陆的国家。', id: 'Australia adalah satu-satunya negara yang menempati satu benua penuh.', fr: 'L’Australie est le seul pays qui occupe tout un continent.', src: W + 'Australia_(continent)' }],
  ID: [{ en: 'Indonesia is the biggest country made only of islands.', pl: 'Indonezja to największy kraj złożony tylko z wysp.', zh: '印度尼西亚是世界上最大的群岛国家。', id: 'Indonesia adalah negara kepulauan terbesar di dunia.', fr: 'L’Indonésie est le plus grand pays formé uniquement d’îles.', src: W + 'Archipelagic_state' }],
  MC: [{ en: 'Monaco is the most crowded country in the world.', pl: 'Monako to najgęściej zaludniony kraj na świecie.', zh: '摩纳哥是世界上人口密度最高的国家。', id: 'Monako adalah negara terpadat di dunia.', fr: 'Monaco est le pays le plus densément peuplé du monde.', src: W + 'List_of_countries_and_dependencies_by_population_density' }],
  MN: [{ en: 'Mongolia has fewer people for its size than any other country.', pl: 'Mongolia ma najmniej ludzi na swoją wielkość ze wszystkich krajów.', zh: '蒙古是世界上人口密度最低的国家。', id: 'Mongolia adalah negara yang paling jarang penduduknya di dunia.', fr: 'La Mongolie est le pays le moins densément peuplé du monde.', src: W + 'List_of_countries_and_dependencies_by_population_density' }],
  CA: [{ en: 'Canada has the longest coastline of any country.', pl: 'Kanada ma najdłuższą linię brzegową ze wszystkich krajów.', zh: '加拿大是世界上海岸线最长的国家。', id: 'Kanada memiliki garis pantai terpanjang di dunia.', fr: 'Le Canada a le plus long littoral du monde.', src: W + 'List_of_countries_by_length_of_coastline' }],
  NZ: [{ en: 'In 1893 New Zealand became the first self-governing country where all women could vote.', pl: 'W 1893 roku Nowa Zelandia jako pierwszy samorządny kraj dała prawo głosu wszystkim kobietom.', zh: '1893年，新西兰成为第一个让所有女性都能投票的自治国家。', id: 'Pada tahun 1893, Selandia Baru menjadi negara berpemerintahan sendiri pertama di mana semua perempuan boleh memilih.', fr: 'En 1893, la Nouvelle-Zélande est devenue le premier pays autonome où toutes les femmes pouvaient voter.', src: W + 'Women%27s_suffrage_in_New_Zealand' }],
  MV: [{ en: 'The Maldives is the lowest country in the world.', pl: 'Malediwy to najniżej położony kraj na świecie.', zh: '马尔代夫是世界上地势最低的国家。', id: 'Maladewa adalah negara paling rendah di dunia.', fr: 'Les Maldives sont le pays le plus bas du monde.', src: W + 'Maldives' }],
  LS: [{ en: 'All of Lesotho is more than 1,000 metres above the sea.', pl: 'Całe Lesotho leży ponad 1000 metrów nad morzem.', zh: '莱索托全境海拔都在1000米以上。', id: 'Seluruh Lesotho berada lebih dari 1.000 meter di atas permukaan laut.', fr: 'Tout le Lesotho se trouve à plus de 1 000 mètres au-dessus de la mer.', src: W + 'Lesotho' }],
  SD: [{ en: 'Sudan has more pyramids than Egypt.', pl: 'Sudan ma więcej piramid niż Egipt.', zh: '苏丹的金字塔比埃及还多。', id: 'Sudan memiliki lebih banyak piramida daripada Mesir.', fr: 'Le Soudan compte plus de pyramides que l’Égypte.', src: W + 'Nubian_pyramids' }],
  KI: [{ en: 'Kiribati is the only country in all four halves of the world: north, south, east and west.', pl: 'Kiribati to jedyny kraj leżący we wszystkich czterech półkulach: północnej, południowej, wschodniej i zachodniej.', zh: '基里巴斯是唯一同时位于南、北、东、西四个半球的国家。', id: 'Kiribati adalah satu-satunya negara yang berada di keempat belahan bumi: utara, selatan, timur, dan barat.', fr: 'Kiribati est le seul pays situé dans les quatre hémisphères : nord, sud, est et ouest.', src: W + 'Kiribati' }],
  TZ: [{ en: 'Mount Kilimanjaro in Tanzania is the highest mountain in Africa.', pl: 'Kilimandżaro w Tanzanii to najwyższa góra Afryki.', zh: '坦桑尼亚的乞力马扎罗山是非洲最高的山。', id: 'Gunung Kilimanjaro di Tanzania adalah gunung tertinggi di Afrika.', fr: 'Le Kilimandjaro, en Tanzanie, est la plus haute montagne d’Afrique.', src: W + 'Mount_Kilimanjaro' }],
  AR: [{ en: 'Aconcagua in Argentina is the highest mountain in the Americas.', pl: 'Aconcagua w Argentynie to najwyższa góra obu Ameryk.', zh: '阿根廷的阿空加瓜山是美洲最高的山。', id: 'Aconcagua di Argentina adalah gunung tertinggi di benua Amerika.', fr: 'L’Aconcagua, en Argentine, est la plus haute montagne des Amériques.', src: W + 'Aconcagua' }],
  NL: [{ en: 'About a quarter of the Netherlands is below the level of the sea.', pl: 'Około jednej czwartej Holandii leży poniżej poziomu morza.', zh: '荷兰大约四分之一的土地低于海平面。', id: 'Sekitar seperempat wilayah Belanda berada di bawah permukaan laut.', fr: 'Environ un quart des Pays-Bas se trouve sous le niveau de la mer.', src: W + 'Geography_of_the_Netherlands' }],
  EG: [{ en: 'The Great Pyramid of Giza in Egypt is the only one of the Seven Wonders of the Ancient World still standing.', pl: 'Wielka Piramida w Gizie w Egipcie to jedyny z siedmiu cudów świata starożytnego, który wciąż stoi.', zh: '埃及的吉萨大金字塔是古代世界七大奇迹中唯一还存在的一个。', id: 'Piramida Agung Giza di Mesir adalah satu-satunya dari Tujuh Keajaiban Dunia Kuno yang masih berdiri.', fr: 'La grande pyramide de Gizeh, en Égypte, est la seule des Sept Merveilles du monde antique encore debout.', src: W + 'Great_Pyramid_of_Giza' }],
  BR: [{ en: 'Most of the Amazon, the biggest rainforest in the world, is in Brazil.', pl: 'Większość Amazonii, największego lasu deszczowego na świecie, leży w Brazylii.', zh: '世界上最大的雨林亚马孙雨林，大部分在巴西。', id: 'Sebagian besar Amazon, hutan hujan terbesar di dunia, ada di Brasil.', fr: 'La plus grande partie de l’Amazonie, la plus grande forêt tropicale du monde, se trouve au Brésil.', src: W + 'Amazon_rainforest' }],
  DZ: [{ en: 'Algeria is the biggest country in Africa.', pl: 'Algieria to największy kraj Afryki.', zh: '阿尔及利亚是非洲面积最大的国家。', id: 'Aljazair adalah negara terbesar di Afrika.', fr: 'L’Algérie est le plus grand pays d’Afrique.', src: W + 'Algeria' }],
  KZ: [{ en: 'Kazakhstan is the biggest country with no sea coast.', pl: 'Kazachstan to największy kraj bez dostępu do morza.', zh: '哈萨克斯坦是世界上最大的内陆国。', id: 'Kazakhstan adalah negara terbesar yang tidak punya pantai laut.', fr: 'Le Kazakhstan est le plus grand pays sans accès à la mer.', src: W + 'Landlocked_country' }],
};

// The Caspian Sea is the biggest lake in the world. Five countries share it.
const CASPIAN = { en: '{n} is on the shore of the Caspian Sea, the biggest lake in the world.', pl: '{n} leży nad Morzem Kaspijskim, największym jeziorem na świecie.', zh: '{n}在里海边上，里海是世界上最大的湖。', id: '{n} berada di tepi Laut Kaspia, danau terbesar di dunia.', fr: '{n} borde la mer Caspienne, le plus grand lac du monde.', src: W + 'Caspian_Sea', named: true };
for (const c of ['RU', 'KZ', 'TM', 'IR', 'AZ']) (RECORDS[c] = RECORDS[c] || []).push(CASPIAN);
