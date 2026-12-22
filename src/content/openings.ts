/** The 26 traditional opening patterns. Black H8, White H9 (direct) or I9 (indirect), then Black's third stone. */
export interface Opening { code: string; name: string; kanji: string; w: string; b: string; view: string }

const D = 'H9', I = 'I9';
const WIN = 'Winning for Black', PLUS = 'Better for Black', EVEN_B = 'Slightly better for Black';
const EVEN = 'Close to even', EVEN_W = 'Slightly better for White', LOSS = 'Winning for White';
const rows: [string, string, string, string, string, string][] = [
  ['D1', 'Kansei', '寒星', D, 'H10', WIN], ['D2', 'Keigetsu', '渓月', D, 'I10', WIN], ['D3', 'Sosei', '疎星', D, 'J10', EVEN],
  ['D4', 'Kagetsu', '花月', D, 'I9', WIN], ['D5', 'Zangetsu', '残月', D, 'J9', PLUS], ['D6', 'Ugetsu', '雨月', D, 'I8', WIN],
  ['D7', 'Kinsei', '金星', D, 'J8', WIN], ['D8', 'Shogetsu', '松月', D, 'H7', EVEN_B], ['D9', 'Kyugetsu', '丘月', D, 'I7', EVEN_B],
  ['D10', 'Shingetsu', '新月', D, 'J7', PLUS], ['D11', 'Zuisei', '瑞星', D, 'H6', EVEN], ['D12', 'Sangetsu', '山月', D, 'I6', PLUS],
  ['D13', 'Yusei', '遊星', D, 'J6', LOSS],
  ['I1', 'Chosei', '長星', I, 'J10', EVEN], ['I2', 'Kyogetsu', '峡月', I, 'J9', WIN], ['I3', 'Kosei', '恒星', I, 'J8', WIN],
  ['I4', 'Suigetsu', '水月', I, 'J7', WIN], ['I5', 'Ryusei', '流星', I, 'J6', EVEN_W], ['I6', 'Ungetsu', '雲月', I, 'I8', WIN],
  ['I7', 'Hogetsu', '浦月', I, 'I7', WIN], ['I8', 'Rangetsu', '嵐月', I, 'I6', WIN], ['I9', 'Gingetsu', '銀月', I, 'H7', PLUS],
  ['I10', 'Myojo', '明星', I, 'H6', WIN], ['I11', 'Shagetsu', '斜月', I, 'G7', EVEN_B], ['I12', 'Meigetsu', '名月', I, 'G6', PLUS],
  ['I13', 'Suisei', '彗星', I, 'F6', LOSS],
];
export const OPENINGS: Opening[] = rows.map(([code, name, kanji, w, b, view]) => ({ code, name, kanji, w, b, view }));
