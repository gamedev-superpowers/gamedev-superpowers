// Times are in milliseconds. Pass a random function with a seed to repeat a run exactly.
class BadNetwork {
  constructor({ roundTrip = 120, jitter = 20, loss = 0.05, random = Math.random } = {}) {
    Object.assign(this, { oneWay: roundTrip / 2, jitter, loss, random, onTheWay: [] });
  }

  send(now, packet) {
    if (this.random() < this.loss) return; // lost, and nobody tells the sender
    const delay = Math.max(1, this.oneWay + (this.random() * 2 - 1) * this.jitter);
    // A copy, so that later changes on the sender's side do not travel along.
    this.onTheWay.push({ arrives: now + delay, packet: structuredClone(packet) });
  }

  // Hands over what has arrived, in the order in which it arrived.
  receive(now, onPacket) {
    const here = this.onTheWay.filter((p) => p.arrives <= now).sort((a, b) => a.arrives - b.arrives);
    this.onTheWay = this.onTheWay.filter((p) => p.arrives > now);
    here.forEach((p) => onPacket(p.packet));
  }
}
