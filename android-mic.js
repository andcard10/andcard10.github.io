// Android voice input for the ElevenLabs WebSocket client.
// Open the audio graph on the tap and keep the same stream after the mic check.
window.SakuMicrophone = class {
  constructor(onLevel, onDevices, onFailure) {
    this.onLevel = onLevel;
    this.onDevices = onDevices;
    this.onFailure = onFailure;
    this.context = new AudioContext();
    this.listeners = new Set();
    this.muted = false;
    this.level = 0;
    this.rate = 0;
    this.version = 0;
  }

  async open() {
    const ctx = this.context;
    await Promise.all([
      ctx.resume(),
      ctx.audioWorklet.addModule('assets/call-input.js'),
      this.setDevice()
    ]);
    this.ensureOpen();
    this.processor = new AudioWorkletNode(ctx, 'saku-call-input', {
      channelCount: 1, channelCountMode: 'explicit', outputChannelCount: [1]
    });
    this.processor.onprocessorerror = () => this.onFailure(new Error('Audio processor stopped'));
    this.processor.port.onmessage = event => {
      if (this.closed) return;
      const [samples, rms] = event.data;
      this.level = this.muted ? 0 : rms;
      this.lastFrame = performance.now();
      this.onLevel(this.level);
      if (samples && !this.muted) {
        for (const listener of this.listeners) listener(event);
      }
    };
    // A connected output keeps the worklet rendering on mobile. Its output is
    // all zeros, so the visitor never hears their own microphone.
    this.processor.connect(ctx.destination);
    this.source.connect(this.processor);
  }

  ensureOpen() {
    if (this.closed) throw new DOMException('Call ended', 'AbortError');
    if (this.track?.readyState !== 'live') throw new Error('Microphone stopped');
  }

  getVolume() {
    if (this.muted || performance.now() - this.lastFrame > 250) return 0;
    return Math.min(1, this.level * 8);
  }

  begin({sampleRate, format}) {
    if (format !== 'pcm') throw new Error('Expected PCM input');
    this.rate = sampleRate;
    this.processor.port.postMessage({rate: this.rate, muted: this.muted});
  }

  addListener(listener) { this.listeners.add(listener); }
  removeListener(listener) { this.listeners.delete(listener); }
  isMuted() { return this.muted; }

  async setMuted(muted) {
    this.muted = muted;
    if (this.track) this.track.enabled = !muted;
    this.processor?.port.postMessage({rate: this.rate, muted});
  }

  releaseDevice() {
    if (this.track) {
      this.track.onended = null;
      this.track.stop();
    }
    this.source?.disconnect();
    this.level = 0;
  }

  async setDevice({inputDeviceId = this.deviceId, raw = false} = {}) {
    if (this.closed) return;
    const version = ++this.version;
    this.releaseDevice();
    const constraints = {
      echoCancellation: !raw, noiseSuppression: !raw, autoGainControl: !raw
    };
    if (inputDeviceId) constraints.deviceId = {exact: inputDeviceId};
    const stream = await navigator.mediaDevices.getUserMedia({audio: constraints});
    if (this.closed || version !== this.version) {
      stream.getTracks().forEach(track => track.stop());
      return;
    }
    this.track = stream.getAudioTracks()[0];
    this.track.enabled = !this.muted;
    this.track.onended = () => this.onFailure(new Error('Microphone disconnected'));
    this.deviceId = inputDeviceId;
    this.raw = raw;
    this.source = this.context.createMediaStreamSource(stream);
    if (this.processor) this.source.connect(this.processor);
    if (this.context.state !== 'running') await this.context.resume();
    navigator.mediaDevices.enumerateDevices().then(devices => {
      if (this.closed || version !== this.version) return;
      this.onDevices(devices.filter(device => device.kind === 'audioinput' && device.deviceId), this.deviceId);
    }).catch(() => {});
  }

  async close() {
    if (this.closed) return;
    this.closed = true;
    this.releaseDevice();
    this.listeners.clear();
    this.processor?.port.close();
    this.processor?.disconnect();
    await this.context.close().catch(() => {});
  }
};
