import React, { useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { CourseVideoPlayer } from '../src/components/coursePlayer/CourseVideoPlayer';

function Harness() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const native = new URLSearchParams(location.search).has('native');
  const adaptive = new URLSearchParams(location.search).has('hls');
  return <CourseVideoPlayer adaptive={adaptive} videoRef={videoRef} source={adaptive ? '/video?session=test' : native ? '/images/home/Jawaaf-IELTS-Hero.mp4' : ''} iframeSource="about:blank"
    isIframe={!native} title="Fullscreen test" onTimeUpdate={() => {}} onEnded={() => {}}
    onMetadata={() => {}} onMediaError={() => {}}>{null}</CourseVideoPlayer>;
}
createRoot(document.getElementById('root')!).render(<Harness />);
