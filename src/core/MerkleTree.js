const { sha256 } = require('../crypto/hash');

class MerkleTree {
  constructor(leaves = []) {
    this.leaves = leaves.map((leaf) => sha256(leaf));
    this.layers = [this.leaves];
    this.root = null;

    if (leaves.length === 0) {
      return;
    }

    let layer = this.leaves;
    while (layer.length > 1) {
      const next = [];
      for (let i = 0; i < layer.length; i += 2) {
        const left = layer[i];
        const right = i + 1 < layer.length ? layer[i + 1] : left;
        next.push(sha256(left + right));
      }
      this.layers.push(next);
      layer = next;
    }
    this.root = layer[0];
  }

  getProof(index) {
    if (index < 0 || index >= this.leaves.length) return null;

    const proof = [];
    let idx = index;

    for (let i = 0; i < this.layers.length - 1; i++) {
      const layer = this.layers[i];
      const isRight = idx % 2 === 1;
      const siblingIdx = isRight ? idx - 1 : idx + 1;
      const sibling = siblingIdx < layer.length ? layer[siblingIdx] : layer[idx];
      proof.push({ hash: sibling, position: isRight ? 'left' : 'right' });
      idx = Math.floor(idx / 2);
    }

    return proof;
  }

  static verify(leaf, proof, root) {
    if (!proof || !root) return false;

    let hash = sha256(leaf);
    for (const step of proof) {
      hash =
        step.position === 'left'
          ? sha256(step.hash + hash)
          : sha256(hash + step.hash);
    }
    return hash === root;
  }
}

module.exports = { MerkleTree };
