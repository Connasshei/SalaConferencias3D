import { computePeerAudioMix, type AudioActorContext } from '../shared/officePhysics';
import type { ConnectedActor, PlayerProfile, SimulationSession } from '../shared/types';

export function enrichAudioActor(
  actor: ConnectedActor,
  players: PlayerProfile[]
): AudioActorContext {
  const player = actor.playerId ? players.find((p) => p.id === actor.playerId) : undefined;
  return {
    clientId: actor.clientId,
    role: actor.role,
    teamRole: player?.teamRole ?? actor.teamRole,
    room: player?.room ?? actor.room,
    x: player?.x ?? actor.x,
    z: player?.z ?? actor.z,
    voiceChannel: actor.voiceChannel,
    directTargetClientId: actor.directTargetClientId,
    listenMode: actor.listenMode,
    listenTargetClientIds: actor.listenTargetClientIds,
  };
}

type SignalSender = (payload: {
  type: 'rtc:offer' | 'rtc:answer' | 'rtc:ice';
  toClientId: string;
  sdp?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
}) => void;

interface PeerEntry {
  remoteId: string;
  pc: RTCPeerConnection;
  audioEl: HTMLAudioElement;
  transceiver: RTCRtpTransceiver | null;
  makingOffer: boolean;
  isInitiator: boolean;
  pendingCandidates: RTCIceCandidateInit[];
  remoteStream: MediaStream | null;
}

export const ICE_SERVERS: RTCIceServer[] = [
  { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
];

const RTC_CONFIG: RTCConfiguration = {
  iceServers: ICE_SERVERS,
};

export class VoiceAudioManager {
  private localStream: MediaStream | null = null;
  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private analyserSource: MediaStreamAudioSourceNode | null = null;
  private analyserStream: MediaStream | null = null;
  private meterInterval: number | null = null;
  private peers = new Map<string, PeerEntry>();
  private myClientId = '';
  private sendSignal: SignalSender | null = null;
  private lastSpeaking = false;

  onVolumeLevel?: (level: number) => void;
  onSpeakingChange?: (speaking: boolean) => void;

  setSignaling(myClientId: string, sendSignal: SignalSender) {
    this.myClientId = myClientId;
    this.sendSignal = sendSignal;
    for (const [remoteId, entry] of this.peers.entries()) {
      entry.isInitiator = myClientId < remoteId;
    }
  }

  hasActiveMic(): boolean {
    return Boolean(this.localStream && this.localStream.getAudioTracks().some((t) => t.enabled));
  }

  async startMic(): Promise<{ ok: boolean; error?: string }> {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      return {
        ok: false,
        error: 'Este navegador no soporta captura de micrófono; usa el chat escrito.',
      };
    }
    try {
      if (!this.localStream) {
        this.localStream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
      } else {
        for (const track of this.localStream.getAudioTracks()) {
          track.enabled = true;
        }
      }

      // Start VU meter analysis once per local stream
      this.startAnalyser(this.localStream);

      // Attach audio track to the always-present audio transceiver of each peer (no renegotiation needed)
      const localTrack = this.localStream.getAudioTracks()[0] ?? null;
      for (const entry of this.peers.values()) {
        if (!entry.transceiver) {
          entry.transceiver = entry.pc.addTransceiver('audio', { direction: 'sendrecv' });
        }
        if (localTrack) {
          try {
            await entry.transceiver.sender.replaceTrack(localTrack);
          } catch (err) {
            console.debug('[voice] replaceTrack failed', entry.remoteId, err);
          }
        }
      }

      return { ok: true };
    } catch {
      return {
        ok: false,
        error: 'No se pudo acceder al micrófono (permiso denegado o dispositivo no disponible).',
      };
    }
  }

  stopMic() {
    // Keep peer connections and transceivers alive; just detach the local audio track
    for (const entry of this.peers.values()) {
      if (entry.transceiver) {
        void entry.transceiver.sender.replaceTrack(null).catch((err) => {
          console.debug('[voice] replaceTrack(null) failed', entry.remoteId, err);
        });
      }
    }
    if (this.localStream) {
      for (const track of this.localStream.getAudioTracks()) {
        track.stop();
      }
      this.localStream = null;
    }
    this.stopAnalyser();
    this.onVolumeLevel?.(0);
    if (this.lastSpeaking) {
      this.lastSpeaking = false;
      this.onSpeakingChange?.(false);
    }
  }

  private stopAnalyser() {
    if (this.meterInterval !== null) {
      clearInterval(this.meterInterval);
      this.meterInterval = null;
    }
    if (this.analyserSource) {
      try {
        this.analyserSource.disconnect();
      } catch {
        // Already disconnected
      }
      this.analyserSource = null;
    }
    if (this.analyser) {
      try {
        this.analyser.disconnect();
      } catch {
        // Already disconnected
      }
      this.analyser = null;
    }
    this.analyserStream = null;
  }

  private startAnalyser(stream: MediaStream) {
    if (this.analyser && this.analyserStream === stream && this.meterInterval !== null) {
      return;
    }
    this.stopAnalyser();
    try {
      if (!this.audioCtx) {
        this.audioCtx = new AudioContext();
      }
      if (this.audioCtx.state === 'suspended') {
        void this.audioCtx.resume();
      }
      const src = this.audioCtx.createMediaStreamSource(stream);
      const analyser = this.audioCtx.createAnalyser();
      analyser.fftSize = 256;
      src.connect(analyser);
      this.analyserSource = src;
      this.analyser = analyser;
      this.analyserStream = stream;

      const data = new Uint8Array(analyser.frequencyBinCount);
      this.meterInterval = window.setInterval(() => {
        if (!this.analyser) return;
        this.analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) sum += data[i];
        const avg = sum / data.length;
        const pct = Math.min(100, Math.round((avg / 90) * 100));
        this.onVolumeLevel?.(pct);
        const speaking = pct > 10;
        if (speaking !== this.lastSpeaking) {
          this.lastSpeaking = speaking;
          this.onSpeakingChange?.(speaking);
        }
      }, 90);
    } catch {
      // Ignore AudioContext restriction errors
    }
  }

  async playSpeakerTestTone(): Promise<{ ok: boolean; error?: string }> {
    try {
      if (!this.audioCtx) {
        this.audioCtx = new AudioContext();
      }
      if (this.audioCtx.state === 'suspended') {
        await this.audioCtx.resume();
      }
      const ctx = this.audioCtx;
      const now = ctx.currentTime;
      const notes = [523.25, 659.25];
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.14);
        gain.gain.setValueAtTime(0.001, now + i * 0.14);
        gain.gain.exponentialRampToValueAtTime(0.12, now + i * 0.14 + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.14 + 0.25);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.14);
        osc.stop(now + i * 0.14 + 0.27);
      });
      return { ok: true };
    } catch {
      return { ok: false, error: 'No se pudo reproducir el tono de prueba.' };
    }
  }

  async recordAndPlaybackTest(): Promise<{ ok: boolean; error?: string }> {
    const micResult = await this.startMic();
    if (!micResult.ok || !this.localStream) {
      return micResult;
    }
    if (typeof MediaRecorder === 'undefined') {
      return { ok: false, error: 'Grabación local no soportada en este navegador.' };
    }
    return new Promise((resolve) => {
      try {
        const chunks: BlobPart[] = [];
        const rec = new MediaRecorder(this.localStream!);
        rec.ondataavailable = (ev) => {
          if (ev.data.size > 0) chunks.push(ev.data);
        };
        rec.onstop = () => {
          const blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
          const url = URL.createObjectURL(blob);
          const audio = new Audio(url);
          audio.onended = () => URL.revokeObjectURL(url);
          audio.play().catch(() => {});
          resolve({ ok: true });
        };
        rec.start();
        window.setTimeout(() => {
          if (rec.state !== 'inactive') rec.stop();
        }, 2300);
      } catch {
        resolve({ ok: false, error: 'Error al probar grabación del micrófono.' });
      }
    });
  }

  private getOrCreatePeer(remoteClientId: string): PeerEntry {
    const existing = this.peers.get(remoteClientId);
    if (existing) return existing;

    const pc = new RTCPeerConnection(RTC_CONFIG);
    const audioEl = document.createElement('audio');
    audioEl.autoplay = true;
    audioEl.setAttribute('playsinline', 'true');
    audioEl.style.display = 'none';
    document.body.appendChild(audioEl);

    const entry: PeerEntry = {
      remoteId: remoteClientId,
      pc,
      audioEl,
      transceiver: null,
      makingOffer: false,
      isInitiator: this.myClientId < remoteClientId,
      pendingCandidates: [],
      remoteStream: null,
    };
    this.peers.set(remoteClientId, entry);

    // Deterministic offerer: only the peer with the smaller client id creates the
    // initial offer. The other side only answers, so offer collisions (and lost or
    // ignored offers) are impossible. Mic toggling uses replaceTrack, never renegotiation.
    pc.onnegotiationneeded = async () => {
      if (this.peers.get(remoteClientId) !== entry) return;
      if (!entry.isInitiator || entry.makingOffer) return;
      try {
        entry.makingOffer = true;
        await pc.setLocalDescription();
        if (
          pc.localDescription &&
          pc.signalingState === 'have-local-offer' &&
          this.sendSignal
        ) {
          this.sendSignal({
            type: 'rtc:offer',
            toClientId: remoteClientId,
            sdp: pc.localDescription,
          });
        }
      } catch (err) {
        console.debug('[voice] negotiation failed', remoteClientId, err);
      } finally {
        entry.makingOffer = false;
      }
    };

    pc.onicecandidate = (e) => {
      if (e.candidate && this.sendSignal) {
        this.sendSignal({
          type: 'rtc:ice',
          toClientId: remoteClientId,
          candidate: e.candidate.toJSON(),
        });
      }
    };

    pc.ontrack = (e) => {
      const stream = e.streams[0] ?? new MediaStream([e.track]);
      if (entry.remoteStream === stream) return;
      entry.remoteStream = stream;
      entry.audioEl.srcObject = stream;
      void entry.audioEl.play().catch((err) => {
        console.debug('[voice] remote audio play blocked', remoteClientId, err);
      });
    };

    pc.onconnectionstatechange = () => {
      console.debug('[voice]', remoteClientId, pc.connectionState, pc.iceConnectionState);
    };
    pc.oniceconnectionstatechange = () => {
      console.debug('[voice]', remoteClientId, pc.connectionState, pc.iceConnectionState);
    };

    // Always establish an audio m-line before/independent of local mic availability
    const transceiver = pc.addTransceiver('audio', { direction: 'sendrecv' });
    entry.transceiver = transceiver;
    if (this.localStream) {
      const track = this.localStream.getAudioTracks()[0];
      if (track) {
        void transceiver.sender.replaceTrack(track).catch((err) => {
          console.debug('[voice] initial replaceTrack failed', remoteClientId, err);
        });
      }
    }

    return entry;
  }

  private async flushPendingCandidates(entry: PeerEntry) {
    if (!entry.pc.remoteDescription) return;
    const pending = entry.pendingCandidates.splice(0);
    for (const candidate of pending) {
      try {
        await entry.pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch (err) {
        console.debug('[voice] pending ICE failed', entry.remoteId, err);
      }
    }
  }

  private disposePeer(remoteId: string, entry: PeerEntry) {
    entry.pc.onnegotiationneeded = null;
    entry.pc.onicecandidate = null;
    entry.pc.ontrack = null;
    entry.pc.onconnectionstatechange = null;
    entry.pc.oniceconnectionstatechange = null;
    try {
      entry.pc.close();
    } catch {
      // Already closed
    }
    entry.audioEl.pause();
    entry.audioEl.srcObject = null;
    entry.audioEl.remove();
    entry.pendingCandidates = [];
    entry.remoteStream = null;
    entry.transceiver = null;
    this.peers.delete(remoteId);
  }

  syncPeers(
    myClientId: string,
    selfActor: ConnectedActor | undefined,
    allActors: ConnectedActor[],
    players: PlayerProfile[],
    sessionStatus: SimulationSession['status']
  ) {
    if (!myClientId || !selfActor) return;
    this.myClientId = myClientId;

    const enrichedSelf = enrichAudioActor(selfActor, players);
    const remoteActors = allActors.filter((a) => a.clientId !== myClientId);
    const activeIds = new Set(remoteActors.map((a) => a.clientId));

    // Close disconnected peers
    for (const [id, entry] of [...this.peers.entries()]) {
      if (!activeIds.has(id)) {
        this.disposePeer(id, entry);
      }
    }

    // Create/update connections and enforce proximity, Leader, and Admin audio routing
    for (const peer of remoteActors) {
      const entry = this.getOrCreatePeer(peer.clientId);
      const enrichedPeer = enrichAudioActor(peer, players);
      const mix = computePeerAudioMix(enrichedSelf, enrichedPeer, sessionStatus);

      entry.audioEl.muted = !mix.canHear;
      entry.audioEl.volume = Math.max(0, Math.min(1, mix.volume));
      entry.audioEl.dataset.peerClientId = peer.clientId;
      entry.audioEl.dataset.canHear = String(mix.canHear);
      entry.audioEl.dataset.volume = String(mix.volume);
      entry.audioEl.dataset.reason = mix.reason;
    }
  }

  async handleOffer(fromClientId: string, sdp: RTCSessionDescriptionInit) {
    const entry = this.getOrCreatePeer(fromClientId);
    const { pc } = entry;
    try {
      const offerCollision = pc.signalingState === 'have-local-offer';
      if (offerCollision) {
        // Deterministic offerer: the initiator keeps its own offer; a remote
        // offer while we already offered is ignored (cannot happen in practice
        // because only the smaller client id initiates).
        return;
      }

      await pc.setRemoteDescription({ type: 'offer', sdp: sdp.sdp });
      await this.flushPendingCandidates(entry);
      await pc.setLocalDescription();
      if (pc.localDescription && this.sendSignal) {
        this.sendSignal({
          type: 'rtc:answer',
          toClientId: fromClientId,
          sdp: pc.localDescription,
        });
      }
    } catch (err) {
      console.debug('[voice] handleOffer failed', fromClientId, err);
    }
  }

  async handleAnswer(fromClientId: string, sdp: RTCSessionDescriptionInit) {
    const entry = this.peers.get(fromClientId);
    if (!entry) return;
    try {
      if (entry.pc.signalingState !== 'have-local-offer') return;
      await entry.pc.setRemoteDescription({ type: 'answer', sdp: sdp.sdp });
      await this.flushPendingCandidates(entry);
    } catch (err) {
      console.debug('[voice] handleAnswer failed', fromClientId, err);
    }
  }

  async handleIceCandidate(fromClientId: string, candidate: RTCIceCandidateInit) {
    const entry = this.getOrCreatePeer(fromClientId);
    if (!entry.pc.remoteDescription) {
      entry.pendingCandidates.push(candidate);
      return;
    }
    try {
      await entry.pc.addIceCandidate(new RTCIceCandidate(candidate));
    } catch (err) {
      console.debug('[voice] addIceCandidate failed', fromClientId, err);
    }
  }

  removePeer(clientId: string) {
    const entry = this.peers.get(clientId);
    if (entry) {
      this.disposePeer(clientId, entry);
    }
  }

  destroy() {
    this.stopMic();
    for (const [id, entry] of [...this.peers.entries()]) {
      this.disposePeer(id, entry);
    }
    this.peers.clear();
    this.stopAnalyser();
    if (this.audioCtx) {
      void this.audioCtx.close();
      this.audioCtx = null;
    }
    this.sendSignal = null;
  }
}
