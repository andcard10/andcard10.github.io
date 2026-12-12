// Native-rate mono capture. The output of the audio graph stays silent.
// During the local mic check only the level leaves the audio thread.
class CallMicrophone extends AudioWorkletProcessor {
  constructor() {
    super();
    this.rate = 0;
    this.reset();
    this.port.onmessage = ({data}) => {
      this.rate = data.rate;
      this.muted = data.muted;
      this.reset();
    };
  }

  reset() {
    this.energy = this.count = this.phase = this.sum = this.position = 0;
    this.samples = this.rate ? new Int16Array(Math.round(this.rate / 40)) : null;
  }

  process(inputs) {
    const channel = inputs[0][0];
    if (!channel) return true;
    for (let i = 0; i < channel.length; i++) {
      const sample = this.muted ? 0 : channel[i];
      this.energy += sample * sample;
      this.count++;
      if (!this.rate) {
        if (this.count >= sampleRate / 40) this.publish();
        continue;
      }
      // Average each destination sample interval, keeping fractional samples
      // between blocks (e.g. 44.1 kHz input to 16 kHz PCM).
      let remaining = this.rate;
      while (remaining > 0) {
        const width = Math.min(remaining, sampleRate - this.phase);
        this.sum += sample * width;
        this.phase += width;
        remaining -= width;
        if (this.phase === sampleRate) {
          const value = Math.max(-1, Math.min(1, this.sum / sampleRate));
          this.samples[this.position++] = Math.round(value * 32767);
          this.phase = this.sum = 0;
          if (this.position === this.samples.length) this.publish();
        }
      }
    }
    return true;
  }

  publish() {
    const rms = Math.sqrt(this.energy / Math.max(1, this.count));
    this.port.postMessage([this.samples, rms]);
    this.energy = this.count = this.position = 0;
  }
}

registerProcessor('saku-call-input', CallMicrophone);
