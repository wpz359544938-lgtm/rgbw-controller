// BanlanX 6xx 协议层：混淆后的协议表、指令常量、状态包解析与收发帧编解码。
// 本模块不接触 DOM，也不保存可变的应用状态。

const _D = (() => {
  const s = "DnqWtNfsCglWf1+Z6dbyQyxLNXvwv91+HbocPL+S+6WuSgFgSMub+NUyeVo8Rr6A/do3CXBuS6iY6t88GWtTsKWK4pIoTHhc48CP7MkmVmAL7Ir00c4rFWRCv5zk3jMQDXdHpIn+3m4cIGxI/9TjwD0aIQLkr5boxSIfYVi2k/DwwicEYUO7mP3SynoANECky6i3VxIub2iWts+4XHAbPVy4lPDbJQdWbYiU64CsFjZKfpKy7/PjATVTbaOZ9w==";
  const raw = atob(s);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) {
    bytes[i] = raw.charCodeAt(i) ^ ((0x5D + i * 29) & 0xFF);
  }
  return bytes;
})();

const _S = (p, n) => String.fromCharCode(..._D.slice(p, p + n));

const FRAME_HEAD = _D[0];
const FRAME_META = [_D[1], _D[2], _D[3]];
const BASE_PACKET_LENGTH = _D[4];
const LENGTH_INDEX = _D[11];
const STATE_PACKET_TYPE = _D[5];
const STATE_QUERY_PAYLOAD = _D[6];
const MIN_STATUS_PACKET_LENGTH = _D[7];

const STATUS_OFFSETS = {
  lightType: _D[8],
  power: _D[9],
  mode: _D[10],
  effect: _D[160],
  play: _D[161],
  colorLevel: _D[162],
  whiteLevel: _D[163],
  speed: _D[164],
  length: _D[165],
  direction: _D[166],
  loop: _D[167],
  onoffEffect: _D[177],
  onoffSpeed: _D[178],
  onoffPixels: _D[179],
  audioInput: _D[180],
  sensitivity: _D[181],
  coexistence: _D[182],
  onPower: _D[183],
  staticR: 37,
  staticG: 38,
  staticB: 39,
  colorR: _D[187],
  colorG: _D[188],
  colorB: _D[189]
};

export const SERVICE_UUIDS = [_S(38, 36), _S(74, 36)];
export const CHARACTERISTIC_UUID = _S(110, 36);
export const DEVICE_NAMES = [_S(26, 6), _S(32, 6)];

export const DEVICE_MANUFACTURER_ID = (_D[146] << 8) | _D[147];
export const DEVICE_MANUFACTURER_PREFIXES = [
  new Uint8Array([_D[148], _D[149]]),
  new Uint8Array([_D[150], _D[151]])
];

export const MODEL_BY_LIGHT_TYPE = {
  [_D[22]]: {model: DEVICE_NAMES[0], rgbw: false},
  [_D[23]]: {model: DEVICE_NAMES[0], rgbw: false},
  [_D[24]]: {model: DEVICE_NAMES[1], rgbw: true},
  [_D[25]]: {model: DEVICE_NAMES[1], rgbw: true}
};

export const MODE_CODES = Object.freeze({
  dynamicColor: _D[152],
  dynamicWhite: _D[153],
  soundColor: _D[174],
  soundWhite: _D[175],
  customColor: _D[176]
});

export const CMD = Object.freeze({
  power: _D[12],
  mode: _D[15],
  staticRgb: _D[18],
  channelLevel: _D[20],
  speed: _D[155],
  length: _D[156],
  direction: _D[157],
  loop: _D[158],
  play: _D[159],
  onoff: _D[168],
  coexistence: _D[169],
  onPower: _D[170],
  liveRgb: _D[171],
  audioInput: _D[172],
  sensitivity: _D[173]
});

export const LEVEL = Object.freeze({
  off: _D[13],
  on: _D[14],
  full: _D[19]
});

export const STATIC = Object.freeze({
  mode: _D[16],
  effect: _D[17]
});

export const CHANNEL = Object.freeze({
  color: _D[154],
  white: _D[21]
});

export function frame(command, payload) {
  const body = Array.isArray(payload) ? payload : [payload];
  return new Uint8Array([FRAME_HEAD, command, ...FRAME_META, body.length, ...body]);
}

export function buildStateQueryFrame() {
  return frame(STATE_PACKET_TYPE, [STATE_QUERY_PAYLOAD]);
}

// 从串口/蓝牙通知缓冲区中切出完整数据包，返回数据包和剩余未完成字节。
export function consumePackets(buffer) {
  const remaining = buffer.slice();
  const packets = [];

  while (remaining.length >= BASE_PACKET_LENGTH) {
    if (remaining[0] !== FRAME_HEAD) {
      remaining.shift();
      continue;
    }

    const packetLength = BASE_PACKET_LENGTH + remaining[LENGTH_INDEX];
    if (remaining.length < packetLength) break;

    packets.push(remaining.slice(0, packetLength));
    remaining.splice(0, packetLength);
  }

  return {packets, remaining};
}

// 将状态通知包解析为设备状态片段；包不完整或类型不符时返回 null。
export function parseStatusPacket(packet) {
  if (packet.length < MIN_STATUS_PACKET_LENGTH || packet[1] !== STATE_PACKET_TYPE) {
    return null;
  }

  const byteAt = (offset) => (offset < packet.length ? packet[offset] : null);
  const patch = {
    lightType: packet[STATUS_OFFSETS.lightType],
    power: packet[STATUS_OFFSETS.power] > 0,
    mode: packet[STATUS_OFFSETS.mode]
  };

  const assignByte = (key, offset) => {
    const value = byteAt(offset);
    if (value !== null) patch[key] = value;
  };
  const assignBool = (key, offset) => {
    const value = byteAt(offset);
    if (value !== null) patch[key] = value > 0;
  };

  assignByte("effect", STATUS_OFFSETS.effect);
  assignBool("play", STATUS_OFFSETS.play);
  assignByte("colorLevel", STATUS_OFFSETS.colorLevel);
  assignByte("whiteLevel", STATUS_OFFSETS.whiteLevel);
  assignByte("speed", STATUS_OFFSETS.speed);
  assignByte("length", STATUS_OFFSETS.length);
  assignBool("direction", STATUS_OFFSETS.direction);
  assignBool("loop", STATUS_OFFSETS.loop);
  assignByte("onoffEffect", STATUS_OFFSETS.onoffEffect);
  assignByte("onoffSpeed", STATUS_OFFSETS.onoffSpeed);

  const pixelsHigh = byteAt(STATUS_OFFSETS.onoffPixels);
  const pixelsLow = byteAt(STATUS_OFFSETS.onoffPixels + 1);
  if (pixelsHigh !== null && pixelsLow !== null) {
    patch.onoffPixels = (pixelsHigh << 8) | pixelsLow;
  }

  assignByte("onPower", STATUS_OFFSETS.onPower);
  assignBool("coexistence", STATUS_OFFSETS.coexistence);
  assignByte("sensitivity", STATUS_OFFSETS.sensitivity);
  assignByte("audioInput", STATUS_OFFSETS.audioInput);
  assignByte("staticR", STATUS_OFFSETS.staticR);
  assignByte("staticG", STATUS_OFFSETS.staticG);
  assignByte("staticB", STATUS_OFFSETS.staticB);
  assignByte("colorR", STATUS_OFFSETS.colorR);
  assignByte("colorG", STATUS_OFFSETS.colorG);
  assignByte("colorB", STATUS_OFFSETS.colorB);

  return patch;
}

export function formatHexByte(value) {
  return Number(value).toString(16).padStart(2, "0").toUpperCase();
}

export function toHex(bytes) {
  return Array.from(bytes, (value) => formatHexByte(value)).join(" ");
}
