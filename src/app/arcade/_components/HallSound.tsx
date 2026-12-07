// BETA M494 s4: the hall's room loop + its sound switch. The room loop (row arcade-hall-room) plays only when that row is yay (or a
// check's ?take=): it starts on a context already running (you walked back from a cabinet) or on the page's next click / key, and
// stops when you leave the hall. The switch is the cabinets' own sound / muted toggle (same words), saved as hall.sfx.muted.
"use client";

import { useEffect, useState } from "react";
import { hallSfx } from "@/lib/arcade/hall-sfx";

export default function HallSound() {
  const [muted, setMuted] = useState(false);
  useEffect(() => {
    const s = hallSfx();
    setMuted(s.isMuted());
    return s.armLoop("room");
  }, []);
  const toggle = () => { const s = hallSfx(); s.ensure(); const m = !s.isMuted(); s.setMuted(m); setMuted(m); };
  return (
    <button type="button" data-hall-mute aria-label={muted ? "turn sound on" : "turn sound off"} onClick={toggle}
      className="text-[10px] tracking-[0.2em] uppercase text-[#d4a843]/60 hover:text-[#d4a843] font-mono">
      {muted ? "muted" : "sound"}
    </button>
  );
}
