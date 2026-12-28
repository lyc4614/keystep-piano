export type MidiSupportStatus = 'idle' | 'ready' | 'supported' | 'unsupported' | 'denied'

export interface MidiDeviceInfo {
  id: string
  name: string
  manufacturer: string
  state: string
}

export interface MidiListener {
  onNoteOn?: (midi: number, velocity: number) => void
  onNoteOff?: (midi: number) => void
  onSustain?: (active: boolean) => void
  onDevicesChange?: (devices: MidiDeviceInfo[], status: MidiSupportStatus) => void
}

class MidiManager {
  private access: MIDIAccess | null = null
  private status: MidiSupportStatus = 'idle'
  private devices: MidiDeviceInfo[] = []
  private listeners = new Set<MidiListener>()
  private initialized = false

  public getStatus(): MidiSupportStatus {
    return this.status
  }

  public getDevices(): MidiDeviceInfo[] {
    return this.devices
  }

  public subscribe(listener: MidiListener): () => void {
    this.listeners.add(listener)
    listener.onDevicesChange?.(this.devices, this.status)
    return () => {
      this.listeners.delete(listener)
    }
  }

  /**
   * Silently check MIDI availability without triggering a browser permission popup on first visit.
   * Auto-connects only if the user already granted MIDI permission previously.
   */
  public async probeSilently(): Promise<MidiSupportStatus> {
    if (typeof navigator === 'undefined' || !('requestMIDIAccess' in navigator)) {
      this.status = 'unsupported'
      this.emitDevices()
      return this.status
    }

    this.status = 'ready'
    this.emitDevices()

    try {
      if ('permissions' in navigator && navigator.permissions?.query) {
        const perm = await navigator.permissions.query({
          name: 'midi' as PermissionName,
        })
        if (perm.state === 'granted') {
          return this.init()
        }
        if (perm.state === 'denied') {
          this.status = 'denied'
          this.emitDevices()
        }
      }
    } catch {
      // Some browsers don't expose 'midi' in Permissions API; stay in 'ready' until user clicks connect.
    }
    return this.status
  }

  public async init(): Promise<MidiSupportStatus> {
    if (this.initialized && this.status === 'supported') return this.status
    this.initialized = true

    if (typeof navigator === 'undefined' || !('requestMIDIAccess' in navigator)) {
      this.status = 'unsupported'
      this.emitDevices()
      return this.status
    }

    try {
      this.access = await navigator.requestMIDIAccess({ sysex: false })
      this.status = 'supported'
      this.bindInputs()
      this.access.onstatechange = () => {
        this.bindInputs()
      }
      return this.status
    } catch {
      this.status = 'denied'
      this.initialized = false
      this.emitDevices()
      return this.status
    }
  }

  public async retry(): Promise<MidiSupportStatus> {
    this.initialized = false
    return this.init()
  }

  private bindInputs(): void {
    if (!this.access) return
    const nextDevices: MidiDeviceInfo[] = []
    this.access.inputs.forEach((input) => {
      if (input.state === 'connected') {
        nextDevices.push({
          id: input.id,
          name: input.name || 'USB MIDI 设备',
          manufacturer: input.manufacturer || '',
          state: input.state,
        })
      }
      input.onmidimessage = (event: MIDIMessageEvent) => {
        this.handleMessage(event)
      }
    })
    this.devices = nextDevices
    this.emitDevices()
  }

  private handleMessage(event: MIDIMessageEvent): void {
    const data = event.data
    if (!data || data.length < 2) return
    const status = data[0] & 0xf0
    const d1 = data[1]
    const d2 = data.length > 2 ? data[2] : 0

    if (status === 0x90 && d2 > 0) {
      const velocity = Math.max(0.15, d2 / 127)
      this.listeners.forEach((l) => l.onNoteOn?.(d1, velocity))
    } else if (status === 0x80 || (status === 0x90 && d2 === 0)) {
      this.listeners.forEach((l) => l.onNoteOff?.(d1))
    } else if (status === 0xb0 && d1 === 64) {
      const active = d2 >= 64
      this.listeners.forEach((l) => l.onSustain?.(active))
    }
  }

  private emitDevices(): void {
    this.listeners.forEach((l) => l.onDevicesChange?.(this.devices, this.status))
  }
}

export const midiManager = new MidiManager()
