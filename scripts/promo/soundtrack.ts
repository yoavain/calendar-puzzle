/**
 * The sound of the 2.0 promo: an edit of a recorded rock track, with the page's sound effects over it.
 *
 * The track (promo-2-music.flac) comes from ACE Music v1 Flash (https://acemusic.ai). The licence of the model
 * claims no rights in its outputs and allows commercial use.
 */
import { spawnSync } from "node:child_process";

const SR = 48000;

// Where the edit cuts the track, in seconds after the speed change.
const TEMPO = 0.99109; // the band plays at 121.1 BPM, and the picture runs on 120
const ENTRY = 16.09; // the band comes in here; it lands on the board flip
const CUT = 26.103; // one bar is left out from here, so that the last chord fades out with the picture
const RESUME = 28.098;
const CROSSFADE = 0.025;
const BEFORE_ATTACK = 0.004;

/**
 * A fixed gain and a peak limiter. Do not use loudnorm here: it raises the quiet intro and takes the force out of
 * the band's entry.
 */
export const MASTER_FILTER = "volume=3.6dB,alimiter=limit=0.82:attack=3:release=80:level=false";

/** The track as interleaved stereo floats, at the speed of the video. */
export const decodeTrack = (file: string): Float32Array => {
    const result = spawnSync("ffmpeg", ["-loglevel", "error", "-i", file, "-af", `atempo=${TEMPO}`, "-ac", "2", "-ar", String(SR), "-f", "f32le", "-"], { maxBuffer: 64 * 1024 * 1024 });
    if (result.error || result.status !== 0) {
        throw new Error(`ffmpeg could not read ${file}: ${result.error?.message ?? result.stderr.toString()}`);
    }
    const bytes = new Uint8Array(result.stdout); // a copy, so that the floats start on a 4-byte boundary
    return new Float32Array(bytes.buffer, 0, bytes.length / 4);
};

const wavHeader = (frames: number): Buffer => {
    const wav = Buffer.alloc(44 + frames * 4);
    wav.write("RIFF", 0);
    wav.writeUInt32LE(36 + frames * 4, 4);
    wav.write("WAVEfmt ", 8);
    wav.writeUInt32LE(16, 16);
    wav.writeUInt16LE(1, 20); // PCM
    wav.writeUInt16LE(2, 22); // stereo
    wav.writeUInt32LE(SR, 24);
    wav.writeUInt32LE(SR * 4, 28);
    wav.writeUInt16LE(4, 32);
    wav.writeUInt16LE(16, 34);
    wav.write("data", 36);
    wav.writeUInt32LE(frames * 4, 40);
    return wav;
};

/**
 * The mix as a 16-bit stereo WAV.
 *
 * @param track the decoded track
 * @param effects the page's sound effects, a 16-bit stereo WAV at 48 kHz
 * @param flip when the board flips, in seconds of video
 * @param duration the length of the video, in seconds
 */
export const mixSoundtrack = (track: Float32Array, effects: Buffer, flip: number, duration: number): Buffer => {
    const frames = Math.round(SR * duration);
    const wav = wavHeader(frames);
    const offset = ENTRY - flip; // time in the track = time in the video + offset
    const join = CUT - offset - BEFORE_ATTACK - CROSSFADE;
    const sample = (time: number, channel: number): number => track[Math.round(time * SR) * 2 + channel] ?? 0;
    let duck = 0; // follows the effects; the music dips under them
    for (let i = 0; i < frames; i++) {
        const time = i / SR;
        const fade = Math.min(1, i / (SR * 0.03), (frames - i) / (SR * 0.35));
        const turn = Math.min(1, Math.max(0, (time - join) / CROSSFADE)) * Math.PI / 2;
        const effect = [0, 1].map(channel => effects.readInt16LE(44 + i * 4 + channel * 2) / 32768);
        const peak = Math.max(Math.abs(effect[0]!), Math.abs(effect[1]!));
        duck += (peak - duck) * (peak > duck ? 0.01 : 0.0002);
        for (let channel = 0; channel < 2; channel++) {
            const edited = sample(time + offset, channel) * Math.cos(turn) + sample(time + offset + RESUME - CUT, channel) * Math.sin(turn);
            const music = Math.round(Math.tanh(Math.fround(edited * fade) * 0.8) * 32767) / 32768;
            const mixed = music / (1 + 1.5 * duck) + effect[channel]! * 0.55;
            wav.writeInt16LE(Math.round(Math.max(-1, Math.min(1, mixed)) * 32767), 44 + i * 4 + channel * 2);
        }
    }
    return wav;
};
