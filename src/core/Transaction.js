const { COINBASE_TX_ID } = require('../config');
const { hashObject } = require('../crypto/hash');
const { signData, verifySignature } = require('../crypto/keyPair');
const { UTXOSet } = require('./UTXOSet');

class Transaction {
  constructor(inputs = [], outputs = [], timestamp = Date.now()) {
    this.inputs = inputs;
    this.outputs = outputs;
    this.timestamp = timestamp;
    this.signatures = {};
    this.id = null;
  }

  static coinbase(recipientAddress, amount, timestamp = Date.now()) {
    const tx = new Transaction(
      [{ txId: COINBASE_TX_ID, outputIndex: 0, signature: null }],
      [{ address: recipientAddress, amount }],
      timestamp
    );
    tx.id = tx.calculateId();
    return tx;
  }

  static create(senderAddress, recipientAddress, amount, utxos, changeAddress) {
    let total = 0;
    const inputs = [];

    for (const utxo of utxos) {
      inputs.push({
        txId: utxo.txId,
        outputIndex: utxo.outputIndex,
        signature: null,
      });
      total += utxo.amount;
      if (total >= amount) break;
    }

    if (total < amount) {
      throw new Error('Insufficient balance');
    }

    const outputs = [{ address: recipientAddress, amount }];
    const change = total - amount;
    if (change > 0) {
      outputs.push({ address: changeAddress || senderAddress, amount: change });
    }

    const tx = new Transaction(inputs, outputs);
    tx.id = tx.calculateId();
    return tx;
  }

  calculateId() {
    return hashObject({
      inputs: this.inputs.map((input) => ({
        txId: input.txId,
        outputIndex: input.outputIndex,
      })),
      outputs: this.outputs,
      timestamp: this.timestamp,
    });
  }

  getSigningPayload(inputIndex) {
    return hashObject({
      id: this.id,
      inputIndex,
      inputs: this.inputs,
      outputs: this.outputs,
      timestamp: this.timestamp,
    });
  }

  sign(privateKey, publicKey) {
    if (this.isCoinbase()) {
      throw new Error('Cannot sign coinbase');
    }
    this.signatures._publicKey = publicKey;
    this.inputs.forEach((_, index) => {
      this.signatures[index] = signData(privateKey, this.getSigningPayload(index));
    });
  }

  verify() {
    if (this.isCoinbase()) return true;

    const publicKey = this.signatures._publicKey;
    if (!publicKey) return false;

    return this.inputs.every((_, index) =>
      verifySignature(publicKey, this.getSigningPayload(index), this.signatures[index])
    );
  }

  isCoinbase() {
    return this.inputs.length === 1 && this.inputs[0].txId === COINBASE_TX_ID;
  }

  spendFromSnapshot(utxoSnapshot) {
    for (const input of this.inputs) {
      const key = UTXOSet.key(input.txId, input.outputIndex);
      if (!utxoSnapshot.utxos.has(key)) {
        throw new Error('UTXO not found');
      }
      utxoSnapshot.utxos.delete(key);
    }
  }

  toJSON() {
    return {
      id: this.id,
      inputs: this.inputs,
      outputs: this.outputs,
      timestamp: this.timestamp,
      signatures: this.signatures,
    };
  }

  static fromJSON(data) {
    const tx = new Transaction(data.inputs, data.outputs, data.timestamp);
    tx.id = data.id;
    tx.signatures = data.signatures;
    return tx;
  }
}

module.exports = { Transaction };
