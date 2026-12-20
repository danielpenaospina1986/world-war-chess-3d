// Juego en línea entre dos aparatos: conexión directa (WebRTC) usando PeerJS.
// Uno crea la sala y recibe un código; el otro entra con ese código.
// Para pruebas locales se puede usar ?red=local (BroadcastChannel entre pestañas del mismo navegador).

const PREFIX = 'wwchess3d-simon-';
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function randomCode(len = 5) {
  let s = '';
  for (let i = 0; i < len; i++) s += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  return s;
}

export function normalizeCode(code) {
  return (code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
}

// Interfaz común: { send(msg), onMessage(cb), onStatus(cb), close() }
class Emitter {
  constructor() { this.msgCbs = []; this.statusCbs = []; }
  onMessage(cb) { this.msgCbs.push(cb); }
  onStatus(cb) { this.statusCbs.push(cb); }
  _msg(m) { this.msgCbs.forEach((cb) => cb(m)); }
  _status(s, info) { this.statusCbs.forEach((cb) => cb(s, info)); }
}

// ---------- PeerJS ----------
class PeerLink extends Emitter {
  constructor(role, code) {
    super();
    this.role = role; this.code = code; this.conn = null; this.closed = false;
    if (!window.Peer) { setTimeout(() => this._status('error', 'No se pudo cargar la conexión en línea.'), 0); return; }
    this._start();
  }

  _start() {
    const opts = { debug: 0, config: { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }] } };
    this.peer = this.role === 'host' ? new window.Peer(PREFIX + this.code, opts) : new window.Peer(opts);
    this.peer.on('open', () => {
      if (this.role === 'host') this._status('waiting');
      else this._connect();
    });
    this.peer.on('connection', (conn) => {
      if (this.role !== 'host') return;
      if (this.conn) { try { this.conn.close(); } catch (e) {} }
      this._wire(conn);
    });
    this.peer.on('disconnected', () => { if (!this.closed) { try { this.peer.reconnect(); } catch (e) {} } });
    this.peer.on('error', (err) => {
      const type = err && err.type;
      if (type === 'unavailable-id') this._status('error', 'Ese código ya está en uso. Crea una sala nueva.');
      else if (type === 'peer-unavailable') this._status('error', 'No encontré esa sala. Revisa el código o pide que la creen de nuevo.');
      else if (type === 'network' || type === 'server-error' || type === 'socket-error') this._status('error', 'Problema de internet al conectar. Intenta de nuevo.');
      else this._status('error', 'Error de conexión (' + (type || 'desconocido') + ').');
    });
  }

  _connect() {
    const conn = this.peer.connect(PREFIX + this.code, { reliable: true });
    this._wire(conn);
  }

  _wire(conn) {
    this.conn = conn;
    conn.on('open', () => this._status('connected'));
    conn.on('data', (d) => this._msg(d));
    conn.on('close', () => { if (this.conn === conn && !this.closed) this._status('lost'); });
    conn.on('error', () => { if (this.conn === conn && !this.closed) this._status('lost'); });
  }

  retry() {
    if (this.role === 'guest' && this.peer && !this.peer.destroyed) this._connect();
  }

  send(m) { if (this.conn && this.conn.open) this.conn.send(m); }
  close() { this.closed = true; try { this.peer && this.peer.destroy(); } catch (e) {} }
}

// ---------- BroadcastChannel (solo pruebas) ----------
class LocalLink extends Emitter {
  constructor(role, code) {
    super();
    this.role = role;
    this.ch = new BroadcastChannel(PREFIX + code);
    this.ch.onmessage = (e) => {
      const { from, data } = e.data;
      if (from === this.role) return;
      if (data && data.t === '__hello') {
        if (!this.connected) { this.connected = true; this._status('connected'); }
        if (data.reply) this.ch.postMessage({ from: this.role, data: { t: '__hello', reply: false } });
        return;
      }
      this._msg(data);
    };
    setTimeout(() => {
      if (role === 'host') this._status('waiting');
      this.ch.postMessage({ from: this.role, data: { t: '__hello', reply: true } });
    }, 50);
  }
  retry() { this.ch.postMessage({ from: this.role, data: { t: '__hello', reply: true } }); }
  send(m) { this.ch.postMessage({ from: this.role, data: m }); }
  close() { this.ch.close(); }
}

export function createLink(role, code) {
  const local = new URLSearchParams(location.search).get('red') === 'local';
  return local ? new LocalLink(role, code) : new PeerLink(role, code);
}
