import { createAudioPlayer } from 'expo-audio';

export async function playSoundSafely(soundAsset: Parameters<typeof createAudioPlayer>[0], volume = 0.8) {
  try {
    const player = createAudioPlayer(soundAsset);
    player.volume = volume;
    player.play();
    return player;
  } catch {
    return null;
  }
}
