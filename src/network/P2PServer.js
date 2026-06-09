const WebSocket = require('ws');
const { Block } = require('../core/Block');
const { Transaction } = require('../core/Transaction');

class P2PServer {
  constructor(blockchain, port) {
    this.blockchain = blockchain;
    this.port = port;
    this.sockets = [];
    this.server = null;
  }

  listen() {
    this.server = new WebSocket.Server({ host: '127.0.0.1', port: this.port });
    this.server.on('connection', (socket) => this.connectSocket(socket));

    const originalClose = this.server.close.bind(this.server);
    this.server.close = (callback) => {
      for (const socket of this.sockets) {
        if (socket.readyState === WebSocket.OPEN) {
          socket.close();
        }
      }
      this.sockets = [];
      originalClose(callback);
    };

    setImmediate(() => {
      if (this.server?.address()) {
        this.server.emit('listening');
      }
    });
    return this;
  }

  connectSocket(socket) {
    this.sockets.push(socket);
    socket.on('message', (data) => this.handleMessage(socket, data));
    socket.on('close', () => {
      this.sockets = this.sockets.filter((peer) => peer !== socket);
    });
    this.sendChain(socket);
  }

  connectToPeer(host, port) {
    const socket = new WebSocket(`ws://${host}:${port}`);
    socket.on('open', () => this.connectSocket(socket));
    socket.on('error', () => {});
  }

  handleMessage(socket, data) {
    const message = JSON.parse(data.toString());

    if (message.type === 'CHAIN') {
      const chain = message.chain.map((block) => Block.fromJSON(block));
      this.blockchain.replaceChain(chain);
      return;
    }

    if (message.type === 'TRANSACTION') {
      try {
        const tx = Transaction.fromJSON(message.transaction);
        this.blockchain.addTransaction(tx);
      } catch {
        // Ignore invalid peer transactions.
      }
    }
  }

  broadcast(data) {
    for (const socket of this.sockets) {
      if (socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify(data));
      }
    }
  }

  broadcastTransaction(transaction) {
    this.broadcast({
      type: 'TRANSACTION',
      transaction: transaction.toJSON(),
    });
  }

  broadcastChain() {
    this.broadcast({
      type: 'CHAIN',
      chain: this.blockchain.chain.map((block) => block.toJSON()),
    });
  }

  sendChain(socket) {
    socket.send(
      JSON.stringify({
        type: 'CHAIN',
        chain: this.blockchain.chain.map((block) => block.toJSON()),
      })
    );
  }
}

module.exports = { P2PServer };
