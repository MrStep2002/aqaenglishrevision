// Give each existing word alternatives with different meanings. In particular,
// keep near synonyms (e.g. contrite and penitent) out of the same question.
const choiceGroups = [
  'challenge|echo|contrast', 'criticise|echo|contrast', 'dialogue|simile|repetition',
  'tone|narrator|apprentice', 'clerk|bed-curtains|dialogue', 'affectionate|bleak|cautious',
  'appalled|generous|isolated', 'compassionate|defensive|eerie', 'tender|defensive|vulnerable',
  'characterisation|metaphor|direct address', 'connotation|redemption|irony',
  'dehumanise|foreshadow|symbolise', 'evoke|undermine|dehumanise', 'emphasise|dehumanise|imply',
  'imagery|redemption|personification', 'charwoman|ledger|counting-house',
  'comforter|gruel|shilling', 'laundress|undertaker|workhouse', 'want|humbug|comforter',
  'abundant|miserly|forlorn', 'alienated|communal|indignant', 'benevolent|sceptical|oppressive',
  'callous|jovial|receptive', 'complacent|remorseful|exuberant', 'desolate|jovial|dignified',
  'destitute|indifferent|resilient', 'dismissive|melancholy|frugal', 'estranged|grotesque|solemn',
  'forbidding|receptive|materialistic', 'ominous|communal|frugal',
  'allegory|allusion|semantic field', 'cyclical structure|foil|pathos', 'juxtaposition|motif|foil',
  'copper|cravat|half-a-crown', 'milliner|treadmill|Poor Law', 'poulterer|stave|cravat',
  'avaricious|contrite|convivial', 'covetous|penitent|precarious',
].map(line => line.split('|'));

// The arcade games use the same hand-picked alternatives for the vocabulary bank.
export function vocabularyAlternatives(word) {
  const key = word.toLowerCase();
  return [...new Set(choiceGroups.filter(group => group.some(item => item.toLowerCase() === key)).flat())]
    .filter(item => item.toLowerCase() !== key);
}
