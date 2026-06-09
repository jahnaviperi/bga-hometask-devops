const { hashObject, meetsDifficulty } = require('../crypto/hash');
const { MerkleTree } = require('./MerkleTree');

class Block {
  constructor(
    index,
    timestamp,
    transactions,
    previousHash,
    nonce = 0,
    difficulty = 2,
    hash = null
  ) {
    this.index = index;
    this.timestamp = timestamp;
    this.transactions = transactions;
    this.previousHash = previousHash;
    this.nonce = nonce;
    this.difficulty = difficulty;
    this.merkleRoot = null;
    this.hash = hash;
  }

  computeMerkleRoot() {
    const leaves = this.transactions.map((tx) => tx.id || tx.calculateId());
    const tree = new MerkleTree(leaves);
    this.merkleRoot = tree.root;
    return this.merkleRoot;
  }

  calculateHash() {
    if (!this.merkleRoot) {
      this.computeMerkleRoot();
    }

    this.hash = hashObject({
      index: this.index,
      timestamp: this.timestamp,
      transactions: this.transactions.map((tx) => tx.id),
      previousHash: this.previousHash,
      nonce: this.nonce,
      difficulty: this.difficulty,
      merkleRoot: this.merkleRoot,
    });

    return this.hash;
  }

  mine() {
    this.computeMerkleRoot();

    do {
      this.calculateHash();
      if (meetsDifficulty(this.hash, this.difficulty)) {
        break;
      }
      this.nonce += 1;
    } while (true);
  }

  isValid(previousBlock) {
    if (!meetsDifficulty(this.hash, this.difficulty)) {
      return false;
    }

    if (this.calculateHash() !== this.hash) {
      return false;
    }

    const tree = new MerkleTree(this.transactions.map((tx) => tx.id));
    if (this.merkleRoot !== tree.root) {
      return false;
    }

    if (previousBlock === null) {
      return this.index === 0 && this.previousHash === '0';
    }

    if (this.previousHash !== previousBlock.hash) {
      return false;
    }

    if (this.index !== previousBlock.index + 1) {
      return false;
    }

    return true;
  }

  toJSON() {
    return {
      index: this.index,
      timestamp: this.timestamp,
      transactions: this.transactions.map((tx) => tx.toJSON()),
      previousHash: this.previousHash,
      nonce: this.nonce,
      difficulty: this.difficulty,
      merkleRoot: this.merkleRoot,
      hash: this.hash,
    };
  }

  static fromJSON(data) {
    const { Transaction } = require('./Transaction');
    const transactions = data.transactions.map((tx) => Transaction.fromJSON(tx));
    const block = new Block(
      data.index,
      data.timestamp,
      transactions,
      data.previousHash,
      data.nonce,
      data.difficulty,
      data.hash
    );
    block.merkleRoot = data.merkleRoot;
    return block;
  }
}

function createGenesisBlock(coinbaseTx, difficulty = 2) {
  const block = new Block(0, Date.now(), [coinbaseTx], '0', 0, difficulty);
  block.computeMerkleRoot();
  block.calculateHash();
  return block;
}

module.exports = { Block, createGenesisBlock };
