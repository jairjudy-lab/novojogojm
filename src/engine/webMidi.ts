import type {DrumPieceId} from '../types/domain';

export interface MidiDeviceInfo {
  id: string;
  name: string;
  manufacturer: string;
}

const GM_NOTE_TO_PIECE: Record<number, DrumPieceId> = {
  35: 'kick',
  36: 'kick',
  38: 'snare',
  40: 'snare',
  37: 'snare',
  42: 'hihat',
  44: 'hihat',
  46: 'hihat',
  48: 'tom1',
  50: 'tom1',
  45: 'tom2',
  47: 'tom2',
  41: 'floorTom',
  43: 'floorTom',
  49: 'crash',
  57: 'crash2',
  51: 'ride',
  53: 'ride',
  59: 'ride',
  55: 'splash',
  52: 'china',
};

export type MidiHitCallback = (piece: DrumPieceId, velocity: number, rawNote: number) => void;

class WebMidiController {
  private access: MIDIAccess | null = null;
  private listeners = new Set<MidiHitCallback>();
  private deviceChangeListeners = new Set<(devices: MidiDeviceInfo[]) => void>();
  private activeInputId: string | null = null;

  public isSupported(): boolean {
    return typeof navigator !== 'undefined' && typeof navigator.requestMIDIAccess === 'function';
  }

  public async connect(): Promise<{supported: boolean; devices: MidiDeviceInfo[]; error?: string}> {
    if (!this.isSupported()) {
      return {
        supported: false,
        devices: [],
        error: 'Este navegador não possui suporte à Web MIDI API (utilize Chrome, Edge ou Opera).',
      };
    }
    try {
      this.access = await navigator.requestMIDIAccess({sysex: false});
      this.bindInputs();
      this.access.onstatechange = () => {
        this.bindInputs();
        const devs = this.listDevices();
        this.deviceChangeListeners.forEach((cb) => cb(devs));
      };
      return {supported: true, devices: this.listDevices()};
    } catch {
      return {
        supported: true,
        devices: [],
        error: 'Permissão de acesso MIDI negada ou nenhum dispositivo disponível.',
      };
    }
  }

  public setActiveInput(id: string | null) {
    this.activeInputId = id;
  }

  public listDevices(): MidiDeviceInfo[] {
    if (!this.access) return [];
    const list: MidiDeviceInfo[] = [];
    this.access.inputs.forEach((input) => {
      list.push({
        id: input.id,
        name: input.name || 'Dispositivo MIDI',
        manufacturer: input.manufacturer || 'Genérico',
      });
    });
    return list;
  }

  public onHit(cb: MidiHitCallback): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  public onDevicesChange(cb: (devices: MidiDeviceInfo[]) => void): () => void {
    this.deviceChangeListeners.add(cb);
    return () => this.deviceChangeListeners.delete(cb);
  }

  private bindInputs() {
    if (!this.access) return;
    this.access.inputs.forEach((input) => {
      input.onmidimessage = (ev: MIDIMessageEvent) => {
        if (this.activeInputId && input.id !== this.activeInputId) return;
        const data = ev.data;
        if (!data || data.length < 3) return;
        const status = data[0] & 0xf0;
        const note = data[1];
        const velocity = data[2];
        if (status === 0x90 && velocity > 0) {
          const piece = GM_NOTE_TO_PIECE[note];
          if (piece) {
            const normVel = Math.max(0.15, Math.min(1, velocity / 127));
            this.listeners.forEach((cb) => cb(piece, normVel, note));
          }
        }
      };
    });
  }
}

export const webMidi = new WebMidiController();
