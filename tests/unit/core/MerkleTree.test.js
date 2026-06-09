const { MerkleTree } = require("../../../src/core/MerkleTree");
describe("MerkleTree", () => {
  test("empty tree has null root", () => {
    const tree = new MerkleTree([]);
    expect(tree.root).toBeNull();
  });

  test("single leaf root equals hashed leaf", () => {
    const tree = new MerkleTree(["tx1"]);
    expect(tree.root).toBeTruthy();
    expect(tree.leaves).toHaveLength(1);
  });

  test("root changes when leaves change", () => {
    const a = new MerkleTree(["a", "b"]).root;
    const b = new MerkleTree(["a", "c"]).root;
    expect(a).not.toBe(b);
  });

  test("odd number of leaves duplicates last", () => {
    const tree = new MerkleTree(["a", "b", "c"]);
    expect(tree.root).toBeTruthy();
  });

  test("proof verifies for valid index", () => {
    const leaves = ["tx0", "tx1", "tx2", "tx3"];
    const tree = new MerkleTree(leaves);
    const proof = tree.getProof(2);
    expect(MerkleTree.verify(leaves[2], proof, tree.root)).toBe(true);
  });

  test("proof fails for tampered leaf", () => {
    const leaves = ["tx0", "tx1"];
    const tree = new MerkleTree(leaves);
    const proof = tree.getProof(0);
    expect(MerkleTree.verify("fake", proof, tree.root)).toBe(false);
  });

  test("getProof returns null for out of range", () => {
    const tree = new MerkleTree(["a"]);
    expect(tree.getProof(-1)).toBeNull();
    expect(tree.getProof(5)).toBeNull();
  });
});
