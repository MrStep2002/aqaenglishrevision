const path = require('node:path');
const readWall = require('../../tools/banks/connectingWallBank');
module.exports = async () => ({
  wallBank: await readWall(path.join(__dirname, '../assets/data/an-inspector-calls/staff-connecting-wall.csv'))
});
