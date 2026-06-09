const fs = require('node:fs/promises');
const { Blockchain } = require('../core/Blockchain');

async function saveChain(filePath, blockchain) {
  await fs.writeFile(filePath, JSON.stringify(blockchain.toJSON(), null, 2), 'utf8');
}

async function loadChain(filePath, minerAddress) {
  const raw = await fs.readFile(filePath, 'utf8');
  const data = JSON.parse(raw);
  return Blockchain.fromJSON(data, minerAddress);
}

module.exports = { saveChain, loadChain };
