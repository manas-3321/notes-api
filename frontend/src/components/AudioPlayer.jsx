import React, { useEffect, useRef, useState } from 'react';
import { formatDuration } from '../utils/notes';

let activeAudioInstance = null;

export function stopActiveAudio() {
  if (activeAudioInstance) {
    activeAudioInstance.pause();
    activeAudioInstance = null;
  }
}

export default function AudioPlayer({ src, knownDuration = null }) {
  const audioRef = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(knownDuration || 0);

  useEffect(() => {
    const audio = new Audio(src);
    audio.preload = 'metadata';
    audioRef.current = audio;

    const getDur = () =>
      Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : knownDuration || 0;

    const onLoaded = () => setDuration(getDur());
    const onTimeUpdate = () => {
      setCurrentTime(audio.currentTime);
      setDuration(getDur());
    };
    const onEnded = () => {
      setPlaying(false);
      setCurrentTime(0);
      if (activeAudioInstance === audio) activeAudioInstance = null;
    };
    const onPause = () => setPlaying(false);

    audio.addEventListener('loadedmetadata', onLoaded);
    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('pause', onPause);

    return () => {
      audio.pause();
      if (activeAudioInstance === audio) activeAudioInstance = null;
      audio.removeEventListener('loadedmetadata', onLoaded);
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('pause', onPause);
    };
  }, [src, knownDuration]);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      if (activeAudioInstance && activeAudioInstance !== audio) {
        activeAudioInstance.pause();
      }
      activeAudioInstance = audio;
      audio.play().catch(() => {});
      setPlaying(true);
    } else {
      audio.pause();
    }
  };

  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <div className="custom-audio-player">
      <button
        type="button"
        className="audio-play-btn"
        aria-label={playing ? 'Pause audio' : 'Play audio'}
        onClick={togglePlay}
      >
        {playing ? '❚❚' : '▶'}
      </button>
      <input
        type="range"
        className="audio-seek"
        min={0}
        max={100}
        value={progress}
        onChange={(e) => {
          const audio = audioRef.current;
          if (audio && duration > 0) {
            audio.currentTime = (Number(e.target.value) / 100) * duration;
          }
        }}
      />
      <span className="audio-time">
        {formatDuration(currentTime)} / {formatDuration(duration)}
      </span>
    </div>
  );
}
