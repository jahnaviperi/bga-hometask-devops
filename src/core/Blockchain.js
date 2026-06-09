const {
  MINING_REWARD,
  DIFFICULTY_ADJUSTMENT_INTERVAL,
  TARGET_BLOCK_TIME_MS,
} = require('../config');
const { Block, createGenesisBlock } = require('./Block');
const { Mempool } = require('./Mempool');
const { Transaction } = require('./Transaction');
const { UTXOSet } = require('./UTXOSet');

class Blockchain {
  constructor(minerAddress, difficulty = 2) {
    this.difficulty = difficulty;
    this.mempool = new Mempool();
    this.utxoSet = new UTXOSet();
    this.chain = [];
    this.createGenesisBlock(minerAddress);
  }

  createGenesisBlock(minerAddress) {
    const coinbase = Transaction.coinbase(minerAddress, MINING_REWARD);
    const genesis = createGenesisBlock(coinbase, this.difficulty);
    genesis.mine();
    this.chain = [genesis];
    this.utxoSet.applyBlock(genesis.transactions);
  }

  getLatestBlock() {
    return this.chain[this.chain.length - 1];
  }

  getDifficultyForNextBlock() {
    const latest = this.getLatestBlock();

    if (
      latest.index > 0 &&
      (latest.index + 1) % DIFFICULTY_ADJUSTMENT_INTERVAL === 0
    ) {
      const startIndex = latest.index - DIFFICULTY_ADJUSTMENT_INTERVAL + 1;
      const startBlock = this.chain[startIndex];
      const elapsed = latest.timestamp - startBlock.timestamp;
      const expected = TARGET_BLOCK_TIME_MS * DIFFICULTY_ADJUSTMENT_INTERVAL;

      if (elapsed < expected / 2) {
        return latest.difficulty + 1;
      }
      if (elapsed > expected * 2) {
        return Math.max(1, latest.difficulty - 1);
      }
    }

    return latest.difficulty;
  }

  validateTransactionInContext(tx, utxoSnapshot = null) {
    if (tx.isCoinbase()) {
      return { valid: true };
    }

    const snapshot = utxoSnapshot || this.getUtxoSnapshotIncludingMempool(tx.id);
    let inputTotal = 0;

    for (const input of tx.inputs) {
      if (!snapshot.has(input.txId, input.outputIndex)) {
        return { valid: false, reason: 'Referenced UTXO not found' };
      }
      const key = UTXOSet.key(input.txId, input.outputIndex);
      inputTotal += snapshot.utxos.get(key).amount;
    }

    const outputTotal = tx.outputs.reduce((sum, output) => sum + output.amount, 0);
    if (outputTotal > inputTotal) {
      return { valid: false, reason: 'Outputs exceed inputs' };
    }

    if (!tx.verify()) {
      return { valid: false, reason: 'Invalid signature' };
    }

    return { valid: true };
  }

  getUtxoSnapshotIncludingMempool(excludeTxId = null) {
    const snapshot = this.utxoSet.clone();

    for (const tx of this.mempool.getPending()) {
      if (tx.id === excludeTxId) continue;
      try {
        snapshot.spend(tx);
      } catch {
        // Ignore mempool transactions that cannot be applied to the snapshot.
      }
    }

    return snapshot;
  }

  addTransaction(transaction) {
    const result = this.validateTransactionInContext(transaction);
    if (!result.valid) {
      throw new Error(result.reason);
    }
    this.mempool.add(transaction);
  }

  minePendingTransactions(minerAddress) {
    const pending = this.mempool.getPending();
    const difficulty = this.getDifficultyForNextBlock();
    const coinbase = Transaction.coinbase(
      minerAddress,
      MINING_REWARD,
      Date.now() + this.chain.length
    );
    const transactions = [coinbase, ...pending];

    const block = new Block(
      this.chain.length,
      Date.now(),
      transactions,
      this.getLatestBlock().hash,
      0,
      difficulty
    );
    block.mine();

    this.chain.push(block);
    this.utxoSet.applyBlock(transactions);
    this.mempool.removeMany(pending.map((tx) => tx.id));

    return block;
  }

  isChainValid() {
    if (this.chain.length === 0) {
      return false;
    }

    const tempUtxo = new UTXOSet();

    for (let i = 0; i < this.chain.length; i++) {
      const block = this.chain[i];
      const previous = i > 0 ? this.chain[i - 1] : null;

      if (!block.isValid(previous)) {
        return false;
      }

      for (const tx of block.transactions) {
        const result = this.validateTransactionInContext(tx, tempUtxo);
        if (!result.valid) {
          return false;
        }
      }

      tempUtxo.applyBlock(block.transactions);
    }

    return true;
  }

  getBalance(address) {
    return this.utxoSet.getBalance(address);
  }

  replaceChain(newChain) {
    if (newChain.length <= this.chain.length) {
      return false;
    }

    const blocks = newChain.map((block) =>
      block instanceof Block ? block : Block.fromJSON(block)
    );

    const tempUtxo = new UTXOSet();

    for (let i = 0; i < blocks.length; i++) {
      const block = blocks[i];
      const previous = i > 0 ? blocks[i - 1] : null;

      if (!block.isValid(previous)) {
        return false;
      }

      for (const tx of block.transactions) {
        const result = this.validateTransactionInContext(tx, tempUtxo);
        if (!result.valid) {
          return false;
        }
      }

      tempUtxo.applyBlock(block.transactions);
    }

    this.chain = blocks;
    this.utxoSet = tempUtxo;
    this.mempool.clear();
    return true;
  }

  toJSON() {
    return {
      difficulty: this.difficulty,
      chain: this.chain.map((block) => block.toJSON()),
      utxoSet: this.utxoSet.toJSON(),
    };
  }

  static fromJSON(data, minerAddress) {
    const blockchain = new Blockchain(minerAddress, data.difficulty);
    blockchain.chain = data.chain.map((block) => Block.fromJSON(block));
    blockchain.utxoSet = UTXOSet.fromJSON(data.utxoSet);
    blockchain.mempool.clear();
    return blockchain;
  }
}

module.exports = { Blockchain };
